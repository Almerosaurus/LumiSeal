# Integrasi LumiSeal dengan API Kelompok RUAS

Dokumen ini menjelaskan integrasi outbound **LumiSeal** (OpenAPI `0.5.0`) terhadap API kelompok **RUAS** (*Risk-Aware Urban Route Recommendation System*, repositori `https://github.com/Skyx59/ruas`, produksi `https://antislop.stei.fun/api`).

> [!NOTE]
> Integrasi ini bersifat **dua arah** di level ekosistem:
> - **Inbound (RUAS → LumiSeal):** Layanan integrasi RUAS (`antislop-int.stei.fun`) memanggil Partner API LumiSeal (`/api/v1/sessions/*`) menggunakan `X-API-Key`. Lihat [PARTNER_API.md](./PARTNER_API.md).
> - **Outbound (LumiSeal → RUAS):** Backend LumiSeal (`server/ruasClient.ts`) memanggil Core RUAS (`https://antislop.stei.fun/api`) sebagai BFF proxy untuk aplikasi mobile LumiSeal.

---

## 1. Arsitektur & Prinsip Keamanan

```text
Mobile LumiSeal (Expo)
  ├── GET  /api/integrations/ruas/status         (Bearer LumiSeal)
  ├── GET  /api/integrations/ruas/study-cases    (Bearer LumiSeal + AsyncStorage cache)
  └── POST /api/integrations/ruas/certifications (Bearer LumiSeal)
        │
        ▼
LumiSeal Backend Proxy (server/ruasClient.ts)
  ├── TTL Cache (5 menit) + Timeout (8 detik) + Stale-While-Error Fallback
  ├── Publik RUAS:
  │     ├── GET /api/incidents
  │     ├── GET /api/environment/weather
  │     └── GET /api/credibility/guide
  ├── API Key "integrasi" (RUAS_INTEGRATION_API_KEY, scope: certifications:write):
  │     ├── GET  /api/developer/usage
  │     └── POST /api/credibility/certifications
  └── API Key "mitra"/"bisnis" opsional (RUAS_RISK_API_KEY, scope: risk:read):
        └── GET /api/road-risks
```

- **API key RUAS tidak pernah ditanam di aplikasi mobile (`EXPO_PUBLIC_*`) maupun di-commit ke Git.** Semua kredensial hanya dibaca dari `server/.env`.
- **Skor sertifikasi berasal dari server LumiSeal:** Endpoint `POST /api/integrations/ruas/certifications` selalu mengambil `session.assessment.overall` dari `JsonStore` milik pengguna terautentikasi dan tidak mempercayai skor dari body permintaan klien.

---

## 2. Konfigurasi `server/.env`

Salin `server/.env.example` menjadi `server/.env` pada host backend (tidak di-commit):

```dotenv
RUAS_BASE_URL=https://antislop.stei.fun/api
RUAS_INTEGRATION_API_KEY=<isi_key_integrasi_dari_ruas>
# Opsional: isi jika mendapat API key jenis mitra/bisnis dengan scope risk:read
RUAS_RISK_API_KEY=
RUAS_TIMEOUT_MS=8000
RUAS_CACHE_TTL_MS=300000
```

### Status Scope API Key RUAS

| Tipe Key RUAS | Scope | Endpoint yang Diizinkan |
|---|---|---|
| `integrasi` (contoh: `NavySeal`, kuota 10.000/hari) | `certifications:write` | `GET /api/developer/usage`, `POST /api/credibility/certifications` |
| `mitra` / `bisnis` (opsional) | `risk:read` | `GET /api/developer/usage`, `GET /api/road-risks` |

Jika `RUAS_RISK_API_KEY` belum diisi atau key hanya memiliki scope `certifications:write`, `/api/integrations/ruas/study-cases` tetap berjalan normal memakai endpoint publik RUAS (`incidents` + `weather`) dan menyertakan peringatan transparan pada field `warnings[]` tanpa memalsukan data risiko.

---

## 3. Endpoint Proxy LumiSeal (`server/`)

Semua endpoint membutuhkan `Authorization: Bearer <accessToken>` milik akun LumiSeal yang login.

1. **`GET /api/integrations/ruas/status`**
   - Mengecek `GET /api/developer/usage` (tidak mengurangi kuota RUAS) dan `GET /api/credibility/guide`.
   - Menangani `503 CONTRACT_UNAVAILABLE` dari RUAS secara ramah (`guide.configured: false`).
2. **`GET /api/integrations/ruas/study-cases?lat=-6.9147&lon=107.6098&radius=5000`**
   - Mengambil kejadian aktif dan cuaca di Bandung dari RUAS (+ `road-risks` bila `RUAS_RISK_API_KEY` aktif) lalu memetakannya menjadi `studyCases[]` siap pakai di layar **Buat Sesi**, lengkap dengan preset latihan **Panduan Pelaporan Kondisi Jalan RUAS**.
   - **Cache & Fallback:**
     - Backend menyimpan cache in-memory selama `RUAS_CACHE_TTL_MS` (default 5 menit).
     - Jika upstream RUAS timeout/gagal setelah TTL habis, backend mengembalikan cache stale terakhir (`source: 'cache'`, `stale: true`), atau mode `degraded` (`incidents: []`, hanya preset panduan) bila belum ada cache.
     - Mobile menyimpan cache di `AsyncStorage` (`lumiseal-ruas-cache-v1`) per preset area dan membersihkannya saat logout.
3. **`POST /api/integrations/ruas/certifications`**
   - Body: `{ "sessionId": "<id_sesi_lumiseal>", "ruasUserId": "<uuid_v4_ruas>", "guideVersion": "<opsional>" }`.
   - Memvalidasi kepemilikan sesi, status `completed`, dan keberadaan `assessment`, lalu mengirim skor `overall` ke `POST /api/credibility/certifications` di Core RUAS dan menyimpan `ruasCertification` ke sesi pengguna.
   - Memetakan error RUAS secara presisi (`401`/`403` → `502`, `404`/`409` → `409`, `422` → `400`, `429` → `429` + `Retry-After`, `503`/timeout → `503`).
