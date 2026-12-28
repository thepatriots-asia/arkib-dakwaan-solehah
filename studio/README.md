# Studio Video The Patriots

Buat video penerang menegak (1080 × 1920, 30 FPS, 60–120 saat) untuk TikTok dan Facebook Reels. **Semuanya boleh dibuat dari telefon**: Claude Code Mobile untuk kandungan, GitHub untuk render.

## Buat video dari telefon

**1. Minta Claude tulis video.** Dalam Claude Code Mobile, pilih repo ini dan taip, contohnya:

> Buat video baharu dalam studio tentang sejarah Terusan Suez, 75 saat. Guna angka bersumber sahaja.

Claude akan buat satu fail dalam `studio/projects/`, contohnya `terusan-suez.json`.

**2. Render.** Buka repo di GitHub (pelayar telefon):

1. Tab **Actions**
2. Pilih **Studio - Render video**
3. Tekan **Run workflow**
4. Isi nama projek, pilih `draf` (cepat) atau `penuh`
5. Tekan **Run workflow** yang hijau

**3. Muat turun.** Buka larian yang siap, skrol ke **Artifacts**, tekan fail `.mp4`. Fail tidak di-zip. Gambar muka depan ada di sebelahnya. Fail disimpan 30 hari dan anda perlu log masuk GitHub.

> Butang **Run workflow** hanya muncul selepas fail workflow berada dalam branch `main`.

## Tambah suara kemudian

Video boleh dirender dengan sari kata dahulu. Apabila sedia merakam:

1. Buka larian render di GitHub. **Skrip bacaan** ada dalam ringkasannya.
2. Rakam dengan aplikasi perakam telefon. **Satu fail bagi setiap babak** paling mudah: tersilap satu, rakam semula satu.
3. Di GitHub, buka `studio/public/assets/suara` → **Add file** → **Upload files**.
4. Beritahu Claude: *"Pasang rakaman dalam folder suara pada projek terusan-suez."*

Panjang babak dan sari kata akan ikut rakaman. Rakaman tidak dipotong.

| Cara | Tetapan dalam fail projek |
|---|---|
| Satu fail setiap babak | `"voice": "suara/hook.m4a"` dalam babak |
| Satu fail penuh | `"voiceover": "suara/penuh.m4a"` di atas |
| Sari kata tepat (SRT, cth. dari CapCut) | `"subtitles": "suara/penuh.srt"` di atas |
| Sari kata bermasa setiap babak | `"captions": [{"from": 0, "to": 1.8, "text": "..."}]` bersama `voice`; gabungan teksnya mesti sama dengan `narration` |
| Dua penutur | tambah `"kedua": true` pada `captions` penutur kedua; kotaknya jadi aprikot |

Format: M4A, MP3, WAV, OGG. Dengan satu fail penuh, masa babak ialah anggaran, jadi sertakan SRT atau laraskan `seconds`.

**Repo ini awam.** Rakaman dan gambar yang dimuat naik boleh dilihat sesiapa.

## Tambah gambar

Muat naik ke `studio/public/assets/gambar`, kemudian daftar dengan kredit dan lesen:

```json
"assets": {
  "pelabuhan": {
    "file": "gambar/pelabuhan.jpg",
    "credit": "Nama jurugambar",
    "licence": "CC BY 4.0",
    "url": "https://..."
  }
}
```

Gambar tanpa kredit dan lesen tidak akan dirender. Untuk paralaks, tambah PNG lut sinar sebagai `foreground`.

## Jenis babak

| `type` | Untuk apa |
|---|---|
| `hook` | Pembuka: satu fakta besar dalam saat pertama |
| `headlines` | Keratan tajuk berita sebenar |
| `map` | Peta dunia, laluan, kapal dan penanda bergerak |
| `number` | Angka besar dengan piktogram |
| `bars` | Carta bar |
| `timeline` | Garis masa ikut skala tahun |
| `compare` | Dua lebar atau jarak pada skala sama |
| `diagram` | `corong` (laluan sempit) atau `rantai` (sebab → akibat) |
| `photo` | Gambar dengan zum, bulatan dan anak panah |
| `kinetic` | Teks bergerak, petikan |
| `cutouts` | Potongan kertas: gambar, video, tugasan |
| `network` | Seorang pelaku dan banyak sasaran, boleh bermula dengan peta |
| `contrast` | Perlahan lawan pantas (rajah konsep) |
| `level` | Papan tahap yang bertukar, dengan kad kenyataan |
| `split` | Skrin belah dengan mesej A ≠ B |
| `checklist` | Senarai status, termasuk yang belum selesai |
| `calendar` | Tarikh yang ditanda pada kalendar |
| `people` | Kaunter dan pelanggan, atau gambar sebenar |
| `safety` | Telefon, perisai dan nasihat |
| `tv` | Pembuka: tiga TV 3D dengan tajuk stesen sebenar, atau klip berita yang ada kebenaran (`clip`, `clipFrom`) |
| `closing` | Sumber, kredit dan pendedahan (pilihan) |

**Versi 3D:** tambah `"tigaD": true` pada `cutouts`, `network`, `number` (piktogram kad), `contrast`, `split`, `people` atau `safety`, dan `"glob": true` pada `map` untuk glob yang berputar dan zum.

`"cue": "sembilan bank"` membuat animasi muncul tepat ketika perkataan itu disebut. Ia turut ikut rakaman suara.

Sari kata dan label sumber muncul sendiri. Dalam teks, `*bintang*` menandakan perkataan yang diserlahkan.

Video semasa: [`ai-bank.json`](projects/ai-bank.json) (100 saat). Contoh siap: [`demo.json`](projects/demo.json) (15 saat) dan [`selat-melaka.json`](projects/selat-melaka.json) (78 saat).

## Peraturan editorial

Render akan **gagal** jika:

- babak ada angka atau fakta tanpa `source`
- tajuk berita tiada penerbitan, tarikh dan pautan
- gambar tiada kredit dan lesen
- video penuh di luar 60–120 saat

Sistem hanya memeriksa bahawa sumber *disertakan*. **Manusia masih perlu buka pautan dan sahkan fakta sebelum terbit.**

## Jika render gagal

Buka larian di tab **Actions**. Sebabnya ditulis dalam ringkasan. Salin dan hantar kepada Claude.

Setiap perubahan pada `studio/` juga diuji sendiri oleh **Studio - Semakan automatik**, yang merender demo sebenar.

## Lesen

- **Remotion**: percuma untuk individu, organisasi hingga 3 orang dan badan bukan untung yang layak. Organisasi lebih besar perlu [lesen berbayar](https://www.remotion.dev/license).
- **Fon**: Bricolage Grotesque, Newsreader, Kalam (OFL).
- **Peta**: Natural Earth (domain awam). Sempadan mengikut data itu; semak jika topik melibatkan tuntutan wilayah.
- **Imej satelit**: mengandungi data Copernicus Sentinel-2 yang diubah suai (2025).
- **Kesan bunyi dan tekstur**: dijana sendiri, `scripts/generate-assets.py`.

Tiada API berbayar digunakan.

<details>
<summary>Arahan komputer (pilihan)</summary>

```
cd studio
npm ci
npm run dev                                  # pratonton
npm run check -- demo --skrip                # semak projek, cetak skrip
npm run render -- demo --kualiti draf        # MP4 dalam out/
npm run render -- demo --bingkai 30,90       # gambar bingkai sahaja
npm run verify                               # semua ujian
```

</details>
