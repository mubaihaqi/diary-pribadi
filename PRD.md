# PRD — Aplikasi Mindnotes (Offline-First PWA)

## 1. Ringkasan & Tujuan Produk
Membangun aplikasi *Mindnotes* berbasis **Progressive Web App (PWA)** yang sepenuhnya berjalan di sisi klien (*zero-backend*) untuk digunakan secara nyaman di **HP Android** dan **Tablet Android** (melalui Google Chrome, serta tetap dapat diakses/diuji di browser desktop).

Tujuan utamanya:
* Memberikan ruang jurnal pribadi yang cepat, tenang, dan privat dengan dukungan penuh mode *offline* (*local-first*).
* Menyimpan data dan berkas media langsung ke ekosistem Google milik pengguna (`justnuqthoh@gmail.com`) tanpa server backend atau database pihak ketiga tambahan.
* Mendukung penggunaan lintas perangkat (HP dan tablet Android) dengan keamanan PIN 6 angka dan sinkronisasi otomatis saat kembali online.

---

## 2. Pengguna, Perangkat & Lingkungan Kerja
* **Pengguna utama:** Pemilik akun Google `justnuqthoh@gmail.com`.
* **Perangkat target:** HP Android dan Tablet Android (Google Chrome, *installable* ke layar utama / PWA).
* **Lingkungan pengembangan & publikasi:** Dikembangkan di workspace lokal (Zed), disimpan di repositori GitHub *private* bernama `diary-pribadi`, dan di-*deploy* ke Vercel.

---

## 3. Tech Stack & Arsitektur Teknis (Zero-Backend Frontend)
Aplikasi ini **100% frontend** (tidak menggunakan Supabase, Firebase, backend server kustom, atau autentikasi pihak ketiga selain Google Identity Services / OAuth 2.0):

* **Bahasa:** TypeScript (strict mode)
* **UI Framework & Bundler:** React + Vite
* **Styling & Sistem Desain:** Tailwind CSS + token tema Material Design 3 (pastel dominan gelap sebagai default) + komponen UI bergaya M3 (Radix/shadcn atau komponen M3 kustom berbasis token)
* **Penyimpanan Lokal (Offline-First):** IndexedDB menggunakan **Dexie** (`catatan`, `media`, `outbox`, `meta`, termasuk field `teks_polos` untuk pencarian cepat)
* **Editor Teks Kaya (*Rich Text Editor*):** **Tiptap** (paragraf, tebal, miring, indent, rata kiri/tengah/kanan, serta 3 pilihan font: `Sans` = Roboto, `Serif` = Lora, `Script` = Caveat yang dibundel agar jalan offline)
* **State Management:** **Zustand**
* **Validasi & Keamanan Konten:** **Zod** (validasi skema data/impor/sinkronisasi) & **DOMPurify** (sanitasi HTML catatan)
* **Tanggal & Utilitas Arsip:** **date-fns** & **fflate** (pembuatan/pembacaan arsip ZIP untuk ekspor/impor cadangan)
* **PWA:** **vite-plugin-pwa** (manifest, ikon, dan Service Worker untuk caching aset statis & akses offline)
* **Pengujian Unit:** **Vitest** (pengujian hash PIN, antrean/konflik sinkronisasi, normalisasi pencarian, dan utilitas cadangan)
* **Layanan Google (Client-Side APIs):**
  * **Google Identity Services (GIS / OAuth 2.0):** Login Google (`justnuqthoh@gmail.com` pada mode Testing)
  * **Google Sheets API:** Penyimpanan data terstruktur catatan, indeks media, dan pengaturan (`pin_hash`, preferensi)
  * **Google Drive API:** Penyimpanan berkas lampiran (`foto`, `audio`, dan `profil`) di folder khusus aplikasi
  * **Google Calendar API:** Pembacaan jadwal (*read-only*) dari kalender utama untuk acara hari ini dan besok
