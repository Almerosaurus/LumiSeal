# Panduan Deployment & Rollback Backend LumiSeal ke STB Linux (v0.2.0 → v0.3.0)

Dokumen ini berisi prosedur audit pra-deployment, backup, migrasi penyimpanan, deployment backend LumiSeal v0.3.0 ke STB Linux, rollback ke v0.2.0, verifikasi melalui Cloudflare Tunnel (`https://navyseal.stei.site/api`), serta troubleshooting Expo Go pada `/root/LumiSeal`.

> [!IMPORTANT]
> **Prinsip Keamanan:** Jangan pernah mencatat, mencetak, atau meng-commit token Cloudflare Tunnel, `GEMINI_API_KEY`, password, maupun isi `server/.env` atau `server/data/lumiseal.json` ke Git atau log publik.

---

## 1. Gambaran Arsitektur STB

Berdasarkan audit repository `c:\LumiSeal` (`origin: https://github.com/Almerosaurus/LumiSeal.git`):

- **Monorepo:** Frontend Expo (`src/`) dan backend REST API (`server/`) berada dalam **satu repository yang sama**. Tidak ada repository backend terpisah dan tidak ada branch/tag bernama `v0.3.0` (`master` sudah berisi kode backend & OpenAPI `0.3.0`).
- **Backend Runtime:** Node.js native HTTP server (`node server/index.ts`) tanpa dependency eksternal di folder `server/`.
- **Direktori di STB:**
  - `/root/LumiSeal` digunakan untuk **frontend Expo** (port Metro `8081`).
  - Lokasi repository backend aktif di STB harus diverifikasi terlebih dahulu (bisa berupa direktori clone terpisah atau service yang menunjuk ke `server/index.ts`). Jangan menimpa konfigurasi sebelum lokasi proses aktif dipastikan.
- **Pemisahan Port:**
  - **Port `80`:** Origin API LumiSeal (target Cloudflare Tunnel untuk `https://navyseal.stei.site`).
  - **Port `1122`:** Panel administrasi STB (aaPanel) — **bukan** target API publik dan tidak boleh tertukar.

---

## 2. Pre-Flight Inspection di STB (Read-Only)

Jalankan perintah berikut di STB sebelum menghentikan layanan atau mengubah file apa pun:

```bash
# 1. Cek proses yang mendengarkan pada port 80, 1122, dan 8081
ss -tulpn | grep -E ':(80|1122|8081)\b'

# 2. Cari unit systemd atau PM2 yang menjalankan backend LumiSeal
systemctl list-units --type=service --all | grep -iE 'lumi|seal|node|api|cloudflared'
pm2 list 2>/dev/null || true

# 3. Cek working directory dan ExecStart service backend aktif (ganti <nama-service> sesuai hasil langkah 2)
systemctl cat <nama-service>

# 4. Cek ingress Cloudflare Tunnel secara read-only TANPA menampilkan token/kredensial
grep -rnE 'hostname|service' /etc/cloudflared/ 2>/dev/null || true

# 5. Cek versi Node.js yang terpasang
node -v
```

### Persyaratan Versi Node.js

Backend menjalankan `server/index.ts` secara langsung (native TypeScript type stripping):

- **Node.js `>= 22.18.0` (atau Node `24.x`):** dapat langsung menjalankan `node server/index.ts`.
- **Node.js `22.6.0` – `22.17.x`:** wajib menambahkan flag `--experimental-strip-types`:
  ```bash
  node --experimental-strip-types server/index.ts
  ```
- **Node.js `< 22.6.0`:** tidak mendukung native `.ts` execution — upgrade Node.js ke versi `22.18+` atau `24 LTS` terlebih dahulu.

### Verifikasi Cloudflare Tunnel

Pastikan aturan ingress di `/etc/cloudflared/` mengarahkan `navyseal.stei.site` ke `http://localhost:80` (atau `http://127.0.0.1:80`) dan **bukan** ke port `1122`. Jangan ubah konfigurasi `cloudflared` jika routing port `80` sudah benar.

---

## 3. Prosedur Backup Sebelum Upgrade

Misalkan `<BACKEND_DIR>` adalah direktori repository backend aktif yang ditemukan pada langkah pre-flight:

```bash
BACKUP_DIR="/root/backups/lumiseal-$(date +%Y%m%d-%H%M%S)"
mkdir -p "$BACKUP_DIR"

cd "<BACKEND_DIR>"
git rev-parse HEAD > "$BACKUP_DIR/prev_commit.txt"
git status -sb > "$BACKUP_DIR/prev_git_status.txt"

# Backup data runtime jika ada
if [ -d server/data ]; then
  cp -a server/data "$BACKUP_DIR/server_data"
fi

# Backup .env server jika ada (permissions 600)
if [ -f server/.env ]; then
  cp -a server/.env "$BACKUP_DIR/server.env"
  chmod 600 "$BACKUP_DIR/server.env"
fi

# Backup unit systemd jika ada
if [ -f /etc/systemd/system/lumiseal-api.service ]; then
  cp -a /etc/systemd/system/lumiseal-api.service "$BACKUP_DIR/"
fi

echo "Backup tersimpan di $BACKUP_DIR (commit: $(cat "$BACKUP_DIR/prev_commit.txt"))"
```

