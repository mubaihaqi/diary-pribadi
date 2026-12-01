# DESAIN — Sistem Desain Diary Pribadi (Material Design 3)

Wajib diikuti untuk semua tampilan. Semua warna, permukaan, bentuk, dan tipografi hidup di satu tempat (`src/theme/`) sebagai variabel CSS dan konfigurasi tema/Tailwind. Komponen **tidak boleh** memakai nilai warna hex mentah atau ukuran sembarang secara langsung di luar token tema.

## 1. Arah desain

- **Bahasa desain:** Material Design 3 (M3). Modern, bersih, lega, banyak ruang kosong, dan sudut membulat.
- **Warna:** Nuansa pastel lembut di atas permukaan gelap yang nyaman. **Tema gelap adalah default**; tema terang pastel dan mode ikut sistem tersedia di halaman Profil.
- **Kesan:** Tenang, hangat, dan fokus seperti jurnal pribadi malam hari. Satu aksen utama (lavender pastel), dua aksen pendukung (mint pastel dan peach pastel), tanpa ornamen yang ramai.
- **Elevasi:** Memakai **tonal elevation** (permukaan lebih terang = tingkat elevasi lebih tinggi), bukan bayangan gelap tebal.

## 2. Warna

### 2.1 Tema gelap pastel (default)

| Peran M3 | Nilai | Variabel CSS |
|---|---|---|
| primary | `#D0BCFF` | `--md-primary` |
| onPrimary | `#381E72` | `--md-on-primary` |
| primaryContainer | `#4F378B` | `--md-primary-container` |
| onPrimaryContainer | `#EADDFF` | `--md-on-primary-container` |
| secondary (mint) | `#B8E1D0` | `--md-secondary` |
| onSecondary | `#17372B` | `--md-on-secondary` |
| secondaryContainer | `#2F4F43` | `--md-secondary-container` |
| onSecondaryContainer | `#D3EDE2` | `--md-on-secondary-container` |
| tertiary (peach) | `#F5C2A8` | `--md-tertiary` |
| onTertiary | `#4A2A18` | `--md-on-tertiary` |
| tertiaryContainer | `#5E3A28` | `--md-tertiary-container` |
| onTertiaryContainer | `#FFDCCB` | `--md-on-tertiary-container` |
| error | `#F2B8B5` | `--md-error` |
| onError | `#601410` | `--md-on-error` |
| errorContainer | `#8C1D18` | `--md-error-container` |
| onErrorContainer | `#F9DEDC` | `--md-on-error-container` |
| background / surface | `#141218` | `--md-surface` |
| surfaceContainerLowest | `#0F0D13` | `--md-surface-container-lowest` |
| surfaceContainerLow | `#1D1B20` | `--md-surface-container-low` |
| surfaceContainer | `#211F26` | `--md-surface-container` |
| surfaceContainerHigh | `#2B2930` | `--md-surface-container-high` |
| surfaceContainerHighest | `#36343B` | `--md-surface-container-highest` |
| onSurface | `#E6E0E9` | `--md-on-surface` |
| onSurfaceVariant | `#CAC4D0` | `--md-on-surface-variant` |
| outline | `#938F99` | `--md-outline` |
| outlineVariant | `#49454F` | `--md-outline-variant` |
| scrim | `#000000` | `--md-scrim` |

### 2.2 Tema terang pastel (alternatif)

| Peran M3 | Nilai |
|---|---|
| primary / onPrimary | `#6750A4` / `#FFFFFF` |
| primaryContainer / on | `#EADDFF` / `#21005D` |
| secondary / onSecondary | `#3D6B58` / `#FFFFFF` |
| secondaryContainer / on | `#C2EBD8` / `#002115` |
| tertiary / onTertiary | `#8B4F36` / `#FFFFFF` |
| tertiaryContainer / on | `#FFDBCC` / `#33140A` |
| error / onError | `#B3261E` / `#FFFFFF` |
| surface | `#FEF7FF` |
| surfaceContainerLowest / Low / Container / High / Highest | `#FFFFFF` / `#F7F2FA` / `#F3EDF7` / `#ECE6F0` / `#E6E0E9` |
| onSurface / onSurfaceVariant | `#1D1B20` / `#49454F` |
| outline / outlineVariant | `#79747E` / `#CAC4D0` |

AI wajib memeriksa rasio kontras teks (minimal 4,5:1 untuk teks reguler dan 3:1 untuk komponen besar/ikon/batas) dan boleh menyesuaikan sedikit kecerahan/kegelapan warna jika dibutuhkan agar kontras tetap aman, lalu mencatat penyesuaian tersebut di `CATATAN-PROYEK.md`.

