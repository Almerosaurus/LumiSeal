# LumiSeal Partner API (`/api/v1`) — Panduan Integrasi Mitra

Dokumen ini menjelaskan kontrak API Open Host Service LumiSeal (**v0.4.0**) untuk kelompok mitra (termasuk integrasi Sertifikasi Pelapor **RUAS**).

- **Base URL produksi:** `https://navyseal.stei.site/api`
- **Swagger UI:** `https://navyseal.stei.site/api/docs`
- **OpenAPI JSON:** `https://navyseal.stei.site/api/openapi.json`

---

## 1. Membuat & Mengelola API Key

API key dapat dibuat melalui **CLI** di server backend atau melalui endpoint **Admin HTTP** (bila `LUMISEAL_ADMIN_TOKEN` diisi di `server/.env`).

### Lewat CLI (tanpa perlu HTTP admin token)

```bash
# Buat API key untuk kelompok mitra (default kuota: 1000 request/hari WIB)
npm run api-key -- create --name "RUAS Integration" --quota 1000

# Lihat daftar API key dan pemakaian hari ini
npm run api-key -- list

# Cabut API key jika sudah tidak dipakai
npm run api-key -- revoke <KEY_ID>
```

> [!IMPORTANT]
> Nilai `API Key` (`ls_live_...`) dan `Webhook Secret` (`lsws_...`) hanya ditampilkan **sekali** saat pembuatan. Server hanya menyimpan hash SHA-256 dari `API Key`.

### Lewat HTTP Admin (opsional, jika `LUMISEAL_ADMIN_TOKEN` diisi)

```bash
curl -X POST https://navyseal.stei.site/api/admin/api-keys \
  -H "Content-Type: application/json" \
  -H "X-Admin-Token: <LUMISEAL_ADMIN_TOKEN>" \
  -d '{"name":"RUAS Integration","dailyQuota":1000}'
```

---

## 2. Autentikasi & Batas Kuota (`X-API-Key`)

Semua endpoint `/api/v1/*` wajib menyertakan header:

```text
X-API-Key: ls_live_...
```

Setiap respons `/api/v1/*` menyertakan header rate-limit:
- `X-RateLimit-Limit` — kuota harian key
- `X-RateLimit-Remaining` — sisa kuota hari ini (reset pukul `00:00:00+07:00` WIB)
- `X-RateLimit-Reset` — timestamp reset berikutnya (`ISO 8601` WIB)

Jika kuota harian habis, server mengembalikan `HTTP 429` dengan header `Retry-After` (detik hingga tengah malam WIB).

### Cek pemakaian hari ini (tidak mengurangi kuota)

```bash
curl -H "X-API-Key: <API_KEY>" https://navyseal.stei.site/api/v1/usage
```

---

## 3. Alur Sesi Terkelola (`/api/v1/sessions`) — Kompatibel dengan RUAS

### a. Buat sesi baru (`POST /api/v1/sessions`)

```bash
curl -X POST https://navyseal.stei.site/api/v1/sessions \
  -H "Content-Type: application/json" \
  -H "X-API-Key: <API_KEY>" \
  -d '{
    "participantRef": "ruas-user-123",
    "guideVersion": "2026-12",
    "guidePdfUrl": "https://antislop.stei.fun/panduan.pdf",
    "topic": "Panduan Pelaporan Kondisi Jalan RUAS",
    "objectives": "Menjelaskan incident_type (flood, traffic, obstacle) dan severity (low, medium, high) dengan tepat.",
    "difficulty": "Beginner",
    "keyConcepts": ["incident_type", "severity"],
    "callbackUrl": "https://antislop-int.stei.fun/api/webhooks/lumiseal",
    "expiresInMinutes": 30
  }'
```

Field penting pada respons (`HTTP 201`):
- `session.id` — ID sesi (`psess_...`)
- `session.status` — `"pending"` | `"completed"` | `"cancelled"`
- `session.sessionUrl` — tautan sesi untuk peserta
- `session.expiresAt` — masa berlaku sesi (default 30 menit)
- `session.score` — `null` saat `pending`, angka `0–100` saat `completed`
- `session.misconceptionCodes` — daftar kode konsep dari `keyConcepts` yang belum terjawab tepat

### b. Kirim penjelasan peserta (`POST /api/v1/sessions/{id}/reply`)

```bash
curl -X POST https://navyseal.stei.site/api/v1/sessions/<SESSION_ID>/reply \
  -H "Content-Type: application/json" \
  -H "X-API-Key: <API_KEY>" \
  -d '{"text":"Laporan dibagi berdasarkan incident_type seperti flood, traffic, dan obstacle serta tingkat severity low, medium, atau high."}'
```

### c. Selesaikan & evaluasi sesi (`POST /api/v1/sessions/{id}/complete`)

```bash
curl -X POST https://navyseal.stei.site/api/v1/sessions/<SESSION_ID>/complete \
  -H "X-API-Key: <API_KEY>"
```

Menghitung `score` (`0–100`), `assessment`, `misconceptionCodes`, menandai `status: "completed"`, dan (jika `callbackUrl` diisi saat pembuatan sesi) mengirimkan webhook bertanda tangan ke `callbackUrl`.

### d. Cek status sesi (`GET /api/v1/sessions/{id}`) & Batalkan (`POST /api/v1/sessions/{id}/cancel`)

```bash
curl -H "X-API-Key: <API_KEY>" https://navyseal.stei.site/api/v1/sessions/<SESSION_ID>
curl -X POST -H "X-API-Key: <API_KEY>" https://navyseal.stei.site/api/v1/sessions/<SESSION_ID>/cancel
```

---

## 4. Verifikasi Tanda Tangan Webhook

Ketika sesi selesai dan `callbackUrl` tersedia, LumiSeal mengirim `POST` ke `callbackUrl` dengan header:
- `Content-Type: application/json; charset=utf-8`
- `X-LumiSeal-Event: session.completed`
- `X-LumiSeal-Signature: sha256=<hex_hmac_sha256_atas_raw_body>`

Verifikasi menggunakan `webhookSecret` (`lsws_...`) yang diterima saat API key dibuat:

```python
import hmac, hashlib

expected = "sha256=" + hmac.new(
    webhook_secret.encode("utf-8"),
    raw_body_bytes,
    hashlib.sha256,
).hexdigest()
is_valid = hmac.compare_digest(expected, headers.get("X-LumiSeal-Signature", ""))
```

---

## 5. Endpoint Stateless (`/api/v1/student/reply` & `/api/v1/assessment/evaluate`)

Mitra yang ingin mengelola transkrip percakapan sendiri juga dapat memanggil:
- `POST /api/v1/student/reply` (dengan `X-API-Key`)
- `POST /api/v1/assessment/evaluate` (dengan `X-API-Key`)
