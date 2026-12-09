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
  * **Ekspor & Impor Cadangan:** Mengekspor arsip **ZIP** (berisi data JSON, berkas `.md` per catatan, dan lampiran bila dipilih) serta mengimpor cadangan dengan prinsip menambah catatan baru tanpa menimpa catatan yang sudah ada. Cadangan `.json` `formatVersion: 2` menyertakan buku poin (`poin`, opsional); `formatVersion: 1` tetap dapat diimpor, dan impor tidak pernah memberi poin baru.
  * **Poin (`poin`):** Buku poin Baku yang hanya bertambah (`id`, `tanggal`, `jenis` `dapat`/`makan`, `sumber`, `ref_id`, `poin`, `created_at`, `updated_at`). Tidak ada penghapusan baris.

### 5.6 Kartu Ayat Harian (Tahap 8)
* **Pilihan kartu Beranda:** Pengaturan memiliki pilihan **Kartu Beranda: Motivasi | Ayat harian**. Disimpan **per perangkat** (tidak disinkronkan) di meta lokal `beranda_kartu_mode` (`'motivasi'` default | `'ayat'`). `motivation_card_visible` tetap mengatur tampil atau tidaknya kartu; mode hanya memilih isinya.
* **Tampilan ayat:** Kartu **ringkas berupa carousel 2 slide** (geser manual & auto-geser otomatis, berhenti bila `prefers-reduced-motion` aktif), tanpa teks berjalan: slide 1 teks Arab rata kanan (font Amiri Quran, `dir="rtl"`, `lang="ar"`), slide 2 terjemahan Indonesia, rujukan `Nama Surat: nomor ayat`, dan tombol **Salin** (Arab + arti + rujukan). Tidak ada tombol bagikan.
* **Pemilihan ayat:** `ayatHariIni(tanggalLokal, daftar)` mengambil `daftar[(hariKeDalamTahun - 1) % daftar.length]`. Murni, deterministik, offline, dan sama di semua perangkat pada tanggal yang sama tanpa sinkronisasi.
* **Data:** `src/data/ayatHarian.ts` berisi `AyatItem { id, surat, namaSurat, ayat, arab, terjemah }` dari daftar kurasi pemilik (minimal 30, ideal 365). **AI dilarang menulis atau mengarang teks ayat maupun terjemahan dari ingatan**; hanya memakai data yang diberikan pemilik.
* **Sumber:** Halaman **Tentang** di Profil mencantumkan sumber teks dan terjemahan ayat.
* **Font:** `@fontsource/amiri-quran` (subset `arabic`, bobot 400); periksa ketersediaan paket sebelum memasang.

### 5.7 Baku, Pendamping Interaktif (Tahap 9–10)

**Konsep.** Baku adalah tapir kecil bulat pendamping interaktif (*virtual pet*), terinspirasi dari makhluk pemakan mimpi buruk, tetapi dibuat **lucu, *cozy*, dan ramah**. Poin dari aktivitas menjadi persediaan *cookies*; pengguna menekan **Beri Makan** agar Baku makan dan tumbuh. Kata "yokai" tidak dipakai di teks aplikasi.