### 2.3 Warna fungsional

| Fungsi | Gelap | Terang |
|---|---|---|
| Tersinkron | `#A8DAB5` | `#2E7D32` |
| Menunggu | `#F7DC9A` | `#8A6100` |
| Gagal | `#F2B8B5` | `#B3261E` |

Dipakai khusus untuk indikator status sinkronisasi dan pesan galat.

### 2.4 Warna kategori catatan (chip dan ikon)

| Kategori | Ikon Material Symbols | Warna pastel (gelap) | Warna (terang) |
|---|---|---|---|
| `Lihat` | `visibility` | `#AEC6FF` | `#2F5DA8` |
| `Dengar` | `hearing` | `#A8DAC9` | `#2F6B58` |
| `Tulis` | `edit` | `#E8B4D0` | `#8E3F6B` |
| `Makan` | `restaurant` | `#F5C2A8` | `#8B4F36` |

Chip kategori memakai latar kontainer gelap bertint lembut dari warna kategori (sekitar 16%) serta ikon dan label teks berwarna kategori tersebut.

## 3. Tipografi

Font antarmuka: **Roboto** (dibundel lewat `@fontsource/roboto` agar siap offline). Font catatan: **Sans** (`Roboto`), **Serif** (`Lora`, dibundel lewat `@fontsource/lora`), dan **Script** (`Caveat`, dibundel lewat `@fontsource/caveat`, dirender 2px lebih besar agar nyaman dibaca).

| Skala M3 | Ukuran / tinggi baris | Berat | Dipakai untuk |
|---|---|---|---|
| `headlineSmall` | `24px / 32px` | `400` | Judul catatan di editor |
| `titleLarge` | `22px / 28px` | `400` | Judul layar di bilah atas |
| `titleMedium` | `16px / 24px` | `500` | Judul kartu, judul bagian |
| `titleSmall` | `14px / 20px` | `500` | Judul baris pengaturan |
| `bodyLarge` | `16px / 24px` | `400` | Teks umum |
| `bodyMedium` | `14px / 20px` | `400` | Pratinjau kartu, teks sekunder |
| `labelLarge` | `14px / 20px` | `500` | Tombol |
| `labelMedium` | `12px / 16px` | `500` | Chip, label navigasi |
| `isiCatatan` (khusus) | `17px / 28px` | `400` | Isi catatan di editor dan mode lihat |

Ukuran mengikuti pengaturan ukuran font sistem perangkat sejauh didukung oleh CSS/viewport.

## 4. Bentuk, elevasi, dan jarak

| Token | Nilai | Dipakai untuk |
|---|---|---|
| `--shape-xs` | `4px` | Elemen kecil / indikator mikro |
| `--shape-sm` | `8px` | Chip kategori / filter |
| `--shape-md` | `12px` | Kartu catatan, kolom input |
| `--shape-lg` | `16px` | FAB, kartu besar / panel |
| `--shape-xl` | `28px` | Dialog, bottom sheet |
| `--shape-full` | `999px` | Tombol kapsul, search bar, indikator pil |

- **Tonal elevation:** Level 0 = `surface`; Level 1 = `surfaceContainerLow`; Level 2 = `surfaceContainer`; Level 3 = `surfaceContainerHigh`; Level 4 = `surfaceContainerHighest`. Bayangan (*shadow*) hanya tipis untuk FAB dan dialog.
- **Jarak:** Kelipatan `4px`. Margin halaman `16px` (HP) dan `24px` (tablet). Jarak antarkartu `12px`.

## 5. Interaksi dan gerak

- **State layer:** Hover `8%`, fokus `10%`, tekan `10%`, seret `16%` (menggunakan warna `onSurface` atau warna konten terkait), dilengkapi efek *ripple* halus saat ditekan.
- **Fokus:** Cincin fokus `2px` berwarna `primary`, terlihat jelas saat navigasi keyboard/fokus.
- **Gerak:** Easing `cubic-bezier(0.2, 0, 0, 1)` (*emphasized*), durasi `200ms` sampai `300ms`. Transisi antar layar memakai *fade through* atau *shared axis* horizontal sederhana. Hormati preferensi `prefers-reduced-motion`.
- **Skeleton:** Gunakan *skeleton* bertint (`surfaceContainerHigh`) saat memuat daftar, bukan layar kosong mendadak.

## 6. Komponen