---

## 4. Environment Variables & Database Migration

### Environment Variables (`server/.env`)

Salin dari `server/.env.example` jika belum ada, dan batasi izin akses file (`chmod 600`):

```dotenv
PORT=80
HOST=0.0.0.0
# Opsional: kosongkan untuk memakai default <BACKEND_DIR>/server/data/lumiseal.json
LUMISEAL_DATA_FILE=
# Opsional: isi jika ingin respons murid Lumi memakai Gemini API di sisi server
GEMINI_API_KEY=
```

Catatan penting:
- Sejak hardening v0.3.0, nilai kosong seperti `LUMISEAL_DATA_FILE=` atau `PORT=` aman digunakan di `EnvironmentFile=` systemd karena otomatis fallback ke `server/data/lumiseal.json` dan port `80`.
- Jika `server/.env` tidak diset, backend tetap berjalan pada `0.0.0.0:80` mode `persona`.

### Database / Storage Migration (v0.2.0 → v0.3.0)

- **v0.2.0** bersifat *stateless* (tidak menyimpan pengguna atau sesi di database).
- **v0.3.0** menggunakan penyimpanan JSON persisten atomik (`server/store.ts`) pada `server/data/lumiseal.json` (`version: 1`, file mode `0600`).
- **Tidak ada SQL migration manual:** pada penulisan pertama (register / login / save session), `JsonStore` otomatis membuat direktori `server/data/` dan file `lumiseal.json`.
- Pastikan user yang menjalankan service memiliki izin tulis pada direktori induk `LUMISEAL_DATA_FILE` (atau `<BACKEND_DIR>/server/data`).

---

## 5. Prosedur Build, Upgrade & Restart Backend

Karena backend berjalan langsung dengan Node.js native TypeScript (`node server/index.ts`), tidak diperlukan langkah kompilasi terpisah, cukup verifikasi typecheck dan test suite sebelum restart:

```bash
cd "<BACKEND_DIR>"

# 1. Tarik kode terbaru dari branch master
git fetch origin
git checkout master
git pull --ff-only origin master

# 2. Verifikasi tipe & unit/integration tests backend
#    (Jika node_modules belum tersedia untuk tsc, jalankan npm ci atau lewati typecheck jika Node >= 22.18 & fokus ke node --test)
node --test server/__tests__/api.test.ts
# Jika devDependencies (typescript) terpasang:
npm run typecheck:server
```

### Contoh Unit `systemd` (`/etc/systemd/system/lumiseal-api.service`)

Jika backend dikelola menggunakan `systemd` (port `80` membutuhkan privilege root atau `AmbientCapabilities=CAP_NET_BIND_SERVICE`):

```ini
[Unit]
Description=LumiSeal Backend API (v0.3.0)
After=network.target

[Service]
Type=simple
WorkingDirectory=/opt/LumiSeal
EnvironmentFile=-/opt/LumiSeal/server/.env
ExecStart=/usr/bin/node server/index.ts
Restart=on-failure
RestartSec=3

[Install]
WantedBy=multi-user.target
```

> Sesuaikan `/opt/LumiSeal` dengan `<BACKEND_DIR>` aktual di STB, dan ganti `ExecStart` dengan `/usr/bin/node --experimental-strip-types server/index.ts` jika versi Node berada di rentang `22.6`–`22.17`.

### Restart Service

```bash
# Jika mengubah unit file systemd:
systemctl daemon-reload

# Restart backend (mengirim SIGTERM yang ditangani graceful shutdown server/index.ts)
systemctl restart lumiseal-api
systemctl status lumiseal-api --no-pager

# Pantau log jika perlu
journalctl -u lumiseal-api -n 50 --no-pager
```

*(Jika STB memakai `pm2` atau proses lain alih-alih `systemd`, hentikan proses v0.2.0 lama secara bersih dan jalankan ulang proses yang sama dengan kode baru pada port `80`.)*

---

## 6. Prosedur Rollback ke v0.2.0 (`b8f79d3`)

Jika terjadi kegagalan setelah upgrade:

```bash
cd "<BACKEND_DIR>"

# 1. Hentikan service backend
systemctl stop lumiseal-api

# 2. Kembalikan kode ke commit sebelumnya (mis. b8f79d3 atau nilai prev_commit.txt)
PREV_COMMIT=$(cat "$BACKUP_DIR/prev_commit.txt")
git checkout "$PREV_COMMIT"

# 3. Kembalikan data/env jika diperlukan
if [ -f "$BACKUP_DIR/server.env" ]; then
  cp -a "$BACKUP_DIR/server.env" server/.env
fi

# 4. Nyalakan kembali service & cek status
systemctl start lumiseal-api
curl -i http://127.0.0.1:80/api/health
curl -s http://127.0.0.1:80/api/openapi.json | head -n 10
```

---

## 7. Verifikasi Melalui Cloudflare Tunnel