**Prinsip yang tidak boleh dilanggar**
1. **Tanpa hukuman:** Baku tidak mati, tidak lapar ekstrem, tidak sedih berat, dan tidak ada pesan yang menyalahkan pengguna. Paling jauh Baku mengantuk, lalu menyapa dengan kangen saat pengguna kembali.
2. **Tanpa peringkat dan tanpa berbagi.**
3. **Warna Baku tetap** (tidak ikut palet tema). Sebagai floating pet ia bergaya stiker (garis tepi putih dan bayangan lembut) agar terbaca di semua palet; di halaman Baku ia tampil tanpa garis tepi putih dan menyatu dengan *scene* padang rumput.
4. **Buku poin hanya bertambah** (*append-only*), tidak ada hapus keras di Sheets (ATURAN-AI #11).

**Penempatan dan akses**
* **Floating pet:** Baku melayang **diam di tempat** dengan gerak idle (bernapas, berkedip, goyang kecil), tidak berkeliling. Posisi tetap di atas dock, sisi kiri. Hanya tampil di **Beranda**. Tidak tampil di Editor/Mode Lihat, saat keyboard terbuka, di atas dialog atau *bottom sheet*, di layar PIN, dan saat mode **Pilih Beberapa**.
* **Ketuk Baku** membuka halaman Baku (`#baku`).
* **Dock bawah** mendapat ikon **Baku** di samping Beranda, Cari, dan Profil, sebagai jalur cadangan bila floating pet disembunyikan.
* **Sembunyikan/tampilkan floating pet:** tombol di halaman Baku, disimpan per perangkat (`baku_float_visible`, default tampil, tidak disinkronkan).
* **Sakelar fitur:** `BAKU_AKTIF` di `src/config/fitur.ts` dan sakelar "Tampilkan Baku" di Pengaturan (per perangkat).
* **Halaman Baku:** *scene* padang rumput (siang untuk mode terang, malam untuk mode gelap) dengan Baku besar berukuran tetap di tengah, tahap, bilah menuju tahap berikutnya, persediaan *cookies*, total yang sudah dimakan, tombol **Beri Makan**, riwayat poin 7 hari, tombol sembunyikan/tampilkan floating pet, dan (setelah Tahap 12) ringkasan hari membaca berturut-turut.

**Siklus dan tahap**
* **Telur:** menetas **24 jam sejak pengguna menekan Mulai** (murni waktu, tidak bergantung poin). Selama menunggu, telur bisa diketuk (bergoyang) dan menampilkan hitung mundur dan retak bertahap.
* **Empat tahap** berdasarkan **total poin yang sudah dimakan**: **Bayi** 0–99, **Anak** 100, **Remaja** 400, **Dewasa** 1.000 (disetel di satu tempat, lihat `bakuKonfig.ts`).

**Poin dan makanan**
* Poin masuk **persediaan** (*cookies*), tidak hangus saat ganti hari. Persediaan = total poin diterima − total poin dimakan.
* **Hanya poin yang sudah dimakan yang menambah pertumbuhan.** Satu ketukan **Beri Makan** menyuapi **semua** persediaan.

| Sumber poin | Poin | Aturan |
|---|---|---|
| Catatan baru | minimal 25 kata: **+3**; tiap **100 kata berikutnya** (dihitung dari batas 25 kata): **+1**; maksimal **+5** | Dihitung dari `teksPolos`. Satu catatan memberi poin **satu kali** (diikat ke `id`). Mengedit boleh menaikkan poin sampai +5, tidak pernah menurunkan atau menggandakan. Menghapus lalu membuat ulang tidak menambah poin. Poin tidak ditarik saat catatan dihapus. **Batas 15 poin per hari** dari catatan |
| Halaman Al-Qur'an terverifikasi | **+5** per halaman | Maksimal **10 halaman per hari**. Halaman sama hanya sekali per hari (lihat 5.8) |
| Streak membaca | bonus **+1 per hari berturut-turut, maksimal +10**, sekali per hari pada halaman pertama yang lolos | Terbesar: halaman pertama hari itu bisa mencapai **+15**. Aturan streak tanpa rasa bersalah ada di 5.8 |

**Syarat online dan sinkron (pengaman)**
* Tombol **Beri Makan** dan **Mulai** (telur) hanya aktif bila **online**, **sudah login Google**, dan status sinkronisasi **Tersinkron** (antrean `outbox` kosong, sinkron terakhir berhasil).
* Saat tidak terpenuhi: Baku tetap tampil dan bisa diketuk, tombol nonaktif dengan teks "Baku butuh internet untuk makan, supaya cookies-nya tidak dobel di perangkat lain."
* Mengumpulkan poin (menulis catatan, membaca) **tetap berjalan saat offline**; poin masuk persediaan lokal.
* **Alur Beri Makan:**
  1. Pastikan syarat di atas terpenuhi.
  2. Jalankan `syncNow()` (sudah diserialisasi) untuk menarik data terbaru.
  3. Hitung persediaan dari buku poin terbaru. Jika 0, berhenti dengan pesan ramah.
  4. Tulis satu baris `makan` (poin = seluruh persediaan) dan entri `outbox` dalam satu transaksi Dexie.
  5. Jalankan `syncNow()` lagi. Jika gagal dan baris `makan` belum pernah terkirim, **batalkan** baris lokal itu (hanya baris yang belum pernah menyentuh Sheets) dan tampilkan pesan ramah. Jika tidak dapat dipastikan, biarkan tertunda.
* **Pengaman cadangan:** pertumbuhan dihitung dari `min(totalMakan, totalDapat)` dan persediaan `max(0, totalDapat − totalMakan)`, sehingga dua perangkat tidak pernah membuat Baku tumbuh melebihi poin yang diterima.
* (Opsional, diputuskan saat implementasi) waktu mulai telur diambil dari header `Date` respons Google bila tersedia, agar tidak dapat dipercepat dengan mengubah jam perangkat.

**Keadaan gerak (dasar)**
| Keadaan | Kapan |
|---|---|
| `idle` | Bernapas, berkedip acak, goyang kecil |
| `tap` | Reaksi singkat saat diketuk |
| `makan` | Saat Beri Makan: Baku menyantap *cookies* |
| `mengantuk` | Pertama kali tampil setelah **lebih dari 24 jam** aplikasi tidak dibuka (berdasarkan `baku_terakhir_dibuka`, lokal per perangkat) |
| `kangen` | Sapaan hangat tepat setelah `mengantuk` saat pengguna kembali, lalu kembali ke `idle` |

Tidak ada keadaan lapar, sedih, atau mati. Animasi mati bila `prefers-reduced-motion`.

**Data dan sinkronisasi**
* **Dexie versi 4:** tabel baru `poin: 'id, tanggal, jenis, sumber'`. Tabel lain tidak berubah. `OutboxRecord.entitas` ditambah `'poin'`.

```ts
export interface PoinRecord {
  id: string;            // deterministik
  tanggal: string;       // YYYY-MM-DD lokal saat poin pertama kali dicatat
  jenis: 'dapat' | 'makan';
  sumber: 'catatan' | 'quran' | 'quran-streak' | 'makan';
  refId: string;         // id catatan, "halaman:<n>", atau ''
  poin: number;          // >= 0
  createdAt: string;
  updatedAt: string;
}
```

* **Id deterministik** (menjamin tidak ada poin ganda lintas perangkat):
  * `dapat:catatan:<catatanId>`
  * `dapat:quran:<YYYY-MM-DD>:<halaman>`
  * `dapat:quran-streak:<YYYY-MM-DD>`
  * `makan:<uuid>`
* **Penggabungan baris dengan id sama:** `dapat` mengambil nilai `poin` **terbesar**; `makan` mengambil `updatedAt` terbaru.
* **Sheets:** tab baru `poin` (`A:H`): `id | tanggal | jenis | sumber | ref_id | poin | created_at | updated_at`. Dibuat atau di-upgrade otomatis seperti tab lain; `valueInputOption=RAW`; tidak ada penghapusan baris.
* **Pengaturan yang disinkronkan** (ikuti pola penanganan kunci `settings` seperti `pin_hash`; periksa dulu cara kunci mana yang diunggah): `baku_mulai_pada` (jika dua perangkat berbeda, **yang paling awal menang**).
* **Pengaturan lokal (tidak disinkronkan):** `baku_float_visible`, `baku_terakhir_dibuka`, `baku_penetasan_dilihat`, `baku_tahap_dilihat`, `beranda_kartu_mode`.
* **Pemberian poin catatan:** dilakukan setelah tombol **Simpan** (bukan autosave) pada catatan berstatus `aktif`, dalam satu transaksi Dexie bersama `outbox`. **Impor cadangan tidak memberi poin baru.**
* **Konfigurasi:** semua angka ada di `src/config/bakuKonfig.ts`:

```ts
export const BAKU_KONFIG = {
  jamMenetas: 24,
  minKataCatatan: 25,
  poinCatatanDasar: 3,
  kataPerBonus: 100,
  poinCatatanMaks: 5,
  batasHarianCatatan: 15,
  poinHalamanQuran: 5,
  batasHalamanQuranPerHari: 10,
  bonusStreakMaks: 10,
  ambangTahap: { anak: 100, remaja: 400, dewasa: 1000 },
  jamMengantuk: 24,
} as const;
```

* **Logika murni** (`src/utils/bakuLogika.ts`, diuji Vitest): `hitungPoinCatatan(kata)`, `terapkanBatasHarian(...)`, `totalDapat`, `totalMakan`, `persediaan`, `tahapDari(totalMakan)`, `sudahMenetas(mulaiPada, sekarang)`, `keadaanSapaan(terakhirDibuka, sekarang)`, `bisaBeriMakan({ online, google, tersinkron, persediaan })`, `hitungStreak(...)`.
  * `hitungPoinCatatan`: kata < 25 → 0; selain itu `min(3 + floor((kata − 25) / 100), 5)`.
* **Cadangan:** `formatVersion` naik ke `2` dengan `poin` opsional; `formatVersion: 1` tetap bisa diimpor.

**Berkas (usulan):** `src/config/bakuKonfig.ts`, `src/db/poinRepo.ts`, `src/utils/bakuLogika.ts`, `src/components/BakuSprite.tsx`, `src/components/BakuFloating.tsx`, `src/components/BakuCard.tsx` (jika dipakai di Beranda), `src/pages/BakuPage.tsx`, serta penyesuaian `database.ts`, `driveSheetsService.ts`, `syncEngine.ts`, `backupUtils.ts`, `useAppStore.ts`, dan dock di `AppShell`.

### 5.8 Pembaca Al-Qur'an dan Verifikasi Bacaan (Tahap 11–12)

**Pembaca (Tahap 11, belum memberi poin)**
* Teks dibundel (offline), dibagi per halaman mushaf **(604 halaman)**, satu berkas JSON per juz (`src/data/quran/juz-XX.json`) yang dimuat malas (*lazy*) lalu di-cache service worker saat dibuka (bukan *precache* seluruhnya).
* Bentuk halaman: `HalamanQuran { halaman, juz, ayat: { surat, ayat, arab, terjemah }[], awalSurat?: number[] }`. Pemetaan halaman diambil dari sumber data, tidak ditebak. Skrip pembuat data (`scripts/buat-data-quran.mjs`) memvalidasi 604 halaman berurutan dan setiap ayat (total 6.236) muncul tepat sekali.
* Teks tampil mengalir, bukan tata letak 15 baris mushaf cetak (dinyatakan jujur di halaman Tentang). **AI dilarang menulis teks Al-Qur'an dari ingatan**; data hanya dari berkas sumber yang disediakan pemilik.
* Navigasi: sebelumnya/berikutnya, lompat ke halaman, juz, atau surat. Tombol tampil/sembunyi terjemahan, ukuran teks Arab. **Penanda terakhir baca** (`quran_terakhir`, disinkronkan lewat pola `settings`, nilai terbaru menang).
* Sakelar **Modul Al-Qur'an** di Pengaturan (per perangkat, default aktif) lewat `QURAN_AKTIF`.
* Rute `#quran` dan `#quran/<halaman>`, mengikuti `historyNavigation.ts`.

**Verifikasi bacaan (Tahap 12)**
* Alur: buka halaman → **Mulai membaca** (mikrofon aktif) → membaca → **Selesai halaman**. Verifikasi hanya memeriksa bahwa ada **suara melantun dalam waktu wajar**, **bukan** menilai benar-salah bacaan atau tajwid.
* **Tanpa penyimpanan audio:** hanya `getUserMedia` + `AudioContext`/`AnalyserNode`; **tidak memakai `MediaRecorder`** dan tidak membuat `Blob` audio. Tidak ada yang tersimpan di IndexedDB, Drive, atau cadangan.
* Layar dijaga menyala (`navigator.wakeLock`); bila tab pindah ke latar, sesi dijeda dan ada pesan saat kembali. Tidak aktif bersamaan dengan dikte dan perekam lampiran. Indikator mikrofon selalu terlihat saat aktif.
* **Logika murni** (`src/utils/voiceVerify.ts`): `nilaiSesi(frames, konfig)` dengan `FrameSuara { tMs, rms, rasioPitaBicara }`. Aturan:
  1. Lantai bising = median `rms` dari 10 frame pertama (±1 detik).
  2. Frame **bersuara** bila `rms >= max(lantai × pengaliBising, ambangMin)` **dan** `rasioPitaBicara >= minRasioPita` (energi 85–3000 Hz).
  3. Perpanjang tiap frame bersuara dengan `hangoverMs` agar jeda napas tidak dihitung hening.
  4. Lolos bila `durasiMs >= minDurasiMs`, `suaraMs / durasiMs >= minRasioSuara`, dan `heningTerpanjangMs <= maxHeningMs`. Waktu jeda (pause) tidak dihitung.

```ts
export const VERIF_KONFIG = {
  minDurasiMs: 120_000, minRasioSuara: 0.6, maxHeningMs: 20_000,
  pengaliBising: 3, ambangMin: 0.02, minRasioPita: 0.6, hangoverMs: 300,
} as const;
```

* Jika lolos: tulis `dapat:quran:<tanggal>:<halaman>` (+5, dipotong batas 10 halaman per hari) dan, bila itu halaman pertama hari itu, baris bonus `dapat:quran-streak:<tanggal>`. Jika belum lolos: tampilkan suara terdeteksi dibanding yang dibutuhkan dan beri pilihan lanjut membaca.

**Streak membaca tanpa rasa bersalah**
* Hari dihitung berdasarkan tanggal lokal dari baris `dapat:quran:*` di buku poin (jadi konsisten lintas perangkat).
* `bonus = min(streakHari, bonusStreakMaks)`. Hari ini dihitung 1, lalu mundur hari demi hari.
* **Satu hari libur gratis per 7 hari:** satu hari tanpa bacaan tidak memutus rantai (tidak menambah hitungan). Hari kosong kedua dalam 7 hari terakhir memutus rantai.
* Bila terputus, hitungan **mulai lagi dari 1 tanpa pesan "streak hilang"** dan tanpa notifikasi. Tampilan hanya positif ("Hari membaca berturut-turut: N"); tidak pernah menampilkan rantai yang putus.

**Keterbatasan yang disampaikan jujur kepada pengguna:** verifikasi tidak menilai ketepatan bacaan; analisis butuh layar menyala (Chrome Android dapat menghentikan mikrofon di latar); teks tampil sebagai teks, bukan gambar mushaf.

**Pengujian wajib (Vitest)**
| Area | Yang diuji |
|---|---|
| `ayatHariIni` | Deterministik, ganti hari, 31 Desember, tahun kabisat |
| `hitungPoinCatatan` | 24 kata = 0; 25 kata = 3; 125 kata = 4; 225 kata = 5; 10.000 kata = 5 |
| `terapkanBatasHarian` | Memotong tepat di batas; tidak pernah negatif |
| Penggabungan `poin` | Id sama diambil terbesar; dua perangkat tidak menggandakan |
| `tahapDari`, `sudahMenetas` | Batas 99/100, 399/400, 999/1000, tepat 24 jam |
| `bisaBeriMakan` | Offline, belum login, belum tersinkron, persediaan 0 → tidak; semua terpenuhi → ya |
| Pengaman `min()` | `totalMakan` melebihi `totalDapat` tidak membuat tahap melampaui poin diterima |
| `keadaanSapaan` | Kurang dari 24 jam = idle; lebih dari 24 jam = mengantuk lalu kangen |
| `hitungStreak` | Berturut-turut; satu hari libur diampuni; dua hari kosong dalam 7 hari memutus; maksimal +10 |
| `nilaiSesi` | Frame sintetis: sunyi (gagal), bising konstan (gagal), bicara dengan jeda napas (lolos), terlalu singkat (gagal), hening 25 detik (gagal) |
| Cadangan | v1 masih bisa diimpor; v2 menggabungkan `poin`; impor tidak memberi poin baru |
| Kontras | Uji kontras palet yang ada tetap lulus |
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
* **Tahap 8 — Kartu Ayat Harian:** Pilihan kartu Beranda Motivasi atau Ayat harian (per perangkat), kartu ayat statis dengan tombol Salin, dan pemilihan ayat deterministik berdasarkan tanggal. Lihat 5.6.
* **Tahap 9 — Baku: Buku Poin dan Telur:** Dexie versi 4 (tabel `poin`), sheet `poin`, sinkronisasi, aturan poin catatan, batas harian, telur 24 jam lewat tombol Mulai, syarat online dan tersinkron, serta tes logika. UI sementara tanpa gambar. Lihat 5.7.
* **Tahap 10 — Baku: Tumbuh dan Interaksi:** Sprite SVG bergaya stiker (telur, 4 tahap, ekspresi), floating pet di Beranda, halaman Baku, ikon Baku di dock, Beri Makan, serta keadaan mengantuk dan kangen. Lihat 5.7 dan `DESAIN.md` bagian 12.
* **Tahap 11 — Pembaca Al-Qur'an:** Data 604 halaman dari sumber yang disediakan pemilik, pembaca offline, navigasi, penanda terakhir baca. Belum memberi poin. Lihat 5.8.
* **Tahap 12 — Verifikasi Bacaan dan Streak:** Analisis suara di perangkat tanpa menyimpan audio, +5 poin per halaman terverifikasi, dan bonus streak tanpa rasa bersalah. Lihat 5.8.
* **Tahap 13 (opsional) — Penyempurnaan Baku:** Aksesori, variasi, dan pengingat lokal. PRD tambahan dibuat lebih dulu.

---

## 10. Kriteria Selesai (*Definition of Done*)
Aplikasi dinyatakan selesai apabila:
1. Seluruh fitur Tahap 1 sampai Tahap 6 berjalan di alamat produksi Vercel pada HP dan tablet Android (Google Chrome), baik saat online maupun dalam mode pesawat.
2. Login Google (`justnuqthoh@gmail.com`), PIN 6 angka, sinkronisasi Google Sheets & Drive, serta jadwal Google Calendar berfungsi tanpa kehilangan data atau menyimpan rahasia di kode/repo.
3. Kategori (`Lihat`, `Dengar`, `Tulis`, `Makan`), pencarian offline, lampiran foto/audio, dikte bahasa Indonesia, serta ekspor/impor cadangan telah teruji.
4. Tampilan konsisten dengan `DESAIN.md` (tema gelap pastel default, terang, dan ikut sistem), pengujian Vitest lulus, dan dokumentasi (`PANDUAN.md`, `README.md`, `CATATAN-PROYEK.md`) mutakhir.
5. Tahap 8 sampai 12 berjalan di alamat Vercel pada HP dan tablet Android: progres Baku identik di dua perangkat setelah sinkron tanpa poin ganda, Beri Makan hanya aktif saat online dan tersinkron, tidak ada audio tersimpan di IndexedDB, Drive, atau cadangan, dan uji Vitest untuk aturan poin, tahap, streak, pemilihan ayat, dan verifikasi suara lulus.
