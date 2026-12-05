# LumiSeal

LumiSeal adalah aplikasi mobile React Native/Expo untuk belajar dengan cara mengajari Lumi, maskot anjing laut. Pengguna membuat sesi, memilih PDF opsional, menjelaskan topik melalui chat, lalu melihat penilaian dan progres.

## Status implementasi

Versi ini masih merupakan **prototipe lokal**:

- Tujuh layar tersedia: Welcome, Beranda, Buat Sesi, Chat, Penilaian, Progres, dan Profil.
- Expo Router menyediakan root stack dan tiga native tabs.
- Zustand menyimpan sesi di memori; data awal berasal dari `src/data/mockSessions.ts`.
- `StudentService` dan `AssessmentService` masih berbasis aturan lokal, bukan AI atau API backend.
- Pemilihan PDF tersedia, tetapi isi PDF belum dikirim, diparsing, atau digunakan sebagai konteks.
- Login, penyimpanan token, `ApiService`, integrasi API kelompok lain, dan APK release **belum tersedia**.

Akun demo belum diperlukan karena prototipe tidak memiliki autentikasi. Jangan menganggap data pada Profil atau riwayat awal sebagai data pengguna/backend sebenarnya.

## Menjalankan aplikasi

Prasyarat: Node.js 22.13 atau lebih baru dan npm.

```bash
npm ci
npm start
```

Perintah lain:

```bash
npm run android     # buka melalui emulator/perangkat Android
npm run ios         # buka melalui simulator/perangkat iOS yang didukung
npm run web         # jalankan versi web
```

Dokumentasi teknis aplikasi tersedia di `docs/LumiSeal_Dokumentasi.pdf`.

## Test harness dan pemeriksaan kualitas

```bash
npm test -- --runInBand
npm run test:coverage -- --runInBand
npm run lint
npx tsc --noEmit
npx expo-doctor
npx expo export --platform web
```

Pada pemeriksaan 2 Desember 2026, 5 suite/22 test lulus, lint dan typecheck lulus, Expo Doctor lulus 20/20, serta web export berhasil. Coverage statement untuk cakupan yang dikonfigurasi adalah 85,16%; route dan mock data tidak dihitung.

Pengujian berada di `__tests__/` dan fixture bersama di `test-utils/`:

- validasi form, format ukuran, dan deduplikasi PDF;
- selector statistik/progres;
- pembuatan sesi, pesan, dan penyelesaian sesi pada store;
- perilaku mock student/assessment services;
- smoke test layar Welcome dan navigasi ke tabs.

## Struktur penting

```text
src/
  app/                 route Expo Router (stack dan native tabs)
  components/ui/       komponen antarmuka reusable
  services/            student dan assessment service lokal
  store/               Zustand store dan selector
  theme/               warna, tipografi, spacing, dan layout
  types/               tipe domain TypeScript
  utils/               validasi/form helper dan generator ID
__tests__/             unit dan component test Jest
scripts/               utilitas proyek
docs/                  catatan produk dan dokumentasi PDF
```

## Status API publik

API LumiSeal v0.2.0 tersedia melalui Cloudflare Tunnel:

- Base URL: `https://navyseal.stei.site/api`
- Swagger UI: `https://navyseal.stei.site/api/docs`
- OpenAPI: `https://navyseal.stei.site/api/openapi.json`
- `GET /health`
- `POST /student/reply`
- `POST /assessment/evaluate`

Pada 3 Desember 2026, ketiga endpoint tersebut menjawab HTTP 200 dengan data uji nonsensitif. Health check melaporkan `mode: "persona"`; keberhasilan ini membuktikan API dan persona Lumi berjalan, tetapi bukan bukti bahwa LLM eksternal sudah terhubung.

Aplikasi mobile belum memakai API tersebut. Integrasi berikutnya perlu menambahkan `EXPO_PUBLIC_API_URL`, klien API dengan timeout/error handling, autentikasi berdasarkan kontrak yang tersedia, serta integrasi nyata dengan minimal dua kelompok lain. Origin API menggunakan port 80; aaPanel pada port 1122 adalah panel administrasi dan bukan target tunnel/API publik.

## Batasan tugas yang masih harus diselesaikan

1. Login dan penggunaan API sendiri harus diimplementasikan pada aplikasi berdasarkan OpenAPI; endpoint auth belum tersedia pada API v0.2.0.
2. Data dari API minimal dua kelompok lain harus dipakai pada fitur nyata, dengan timeout/cache/fallback.
3. Uji fungsional pada perangkat dan uji integrasi API dari aplikasi masih harus dilakukan.
4. Konfigurasi Expo Build/EAS, APK release, aset branding khusus, dan video final belum tersedia.