| Komponen | Spesifikasi |
|---|---|
| Top app bar | Tipe *small*, tinggi `64px`, latar `surface`; berubah ke `surfaceContainer` saat konten digulir. Ikon cari di kanan |
| Navigation bar (HP) | Tinggi `80px`, latar `surfaceContainer`, indikator aktif berbentuk pil `64×32px` warna `secondaryContainer`, label di bawah ikon. Dua tujuan utama: **Beranda** dan **Profil** |
| Navigation rail (tablet ≥ 600dp) | Lebar `80px` di kiri, isi sama dengan navigation bar, FAB di atas rail |
| FAB | `56×56px`, `shape-lg`, warna `primaryContainer` dengan ikon `add` (`onPrimaryContainer`); di kanan bawah, `16px` di atas navigation bar |
| Search view | Layar penuh; kolom pil tinggi `56px` warna `surfaceContainerHigh`, ikon kembali dan hapus |
| Filter chip | Tinggi `32px`, `shape-sm`; terpilih = `secondaryContainer` dengan ikon centang |
| Segmented button | Tinggi `40px`, 2 segmen (`Grid`/`Kalender` dan `Lihat`/`Edit`); terpilih = `secondaryContainer` |
| Kartu catatan | Tipe *filled*: latar `surfaceContainerHigh`, `shape-md`, padding `12px`, tanpa bayangan; ditekan = state layer. Isi: tanggal (`labelMedium`, `onSurfaceVariant`), chip kategori (`Lihat`/`Dengar`/`Tulis`/`Makan`), judul (`titleMedium`), pratinjau (`bodyMedium`, maksimal 4 baris), miniatur gambar, penanda lampiran |
| Tombol | Utama *filled* (`primary`), sekunder *tonal* (`secondaryContainer`), tersier *outlined*, *text*; tinggi `40px`, `shape-full`, area sentuh minimal `48px` |
| Kolom teks | Tipe *filled*, tinggi `56px`, label mengambang, pesan galat di bawah dengan warna `error` |
| Dialog | `shape-xl`, latar `surfaceContainerHigh`, judul `titleLarge`, tombol aksi di kanan bawah |
| Bottom sheet | `shape-xl` di sudut atas, *handle* di tengah atas |
| Snackbar | Latar `inverseSurface`, aksi teks (misalnya "Urungkan") |
| Baris pengaturan | Tinggi `56px`, ikon di kiri, judul `titleSmall`, keterangan `bodyMedium` |
| Progress | Linear untuk unggah, circular untuk menunggu |
| Keypad PIN | Tombol angka bulat `72px` (`3×4`), latar `surfaceContainerHigh`, angka `titleLarge`; 6 titik indikator di atas (terisi = `primary`); tombol hapus ikon `backspace` |
| Toolbar editor | Menempel di atas keyboard, latar `surfaceContainerHigh`, ikon `24px` dengan area sentuh `48px`; ikon aktif memakai warna `primary` |

Semua ikon memakai **Material Symbols Rounded** (`24px`, bobot `400`).

## 7. Layar

- **Kunci PIN:** Latar `surface`, nama aplikasi dan sapaan di atas, 6 titik PIN, keypad 6 angka. Tautan "Lupa PIN" di bawah.
- **Penyiapan pertama:** Sambutan singkat, ikon/ilustrasi bersih, tombol utama "Masuk dengan Google".
- **Beranda (HP):** Top app bar (nama aplikasi, ikon cari) → header (sapaan dan tanggal, foto profil kecil, kartu kata motivasi berwarna `primaryContainer` dengan huruf serif miring, deretan acara hari ini & besok sebagai chip kecil) → filter chip kategori (`Semua`, `Lihat`, `Dengar`, `Tulis`, `Makan`) → segmented `Grid`/`Kalender` → grid 2 kolom gaya *masonry* → FAB → navigation bar.
- **Beranda (tablet):** Navigation rail di kiri, grid 3 sampai 4 kolom, konten maksimum selebar `1040px` di tengah.
- **Kalender:** Kalender bulanan (hari ini disorot `primary`, hari yang punya catatan bertitik `secondary`), daftar kartu hari terpilih di bawahnya.
- **Editor:** Top app bar (kembali, segmented `Lihat`/`Edit`, indikator sinkron, menu titik tiga) → tanggal → judul (`headlineSmall`) → chip kategori (`Lihat`, `Dengar`, `Tulis`, `Makan`) → isi → blok lampiran (gambar & audio di bawah teks) → toolbar. Lebar teks maksimum `720px` di tablet.
- **Pencarian:** Search view penuh, chip filter kategori dan rentang tanggal, hasil berupa kartu dengan kata yang cocok disorot (warna `tertiaryContainer`).
- **Profil:** Foto besar dan nama di atas, lalu baris-baris pengaturan (Tema, PIN 6 angka, Folder Drive, Status sinkron, Akun Google, Sampah, Cadangan, Tentang).
- **Sampah:** Daftar kartu catatan terhapus dengan tombol Pulihkan dan Hapus permanen/arsip sesuai aturan.