Jalankan verifikasi dari mesin eksternal (Windows/laptop) terhadap domain publik `https://navyseal.stei.site`:

```bash
# A. Health check (Expected: HTTP 200)
curl -i https://navyseal.stei.site/api/health

# B. OpenAPI v0.3.0 (Expected: version "0.3.0" dan semua path v0.3.0)
curl -s https://navyseal.stei.site/api/openapi.json

# C. Smoke test Auth, Profile, Sessions, Student Reply, dan Assessment
# 1. Pastikan /profile tanpa token ditolak (HTTP 401)
curl -i https://navyseal.stei.site/api/profile

# 2. Register user uji (HTTP 201) -> ambil accessToken dari response JSON
curl -i -X POST https://navyseal.stei.site/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"name":"Uji Deploy","email":"uji-deploy@example.com","password":"password123"}'

# 3. Login (HTTP 200)
curl -i -X POST https://navyseal.stei.site/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"uji-deploy@example.com","password":"password123"}'

# 4. Akses profile dengan Bearer token (HTTP 200)
curl -i https://navyseal.stei.site/api/profile \
  -H "Authorization: Bearer <ACCESS_TOKEN>"

# 5. Buat/simpan sesi dan ambil daftar sesi (HTTP 200)
curl -i -X PUT https://navyseal.stei.site/api/sessions/smoke-session-1 \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -d '{"session":{"id":"smoke-session-1","topic":"Fotosintesis","objectives":"Menjelaskan cahaya dan klorofil","difficulty":"Beginner","documents":[],"messages":[],"status":"active","createdAt":"2026-12-09T00:00:00.000Z"}}'

curl -i https://navyseal.stei.site/api/sessions \
  -H "Authorization: Bearer <ACCESS_TOKEN>"

# 6. Endpoint AI Student & Assessment (HTTP 200)
curl -i -X POST https://navyseal.stei.site/api/student/reply \
  -H "Content-Type: application/json" \
  -d '{"session":{"id":"smoke-session-1","topic":"Fotosintesis","objectives":"Menjelaskan cahaya","difficulty":"Beginner"},"messages":[]}'

curl -i -X POST https://navyseal.stei.site/api/assessment/evaluate \
  -H "Content-Type: application/json" \
  -d '{"session":{"id":"smoke-session-1","topic":"Fotosintesis","objectives":"Menjelaskan cahaya","difficulty":"Beginner"},"messages":[{"id":"m1","sender":"user","text":"Tumbuhan memakai cahaya dan klorofil, misalnya daun hijau membuat glukosa.","createdAt":"2026-12-09T00:01:00.000Z"}]}'
```

---

## 8. Integrasi Frontend & Troubleshooting Expo Go (`/root/LumiSeal`)

Masalah Expo Go (`"Sorry about that. You can go back to Expo home or try reload the project."`) terpisah dari health check backend. Periksa langkah-langkah berikut pada direktori frontend di STB (`/root/LumiSeal`):

1. **Sinkronkan repository & dependency frontend di STB:**
   Commit `c68ce27` menambahkan `expo-secure-store` dan `@react-native-async-storage/async-storage` ke `package.json`. Jika `/root/LumiSeal` baru di-pull tanpa `npm ci`, bundle/native module akan gagal dimuat di Expo Go:
   ```bash
   cd /root/LumiSeal
   git pull --ff-only origin master
   npm ci
   ```
2. **Pastikan `.env.local` frontend mengarah ke API produksi:**
   ```dotenv
   EXPO_PUBLIC_API_URL=https://navyseal.stei.site/api
   ```
3. **Verifikasi versi SDK Expo Go di HP:**
   `package.json` menggunakan `"expo": "~58.1.1"`. Pastikan aplikasi Expo Go pada perangkat Android/iOS mendukung **Expo SDK 58**; ketidakcocokan versi SDK atau modul native yang belum terpasang memicu layar error *"Sorry about that..."*.
4. **Pastikan Metro mengiklankan IP LAN STB yang benar dan port `8081` terbuka:**
   Jika STB memiliki banyak interface jaringan (Docker, Tailscale, WireGuard, atau bridge), Metro `--host lan` bisa memilih IP virtual alih-alih IP LAN Wi-Fi/router. Tentukan IP LAN STB secara eksplisit:
   ```bash
   cd /root/LumiSeal
   # Cek IP LAN STB (mis. 192.168.1.x)
   ip -4 addr show
   # Pastikan firewall mengizinkan TCP 8081 di LAN
   ss -tulpn | grep 8081

   # Jalankan Expo dengan hostname IP LAN STB
   REACT_NATIVE_PACKAGER_HOSTNAME=<IP_LAN_STB> npx expo start --host lan --clear
   ```
   Untuk menguji konektivitas dari HP sebelum membuka Expo Go, buka `http://<IP_LAN_STB>:8081/status` di browser HP (harus mengembalikan `packager-status:running`). Jika jaringan Wi-Fi menerapkan *client isolation* atau memblokir port `8081`, gunakan mode tunnel Expo (`npx expo start --tunnel --clear`) sebagai alternatif sementara.