* **Web APIs Browser:**
  * **MediaRecorder API:** Perekaman suara untuk lampiran audio
  * **Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`, `id-ID`):** Dikte suara bahasa Indonesia di editor

---

## 4. Keamanan, PIN 6 Angka & Alur Akses
1. **PIN 6 Angka:** Aplikasi dikunci menggunakan **PIN 6 angka** dengan *keypad* di layar.
2. **Penyimpanan & Sinkronisasi PIN:** Hash PIN disimpan di *sheet* `settings` pada Google Sheets agar selaras antara HP dan tablet Android, serta di-cache secara aman di penyimpanan lokal untuk verifikasi saat offline. Jangan pernah menyimpan PIN mentah atau rahasia/token di kode maupun repositori Git.
3. **Alur Perangkat Baru:** Pengguna melakukan **Login dengan Google** terlebih dahulu untuk menghubungkan data/pengaturan dari Google Sheets/Drive, lalu memverifikasi atau mengatur **PIN 6 angka**. Setelah terhubung, akses harian cukup menggunakan PIN 6 angka.
4. **Auto-Lock & Percobaan Salah:**
   * Aplikasi otomatis terkunci kembali dan meminta PIN 6 angka setelah berada di latar belakang selama **5 menit**.
   * Terdapat jeda (*cooldown*) setelah **5 kali** salah memasukkan PIN berturut-turut.
5. **Lupa PIN:** Pengguna dapat melakukan verifikasi ulang **Login dengan Google** untuk mengatur ulang PIN 6 angka baru.

---

## 5. Fitur Utama & Fungsionalitas

### 5.1 Beranda, Header, Motivasi & Kalender
* **Sapaan & Tanggal:** Sapaan dinamis sesuai waktu ("Selamat pagi", "Selamat siang", "Selamat sore", "Selamat malam") beserta informasi tanggal.
* **Kartu Kata Motivasi:** Menampilkan kutipan motivasi acak dari **30 kalimat bawaan** (`src/data/kutipan.ts`), dengan nuansa umum dan fleksibel.
* **Jadwal Kalender (Hari Ini & Besok):** Menampilkan acara dari kalender utama Google Calendar (maksimal 3 acara terdekat di ringkasan header, dapat diketuk untuk melihat daftar lengkap, dan di-cache secara lokal agar tetap terbaca saat mode pesawat).
* **Indikator Status Sinkronisasi & Offline:**
  * Menampilkan status *Tersinkron*, *Menunggu / Antrean*, atau *Gagal* (dengan ikon & warna fungsional sesuai `DESAIN.md`).
  * Saat offline, tampil pita pemberitahuan bahwa aplikasi sedang offline dan perubahan tetap tersimpan lokal untuk disinkronkan nanti.

### 5.2 Daftar Catatan, Kategori, Kalender Bulanan & Pencarian
* **Multi-Catatan per Hari:** Pengguna dapat membuat lebih dari satu catatan pada tanggal yang sama.
* **Kategori Catatan:** Setiap catatan mendukung kategori:
  * `Lihat`
  * `Dengar`
  * `Tulis`
  * `Makan`
  * Dilengkapi *filter chip* di Beranda (`Semua`, `Lihat`, `Dengar`, `Tulis`, `Makan`).
* **Tampilan Grid & Kalender:** Tersedia *segmented button* untuk beralih antara tampilan **Grid** (2 kolom gaya *masonry* di HP, 3–4 kolom di tablet) dan **Kalender** bulanan (menandai hari yang memiliki catatan dan menampilkan daftar catatan pada tanggal terpilih).
* **Pencarian Offline:** Pencarian cepat secara lokal mencakup judul, isi teks polos (`teks_polos`), kategori, dan rentang tanggal, dengan penyorotan kata yang cocok pada hasil pencarian.
* **Sampah (*Trash*):** Menghapus catatan memindahkannya ke halaman **Sampah** (dan menggunakan *soft delete* / penanda status di Sheets, bukan menghapus baris secara keras), dengan opsi **Pulihkan**.

### 5.3 Editor Catatan, Mode Lihat/Edit & Lampiran Media
* **Mode Lihat vs Mode Edit:** Catatan yang sudah tersimpan dibuka dalam **mode lihat** terlebih dahulu, dengan tombol/segmen untuk beralih ke **mode edit**.
* **Formatting & Font:** Mendukung paragraf, tebal, miring, indent, rata kiri/tengah/kanan, serta pilihan font **Sans** (`Roboto`), **Serif** (`Lora`), dan **Script** (`Caveat`). Tersedia peringatan saat mendekati/melewati batas panjang teks (misalnya 50.000 karakter).
* **Lampiran Gambar & Audio:**
  * **Gambar:** Dapat diambil dari kamera atau galeri, diperbaiki orientasinya, disesuaikan ukurannya (sisi terpanjang maksimal ~1600 px, kompresi JPEG efisien sekitar kualitas 0,8), disimpan lokal terlebih dahulu, lalu diunggah ke subfolder foto di Google Drive.
  * **Audio:** Dapat memilih berkas audio dari perangkat atau merekam langsung memakai `MediaRecorder` (mendukung rekam, jeda/lanjut, berhenti/batal, durasi, pratinjau, batas ukuran, serta unggah bertahap/*resumable* untuk berkas besar), lalu disimpan ke subfolder audio di Google Drive.
  * **Posisi Lampiran:** Foto dan audio tampil sebagai **blok lampiran terpisah di bagian bawah teks** (galeri dan pemutar audio), bukan disisipkan sebagai *base64* mentah di tengah isi teks.

### 5.4 Dikte Suara Bahasa Indonesia
* Menggunakan **Web Speech API** (`id-ID`) dengan *interim results* dan hasil final yang masuk ke posisi kursor di editor.
* Mendukung penyambungan ulang otomatis saat jeda hening hingga tombol berhenti ditekan, serta konversi perintah suara tanda baca/baris baru (*"titik"*, *"koma"*, *"tanda tanya"*, *"tanda seru"*, *"baris baru"*).
* **Tanpa penyimpanan audio:** Suara dikte tidak disimpan/diunggah sebagai berkas audio lampiran ke Google Drive.
* Tombol dikte nonaktif saat offline dengan pesan jelas, menampilkan panduan jika izin mikrofon ditolak, dan tidak aktif bersamaan dengan perekaman audio lampiran.

### 5.5 Halaman Profil, Pengaturan Tema & Ekspor/Impor Cadangan
* **Profil Pengguna:** Menampilkan foto profil (dari kamera/galeri yang disimpan ke subfolder profil di Google Drive) dan nama pengguna yang tersinkron.
* **Pengaturan:**
  * **Tema:** Pilihan **Gelap** (default), **Terang**, dan **Ikut sistem** (nuansa pastel sesuai `DESAIN.md`).
  * **Keamanan:** Ganti PIN 6 angka dan alur **Lupa PIN** via Login Google.
  * **Google & Penyimpanan:** Informasi akun Google (`justnuqthoh@gmail.com`) + tombol keluar, status sinkron + tombol sinkron manual, pengelolaan folder Drive (termasuk opsi membuat/memastikan ulang struktur folder tanpa menghapus catatan), serta akses **Sampah**.
  * **Ekspor & Impor Cadangan:** Mengekspor arsip **ZIP** (berisi data JSON, berkas `.md` per catatan, dan lampiran bila dipilih) serta mengimpor cadangan dengan prinsip menambah catatan baru tanpa menimpa catatan yang sudah ada.

---

## 6. Struktur Penyimpanan Google Sheets & Google Drive
* **Google Drive:** Folder utama aplikasi (`Mindnotes`, atau `Diary Pribadi` untuk akun lama) dengan subfolder terstruktur untuk **foto**, **audio**, dan **profil** (serta *spreadsheet* aplikasi di dalamnya).
* **Google Sheets:** *Spreadsheet* aplikasi memuat *sheet* terstruktur untuk:
  * **Catatan (`notes`):** Identitas catatan, waktu buat/ubah, tanggal catatan, kategori (`Lihat` | `Dengar` | `Tulis` | `Makan`), judul, konten, metadata lampiran, dan status (*soft delete* / aktif).
  * **Media (`media`):** Metadata lampiran (tipe gambar/audio, ID berkas Drive, nama/ukuran/MIME, relasi ke catatan, dan status unggah).
  * **Pengaturan (`settings`):** Kunci/nilai konfigurasi seperti `pin_hash`, preferensi tema/profil, dan ID folder/sumber daya terkait.

---

## 7. Mekanisme Offline-First & Sinkronisasi
1. **Tulis Lokal Dulu:** Setiap pembuatan, pengubahan, atau penghapusan catatan/pengaturan ditulis terlebih dahulu ke **IndexedDB (Dexie)** sehingga tetap responsif meski tanpa koneksi internet.
2. **Antrean Sinkronisasi (*Outbox*):** Setiap perubahan dicatat di antrean `outbox` yang *idempotent* dengan mekanisme *retry* bertahap (*backoff*).
3. **Sinkronisasi Dua Arah & Konflik:** Saat online dan memiliki token Google yang valid, aplikasi mengunggah lampiran yang tertunda terlebih dahulu, menyinkronkan perubahan ke Google Sheets, dan menarik pembaruan dari perangkat lain. Jika terjadi suntingan bersamaan pada catatan yang sama, pembaruan terbaru diprioritaskan dan salinan konflik diamankan agar tidak ada teks yang hilang tanpa jejak.
4. **Penanganan Token Kedaluwarsa:** Jika token akses Google habis saat proses sinkronisasi berjalan, antrean lokal tidak dibuang dan pengguna dapat memperbarui sesi login untuk melanjutkan sinkronisasi.

---

## 8. Sistem Desain & Pengalaman Pengguna (Ringkasan)
Seluruh detail visual mengacu pada `DESAIN.md`:
* **Material Design 3**, nuansa pastel lembut, **tema gelap sebagai default** (`#141218` surface, `#D0BCFF` primary lavender, `#B8E1D0` secondary mint, `#F5C2A8` tertiary peach) dengan dukungan tema terang pastel dan mode ikut sistem.
* Menggunakan *tonal elevation* (`surfaceContainerLowest` hingga `surfaceContainerHighest`), sudut membulat terstandar, ikon Material Symbols Rounded, area sentuh minimal `48×48px`, kontras teks minimal `4,5:1`, serta bahasa Indonesia yang santai, sopan, dan jelas.