## 8. Kondisi khusus

- **Loading:** *Skeleton* bertint. **Kosong:** Ikon besar lembut, teks ramah ("Mulai catatan pertamamu"), tombol "Buat catatan".
- **Error:** Jelaskan apa yang terjadi dan apa yang bisa dilakukan dengan bahasa yang mudah dipahami, disertai tombol aksi yang relevan.
- **Offline:** Pita kecil di bawah top app bar berwarna `tertiaryContainer`: "Kamu sedang offline. Catatan tetap tersimpan dan akan disinkron nanti."
- **Status sinkron:** Ikon kecil berwarna sesuai bagian 2.3; ketuk untuk membuka ringkasan status sinkronisasi.

## 9. Teks antarmuka

Bahasa Indonesia santai tapi sopan. Huruf kapital hanya di awal kalimat. Tombol diawali kata kerja ("Simpan", "Buat catatan", "Pulihkan"). Hindari tanda seru berlebihan. Sapaan menyesuaikan waktu ("Selamat pagi", "Selamat siang", "Selamat sore", "Selamat malam").

## 10. Aksesibilitas

- Kontras teks minimal `4,5:1`; elemen non-teks minimal `3:1`.
- Semua tombol ikon wajib memiliki `aria-label` yang jelas. Urutan fokus logis.
- Area sentuh minimal `48×48px`.
- Informasi status tidak disampaikan hanya lewat warna (sertakan ikon atau label teks).

## 11. Variabel CSS awal (tempel di `src/theme/tokens.css`)

```css
:root, :root[data-theme="dark"] {
  --md-primary: #D0BCFF;            --md-on-primary: #381E72;
  --md-primary-container: #4F378B;  --md-on-primary-container: #EADDFF;
  --md-secondary: #B8E1D0;          --md-on-secondary: #17372B;
  --md-secondary-container: #2F4F43; --md-on-secondary-container: #D3EDE2;
  --md-tertiary: #F5C2A8;           --md-on-tertiary: #4A2A18;
  --md-tertiary-container: #5E3A28; --md-on-tertiary-container: #FFDCCB;
  --md-error: #F2B8B5;              --md-on-error: #601410;
  --md-error-container: #8C1D18;    --md-on-error-container: #F9DEDC;
  --md-surface: #141218;
  --md-surface-container-lowest: #0F0D13;
  --md-surface-container-low: #1D1B20;
  --md-surface-container: #211F26;
  --md-surface-container-high: #2B2930;
  --md-surface-container-highest: #36343B;
  --md-on-surface: #E6E0E9;         --md-on-surface-variant: #CAC4D0;
  --md-outline: #938F99;            --md-outline-variant: #49454F;
  --md-ok: #A8DAB5; --md-warn: #F7DC9A; --md-fail: #F2B8B5;
  --md-cat-lihat: #AEC6FF; --md-cat-dengar: #A8DAC9;
  --md-cat-tulis: #E8B4D0; --md-cat-makan: #F5C2A8;
  --shape-xs: 4px; --shape-sm: 8px; --shape-md: 12px; --shape-lg: 16px; --shape-xl: 28px;
  --ease-emphasized: cubic-bezier(0.2, 0, 0, 1);
}
:root[data-theme="light"] {
  --md-primary: #6750A4;            --md-on-primary: #FFFFFF;
  --md-primary-container: #EADDFF;  --md-on-primary-container: #21005D;
  --md-secondary: #3D6B58;          --md-on-secondary: #FFFFFF;
  --md-secondary-container: #C2EBD8; --md-on-secondary-container: #002115;
  --md-tertiary: #8B4F36;           --md-on-tertiary: #FFFFFF;
  --md-tertiary-container: #FFDBCC; --md-on-tertiary-container: #33140A;
  --md-error: #B3261E;              --md-on-error: #FFFFFF;
  --md-surface: #FEF7FF;
  --md-surface-container-lowest: #FFFFFF;
  --md-surface-container-low: #F7F2FA;
  --md-surface-container: #F3EDF7;
  --md-surface-container-high: #ECE6F0;
  --md-surface-container-highest: #E6E0E9;
  --md-on-surface: #1D1B20;         --md-on-surface-variant: #49454F;
  --md-outline: #79747E;            --md-outline-variant: #CAC4D0;
  --md-ok: #2E7D32; --md-warn: #8A6100; --md-fail: #B3261E;
  --md-cat-lihat: #2F5DA8; --md-cat-dengar: #2F6B58;
  --md-cat-tulis: #8E3F6B; --md-cat-makan: #8B4F36;
}
