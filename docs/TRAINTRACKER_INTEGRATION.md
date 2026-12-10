# Integrasi LumiSeal dengan API Kelompok TrainTracker

Dokumen ini menjelaskan integrasi outbound **LumiSeal** (OpenAPI `0.6.0`) terhadap API kelompok **TrainTracker** (`https://oktoirghi.stei.fun/api`) untuk fitur **“Belajar Teknik Olahraga”** dan **“Rekomendasi Latihan Outdoor Berbasis Cuaca & Risiko Jalan RUAS”**.

---

## 1. Arsitektur & Alur Sesi Belajar

```text
Mobile LumiSeal (Expo)
  ├── GET /api/integrations/traintracker/exercises          (Bearer LumiSeal + AsyncStorage TTL 45m)
  ├── GET /api/integrations/traintracker/exercises/:id      (Bearer LumiSeal)
  └── GET /api/integrations/traintracker/outdoor-advice     (Bearer LumiSeal)
        │
        ▼
LumiSeal Backend Proxy (server/trainTrackerClient.ts)
  ├── ETag / If-None-Match (304 Not Modified) + TTL Cache 45 menit + Timeout 8 detik
  ├── GET https://oktoirghi.stei.fun/api/catalog/bundle
  ├── GET https://oktoirghi.stei.fun/api/catalog/exercises/{exerciseId}
  └── (Untuk latihan outdoor/running) digabung dengan server/ruasClient.ts:
        ├── GET https://antislop.stei.fun/api/environment/weather
        └── GET https://antislop.stei.fun/api/road-risks (opsional jika RUAS_RISK_API_KEY ada)
```

- **Percakapan & Evaluasi Tetap Memakai API LumiSeal Sendiri:** LumiSeal hanya mengonsumsi katalog publik TrainTracker (`/catalog/bundle` dan `/catalog/exercises/{id}`), bukan endpoint `/learning/teach/*` milik TrainTracker.
- **Normalisasi Referensi Teknik:** Field aktual dari API TrainTracker (`guide.steps`, `guide.mistakes`, `guide.muscles`, `cue`, `guide.easier`, `guide.harder`) dipetakan secara eksplisit ke `TrainTrackerExerciseReference` (`keyPoints`, `commonMistakes`, `muscles`, `cue`, `easier`, `harder`) dan disimpan pada sesi untuk ditampilkan di layar **Penilaian**.

---

## 2. Endpoint yang Digunakan & Format Request/Response

### A. Endpoint Upstream TrainTracker (Publik)

| Endpoint | Fungsi | Header Penting |
|---|---|---|
| `GET /api/catalog/bundle` | Mengambil seluruh katalog latihan (123 latihan across `gym`, `running`, `basketball`, `futsal`) | Mengirim `If-None-Match: <etag>` untuk revalidasi `304 Not Modified` |
| `GET /api/catalog/exercises/{id}` | Mengambil detail 1 gerakan, mis. `gym_bench_press` (Barbell Bench Press) | `Accept: application/json` |

Contoh respons aktual `GET https://oktoirghi.stei.fun/api/catalog/exercises/gym_bench_press`:

```json
{
  "exercise": {
    "id": "gym_bench_press",
    "sport": "gym",
    "focus": "chest",
    "name": "Barbell Bench Press",
    "kind": "compound",
    "equipment": "full",
    "locations": ["gym"],
    "level": "beginner",
    "stress": ["shoulder", "wrist"],
    "dose": "",
    "cue": "Belikat dirapatkan, turunkan bar ke dada bawah secara terkontrol.",
    "pattern": "bench",
    "metric": "strength",
    "guide": {
      "muscles": "Dada, bahu depan, trisep",
      "steps": [
        "Berbaring, mata tepat di bawah bar, kaki menapak kuat di lantai.",
        "Genggam bar sedikit lebih lebar dari bahu, rapatkan dan turunkan belikat.",
        "Turunkan bar ke dada bawah dalam 2 detik, siku ±45° dari badan.",
        "Dorong bar ke atas sampai lengan lurus tanpa mengangkat pinggul."
      ],
      "mistakes": [
        "Bar dipantulkan dari dada.",
        "Siku terbuka 90° sehingga bahu tertekan."
      ],
      "easier": "Dumbbell Floor Press",
      "harder": "Jeda 1 detik di dada (paused bench)"
    }
  }
}
```

### B. Endpoint Proxy LumiSeal (`server/`)

Semua endpoint membutuhkan header `Authorization: Bearer <accessToken>` milik akun LumiSeal yang login.

1. **`GET /api/integrations/traintracker/exercises`**
   - Query opsional: `sport`, `q`, `level`, `location`, `refresh=1`.
   - Response `200`: `{ source, stale, etag, fetchedAt, expiresAt, total, sports, exercises, warnings }`.