---

## 9. Roadmap Eksekusi Bertahap (Tahap 0 – 7)
* **Tahap 0 — Persiapan:** Menyiapkan repositori GitHub *private* `diary-pribadi`, merapikan seluruh dokumen `.md`, menghubungkan ke Vercel, dan mencatat alamat penting di `CATATAN-PROYEK.md`.
* **Tahap 1 — Fondasi:** Membangun kerangka PWA (`TypeScript`, `React`, `Vite`, `Tailwind`, token M3 pastel gelap, `Zustand`, `Dexie`, `vite-plugin-pwa`), layar loading, kunci PIN 6 angka + auto-lock 5 menit + jeda setelah 5 kali salah, beranda awal dengan 30 kutipan motivasi, serta publikasi awal ke Vercel.
* **Tahap 2 — Catatan Lokal:** Mengimplementasikan penyimpanan Dexie, editor Tiptap (format + 3 font), multi-catatan per hari, kategori (`Lihat`, `Dengar`, `Tulis`, `Makan`), mode lihat/edit, grid & kalender bulanan, pencarian offline, serta sampah & pemulihan.
* **Tahap 3 — Login Google & Sinkron:** Menyiapkan Google Cloud (`SETUP-GOOGLE-CLOUD.md`) dan `VITE_GOOGLE_CLIENT_ID` di Vercel, lalu mengimplementasikan Google Identity Services, pembuatan folder/spreadsheet Drive & Sheets, sinkronisasi `pin_hash`, serta `outbox` sinkronisasi & penanganan konflik/token.
* **Tahap 4 — Lampiran Gambar & Audio:** Mengimplementasikan pengambilan/kompresi gambar, perekaman/pemilihan audio (`MediaRecorder`), unggah ke Drive, blok lampiran di bawah teks, serta pemuatan ulang lintas perangkat dan antrean saat offline.
* **Tahap 5 — Dikte:** Mengimplementasikan dikte bahasa Indonesia (`Web Speech API`) di toolbar editor, perintah tanda baca/baris baru, *auto-restart* saat hening, penanganan izin/offline, dan pencegahan bentrok dengan perekaman audio lampiran.
* **Tahap 6 — Header, Kalender, Profil & Cadangan:** Mengaktifkan Google Calendar API (`calendar.readonly`), menampilkan jadwal hari ini & besok dengan cache offline, melengkapi halaman Profil (foto profil, tema, ganti/lupa PIN, kelola folder Drive, sinkron manual, keluar), serta ekspor/impor cadangan ZIP.
* **Tahap 7 — Uji Menyeluruh & Pengamanan:** Memverifikasi seluruh kriteria selesai dan `PANDUAN-UJI.md`, memastikan repo *private* & bebas rahasia, memasang header keamanan di `vercel.json` (termasuk CSP), merapikan pesan error & tampilan gelap/terang di HP/tablet, menjalankan pengujian Vitest, serta menulis `PANDUAN.md` dan `README.md`.

---

## 10. Kriteria Selesai (*Definition of Done*)
Aplikasi dinyatakan selesai apabila:
1. Seluruh fitur Tahap 1 sampai Tahap 6 berjalan di alamat produksi Vercel pada HP dan tablet Android (Google Chrome), baik saat online maupun dalam mode pesawat.
2. Login Google (`justnuqthoh@gmail.com`), PIN 6 angka, sinkronisasi Google Sheets & Drive, serta jadwal Google Calendar berfungsi tanpa kehilangan data atau menyimpan rahasia di kode/repo.
3. Kategori (`Lihat`, `Dengar`, `Tulis`, `Makan`), pencarian offline, lampiran foto/audio, dikte bahasa Indonesia, serta ekspor/impor cadangan telah teruji.
4. Tampilan konsisten dengan `DESAIN.md` (tema gelap pastel default, terang, dan ikut sistem), pengujian Vitest lulus, dan dokumentasi (`PANDUAN.md`, `README.md`, `CATATAN-PROYEK.md`) mutakhir.
