# Studio video The Patriots

Satu fail `projects/<nama>.json` = satu video. Untuk video baharu, tulis JSON sahaja; ubah komponen hanya jika tiada jenis babak yang sesuai. Skema dengan ulasan: `src/schema.ts`. Contoh lengkap semua jenis: `projects/selat-melaka.json`.

Pengguna bekerja dari telefon: buat kerja hujung ke hujung, dan hantar bingkai pratonton, bukan arahan terminal.

## Aliran kerja

1. Cari dan sahkan fakta. Simpan pautan dalam `source.url` dan pengiraan dalam `source.note`.
2. Tulis JSON dengan `kind: "penuh"` dan `durationSeconds` 60–120.
3. `npm run verify`, kemudian `npm run render -- <nama> --bingkai 30,120,...` dan **lihat** bingkai di `out/`. `--panduan` menunjukkan kawasan yang ditutup antara muka TikTok.
4. Commit dan push. Pengguna merender melalui Actions → Studio - Render video.

Dalam sesi awan, tetapkan `REMOTION_BROWSER` kepada binari headless shell di bawah `/opt/pw-browsers`.

## Peraturan

- Jangan reka angka, petikan atau tajuk berita. `headline` disalin tepat, dalam bahasa asal. Jika tidak dapat disahkan, tinggalkan dan beritahu pengguna.
- Jangan guna imej janaan AI atau gambar tanpa lesen jelas. Jangan tiru logo, warna kuning atau grafik Vox.
- Setiap animasi mesti menerangkan satu fakta. Tukar peralihan antara babak.
- Narasi: Bahasa Melayu Malaysia (bukan Indonesia), ayat pendek, sekitar 2.5 perkataan sesaat. Titik perpuluhan `2.7`, ribuan `102,525`.
- Warna dan fon dari `src/theme.ts` sahaja. Dalam carta, satu bar marun, selebihnya neutral.
- Kandungan penting kekal dalam `SAFE`; sari kata dan label sumber mempunyai ruang sendiri di bawahnya.
- 3D (`src/three/`, `@remotion/three`): guna `Stage`, bahan matte dan warna tema; label ialah HTML melalui `projector()`. Carta data kekal 2D supaya nilai tidak herot. Jangan lukis laluan serangan antara negara tanpa sumber.
- Animasi mesti bergantung pada `useCurrentFrame()` sahaja; tiada animasi CSS, `Math.random()` atau `Date`.