2. **`GET /api/integrations/traintracker/exercises/{exerciseId}`**
   - Response `200`: `{ source, stale, fetchedAt, exercise, reference, sessionPreset, warnings }`.
   - Pemetaan `sessionPreset`:
     - `topic`: `Teknik <name>` (contoh: `Teknik Barbell Bench Press`)
     - `objectives`: Posisi awal & langkah gerakan, otot utama, kesalahan umum, dan cue kunci
     - `difficulty`: `beginner` → `Beginner`, `intermediate` → `Intermediate`, `advanced` → `Advanced`
3. **`GET /api/integrations/traintracker/outdoor-advice?exerciseId=run_walk&lat=-6.9147&lon=107.6098&radius=2000`**
   - Mengembalikan tingkat keamanan (`aman`, `waspada`, `disarankan_indoor`, `tidak_diketahui`), basis analisis (`weather+road-risk` / `weather-only` / `unavailable`), ringkasan cuaca & risiko jalan RUAS, saran waktu, dan hingga 3 alternatif indoor nyata dari katalog TrainTracker.

---

## 3. Autentikasi, Akun Uji, Kuota, Timeout, & Fallback

- **Autentikasi:** Endpoint katalog (`/catalog/bundle`, `/catalog/exercises`, `/catalog/exercises/{id}`) bersifat **publik** dan tidak memerlukan API key atau token TrainTracker. Tidak ada rahasia/token TrainTracker yang disimpan di repo maupun `EXPO_PUBLIC_*`.
- **Akun Uji:** Pengguna masuk menggunakan akun LumiSeal yang didaftarkan lewat layar **Register** (`POST /api/auth/register`). Tidak ada kredensial demo yang ditanam di kode sumber.
- **Kuota & HTTP 429:** Jika TrainTracker mengembalikan `429 Too Many Requests`, backend meneruskan header `Retry-After` apabila tersedia dan memakai cache terakhir jika sudah ada di memori.
- **Timeout & TTL Cache:**
  - Timeout HTTP upstream: **8 detik** (`TRAINTRACKER_TIMEOUT_MS=8000`); timeout mobile ke backend LumiSeal: **10 detik**.
  - TTL cache backend & `AsyncStorage` (`lumiseal-traintracker-catalog-v1`): **45 menit** (`TRAINTRACKER_CACHE_TTL_MS=2700000`, dalam rentang 30–60 menit) + revalidasi `ETag` (`If-None-Match`) pada `/catalog/bundle`.
- **Perilaku Saat API Mati:**
  - Jika cache tersedia (di memori backend atau `AsyncStorage` perangkat), aplikasi tetap menampilkan daftar/detail latihan dengan label eksplisit **“Data mungkin kedaluwarsa”** (`stale: true`).
  - Jika cache kosong dan API mati, LumiSeal mengembalikan error `503` dan tombol **Muat Ulang** — **tidak pernah mengarang latihan atau memalsukan respons sukses**.

---

## 4. Kontak Kelompok Penyedia & Bukti Demo

- **Penyedia API:** Kelompok **TrainTracker** (`https://oktoirghi.stei.fun/api`) — PIC/Kontak: *(isi kontak PIC kelompok TrainTracker sebelum pengumpulan akhir)*.
- **Skenario Demo (Bagian A & Opsional C):**
  1. Buka **Buat Sesi** → tab **TrainTracker** → cari dan pilih **Barbell Bench Press**.
  2. Verifikasi `Topik` terisi `Teknik Barbell Bench Press`, `Tujuan Belajar` memuat langkah, otot utama, dan kesalahan umum, serta `Tingkat Kesulitan` = `Pemula`.
  3. Mulai sesi chat dan ajarkan posisi awal, langkah gerakan, otot utama, serta kesalahan umum kepada Lumi.
  4. Akhiri sesi dan buka **Hasil Penilaian** — bandingkan skor LumiSeal dengan kartu **Referensi Teknik TrainTracker** (`keyPoints`, `commonMistakes`, `cue`, `easier`, `harder`).
  5. *(Opsional Outdoor)* Pilih `Run-Walk` (`Lari`) di tab **TrainTracker** untuk melihat panel **Kondisi Luar Ruangan (RUAS)** beserta tombol beralih ke alternatif indoor.
- **Checklist Bukti untuk README / Video:**
  - Screenshot tab **TrainTracker** menampilkan daftar gerakan & pilihan **Barbell Bench Press**.
  - Screenshot halaman **Penilaian** menampilkan skor + kartu **Referensi Teknik TrainTracker**.
  - Log/screenshot banner **“Data mungkin kedaluwarsa”** saat mode offline/gangguan.
