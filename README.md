# BagiBareng

Split bill dari foto struk. PWA khusus HP (tidak ada tampilan desktop). Next.js 16 + Tailwind v4.

## Alur

1. **Foto → teks (di HP).** Tesseract.js membaca struk di perangkat (adaptive threshold untuk bayangan/kertas thermal pudar). Foto **tidak** dikirim ke server. Struk panjang bisa difoto 2–4 bagian.
2. **Teks → JSON.** Tiap baris jadi `{ t, n }` (teks + angka rupiah yang terdeteksi), supaya token AI hemat.
3. **AI merapikan** (`/api/tidy`, SumoPod → Claude Haiku, sama seperti Stashed). Item (nama rapi, qty, total baris, add-on & diskon per item), pajak/service/diskon/ongkir/pembulatan, subtotal & total tercetak.
4. **Cek "tanpa miss" di server.** Setiap baris yang berisi angka harus dipakai sebagai item, biaya, atau dilewati dengan alasan (total, pembayaran, kembalian…). Jumlah item harus cocok dengan subtotal, dan item + biaya harus cocok dengan total. Kalau tidak cocok, AI dipanggil sekali lagi dengan daftar masalahnya. Selisih yang tetap tidak bisa dijelaskan **tidak dipaksa cocok**: selisihnya ditampilkan ke pengguna.
5. **Pembagian.** Per item (bisa porsi, misal 3 es teh → Budi 2, Ani 1). Pajak, service, dan diskon dibagi proporsional, ongkir dibagi rata. Pembulatan memakai metode *largest remainder*, jadi total semua orang selalu pas sampai rupiah terakhir.

## Setup

```bash
cp .env.example .env.local   # isi SUMOPOD_API_KEY
npm install
npm run dev
```

| Env | |
|---|---|
| `SUMOPOD_API_KEY` | wajib, hanya di server |
| `SUMOPOD_MODEL` | opsional; kosong = Claude Haiku terbaru di SumoPod |
| `SUMOPOD_REASONING_EFFORT` | opsional; default `low` (hemat token, akurasinya sama di pengujian), `default` = bawaan model |
| `APP_TOKEN` | opsional; kalau di-set, aplikasi meminta token sekali (Pengaturan) dan mengirim `X-BagiBareng-Token` |

## PWA (setelan sama dengan Rayce)

- `scripts/build-sw.mjs` membuat `public/sw.js` dengan versi baru setiap `dev`/`build`. Isinya precache app shell `/`, cache-first untuk `/_next/static` dan data Tesseract, dan `/api` tidak pernah di-cache. SW baru langsung mengambil alih.
- `components/PwaClient.tsx`: memanggil `reg.update()` saat app kembali ke foreground (throttle 1 menit) dan tiap 30 menit, lalu reload sekali saat `controllerchange`. Di mode standalone: tidak ada long-press, seleksi teks, atau pinch/double-tap zoom (input tetap bisa diseleksi).
- `next.config.ts`: `/sw.js` di-serve dengan `no-cache, no-store, must-revalidate`, dan manifest dengan `no-cache`.
- Ikon: `npm run icons` (dari `scripts/icon-source.png`).
- Splash: `components/Splash.tsx` (animasi, latar sama dengan beranda, diputar sampai selesai setiap app dibuka atau di-refresh, tap untuk skip). Launch image iOS yang sama dengan frame pertamanya: `npm run splash` (dari `scripts/splash.mjs`, daftar perangkat di `lib/splash-devices.json`).
- Animasi scan: `components/ScanStage.tsx` (layar penuh, foto struk terurai jadi serat bercahaya yang ditarik Bon 3D). Bon 3D dibuat di Blender dari kode: `scripts/bon3d/bon.py` lalu dikemas jadi `public/bon3d/bon.webp` + `meta.json` oleh `scripts/bon3d/build.mjs` (`npm run bon3d`, butuh `blender` di PATH).
