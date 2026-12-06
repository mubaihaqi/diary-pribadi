# CATATAN-PROYEK — Mindnotes

AI wajib membaca file ini di awal setiap sesi dan memperbaruinya di akhir setiap tahap.

## Keputusan yang sudah tetap

- **Jenis aplikasi:** *Offline-first Progressive Web App* (PWA), hanya frontend (*zero-backend*), target utama **Google Chrome di HP Android dan Tablet Android** (serta tetap dapat dibuka/diuji di browser desktop).
- **Lingkungan & alur kerja:** Dikembangkan di workspace lokal/editor (Zed) dengan repositori GitHub `diary-pribadi` dan deployment produksi di Vercel.
- **Tech stack utama:** TypeScript, React, Vite, Tailwind CSS, komponen UI bergaya Material Design 3 (Radix/shadcn atau komponen M3 kustom berbasis token), penyimpanan lokal IndexedDB (Dexie), editor teks kaya (Tiptap), manajemen state (Zustand), validasi skema (Zod), sanitasi HTML (DOMPurify), utilitas tanggal (`date-fns`), kompresi/arsip (`fflate`), plugin PWA (`vite-plugin-pwa`), dan pengujian unit (Vitest). Rincian lengkap di `PRD.md`.
- **Penyimpanan & layanan Google:**
  - Google Sheets: penyimpanan data terstruktur catatan, pengaturan/metadata, dan status/indeks media.
  - Google Drive: penyimpanan berkas lampiran (foto/gambar, rekaman audio/file audio, dan foto profil) dalam folder khusus aplikasi.
  - Google Calendar: baca saja (*read-only*) dari kalender utama untuk menampilkan agenda hari ini dan besok.
- **Akun Google utama:** `justnuqthoh@gmail.com` (didaftarkan sebagai *Test user* pada OAuth Consent Screen saat mode Testing, dan bisa ditambah hingga 100 email Gmail teman).
- **Kunci keamanan aplikasi:** **PIN 6 angka** (disimpan dalam bentuk *hash* kriptografis di *sheet* `settings` agar konsisten di HP dan tablet Android, serta di-cache secara aman untuk akses offline, dengan *auto-lock* setelah 5 menit di latar belakang dan pemulihan via Login Google).
- **Tampilan UI:** Material Design 3, nuansa pastel lembut, **tema gelap pastel sebagai default**, dengan dukungan tema terang pastel dan mode ikut sistem. Rincian lengkap di `DESAIN.md`.
- **Fitur inti & tambahan yang sudah masuk:** Multi-catatan per hari, kategori catatan (`Lihat`, `Dengar`, `Tulis`, `Makan`), pencarian offline (judul, isi teks polos, kategori, rentang tanggal), lampiran gambar & audio, dikte suara bahasa Indonesia, widget motivasi & jadwal kalender, serta ekspor dan impor cadangan (ZIP / JSON / Markdown).

## Status tahap

| Tahap | Isi | Status | Tanggal selesai |
|---|---|---|---|
| 0 | Persiapan (proyek, GitHub, Vercel, dokumen `.md`) | Selesai dan lolos uji | 2026-12-01 |
| 1 | Fondasi, PIN 6 angka, tema M3 pastel gelap, PWA, publikasi pertama | Selesai dan lolos uji | 2026-12-01 |
| 2 | Catatan lokal, editor, kategori (`Lihat`/`Dengar`/`Tulis`/`Makan`), pencarian offline, sampah | Selesai dan lolos uji | 2026-12-01 |
| 3 | Login Google (OAuth) dan sinkronisasi Sheets/Drive/PIN | Selesai dan lolos uji | 2026-12-01 |
| 4 | Lampiran gambar dan audio (rekam, unggah Drive, pratinjau, sinkron) | Selesai dan lolos uji | 2026-12-01 |
| 5 | Dikte suara bahasa Indonesia (Web Speech API) | Selesai dan lolos uji | 2026-12-02 |
| 6 | Ekspor/Impor cadangan lokal `.json` dan penyempurnaan pengaturan Profil | Selesai dan lolos uji | 2026-12-02 |
| 7 | Uji menyeluruh, pengamanan, dokumentasi panduan, dan finalisasi | Belum | |

Status: `Belum` / `Sedang dikerjakan` / `Selesai dan lolos uji`.

## Tahap yang sedang dikerjakan

**Tahap 6 selesai** (Fitur **Ekspor Cadangan (.json)** & **Impor Cadangan** dengan validasi skema Zod ketat sebelum penulisan atomik ke Dexie + antrean `outbox` sinkronisasi Google Drive/Sheets, ditambah pemilih tema `Terang`/`Gelap`/`Sistem` dan dialog **Ganti PIN 6 angka** di `ProfilPage`). Siap diuji di HP Android lalu berlanjut ke **Tahap 7** (uji menyeluruh, audit pengamanan, dokumentasi `PANDUAN.md`/`README.md`, dan finalisasi).

## Pembaruan redesign UI

- `2026-12-02` | Penyegaran visual artistic sketchy UI | Seluruh shell, Beranda, kartu catatan, Kalender, Editor, Profil, Sampah, Pencarian, PIN, onboarding, navbar melayang, dan modal menggunakan palet solid Warm Cream/Coral/Sky Blue/Lime/Warm Yellow/Charcoal, border tinta 2px, shadow offset, dan radius organik. Seluruh fungsi penyimpanan, sinkronisasi, auth, editor, lampiran, backup, dan Sampah tidak diubah.

## Alamat penting

- Repositori GitHub: https://github.com/mubaihaqi/diary-pribadi
- Alamat Vercel (produksi): https://diary-pribadi-hjaeqss.vercel.app (dapat diubah menjadi `https://mindnotes-...vercel.app` lewat Vercel Settings → Domains)
- Google Cloud project: `diary-pribadi` (`VITE_GOOGLE_CLIENT_ID`: `287567383459-su4m4ioh88r6n8nhgpia0i261a6kuskc.apps.googleusercontent.com`)
- Spreadsheet "Mindnotes": `Mindnotes_DB` di folder Drive `Mindnotes` (akun lama tetap mengenali `Diary_Pribadi_DB` di folder `Diary Pribadi`)

## Keputusan dan perubahan selama pengerjaan

- `2026-12-01` | Tahap 0 selesai (GitHub, dokumen `.md`, dan Vercel) | Repositori `mubaihaqi/diary-pribadi` pada cabang `main`, 7 berkas dokumentasi lengkap, serta deployment produksi Vercel terhubung ke `https://diary-pribadi-hjaeqss.vercel.app`.
- `2026-12-01` | Fondasi Tahap 1 (React 18 + Tailwind v3 + Dexie + PBKDF2 PIN) | Menggunakan React 18.3.1 agar kompatibel mulus dengan Tiptap di Tahap 2; hash PIN memakai PBKDF2-SHA256 100.000 iterasi + salt acak; ikon `material-symbols/rounded.css` dan font `Roboto`/`Lora`/`Caveat` dibundel offline (`maximumFileSizeToCacheInBytes` 5 MiB di Workbox).
- `2026-12-01` | Catatan lokal Tahap 2 (Tiptap + DOMPurify + Zod + Outbox) | Indent memakai atribut aman `data-indent` (1..6) dan `DOMPurify` membatasi `style` hanya untuk `text-align`; setiap tulis/hapus mencatat entri `outbox` idempoten per catatan; Sampah hanya menggunakan *soft delete* dengan tombol Pulihkan.
- `2026-12-01` | Login Google & Sinkron Tahap 3 (GIS `drive.file`, Drive/Sheets, Resolusi Konflik) | Menggunakan alur token sisi klien GIS dengan scope `drive.file` dan token hanya di memori; penulisan Sheets memakai `valueInputOption=RAW`; konflik suntingan bersamaan memenangkan `updatedAt` terbaru dan mengamankan versi lain sebagai catatan `[Salinan konflik]`.
- `2026-12-01` | Perbaikan layout responsif & penyegaran UI HP/tablet | Mengunci `overflow-x: clip` pada `html/body/#root`, menjaga header & pil status 1 baris, mengganti chip filter menjadi `flex-wrap` bebas scrollbar, menyeimbangkan `Grid/Kalender`, serta merapikan banner sesi, kartu motivasi, dan grid catatan.
- `2026-12-01` | Penyegaran UI berkarakter per kategori & Lampiran Tahap 4 | Menambahkan token permukaan kartu bertint pastel per kategori (`--md-cat-*-card`, kontras teks tetap > 9:1), kompresi gambar maks 1600px JPEG 0.8, rekam audio `MediaRecorder` maks 5 menit, batas berkas audio 15 MB, unggah Drive multipart/*resumable* sebelum catatan dengan *soft delete* pada sheet `media` (`A:K`), serta unduh cache lintas perangkat.
- `2026-12-02` | Perombakan UI Tema Terang Modern Ceria (gaya MindfulMe) | Mengubah default tema menjadi `data-theme="light"` (krem hangat `#FAF8F5`, kartu putih `#FFFFFF` dengan *soft shadow*, aksen utama *deep teal* `#1D5C54`, gradien hero pastel hangat, chip kategori pastel kontras ≥ 5,2:1, sudut `rounded-3xl`, tata letak penuh `w-full`), sambil tetap mempertahankan blok `:root[data-theme='dark']` untuk dukungan tema Tahap 6 tanpa mengubah logika auth/Dexie/sync.
- `2026-12-02` | Pengelolaan catatan halaman Sampah (Pulihkan & Hapus Permanen) | Menambahkan status siklus hidup catatan `aktif` / `dihapus` / `dibuang` pada `CatatanRecord` (Dexie schema v3 + indeks `statusCatatan`) dan kolom `status` pada sheet `notes` (rentang `A:M`, header lama otomatis di-upgrade). `purgeCatatan()` mengosongkan judul/isi HTML/teks polos/`lampiranIds`, mengosongkan `deletedAt`, dan menandai status `dibuang` **tanpa menghapus baris di Google Sheets** (ATURAN-AI #11). `softDeleteMediaForCatatan()` menandai seluruh lampiran sebagai `dihapus` dan melepas blob lokal; berkas Drive dipindahkan ke Sampah Drive lewat `trashDriveFiles()` (`PATCH files/{id} {trashed:true}`) sehingga masih bisa dipulihkan, bukan hard delete. Resolusi konflik diperluas: status `dibuang` bersifat final di kedua sisi (tidak pernah menghasilkan salinan konflik). Dialog konfirmasi M3 memakai token tema (`error-container`, `error`) dengan target sentuh 48 px.
- `2026-12-02` | Tahap 5 selesai (Dikte suara bahasa Indonesia `id-ID` di Editor) | Menambahkan `dictationUtils.ts` + 8 unit test Vitest, hook `useIndonesianDictation` berbasis `SpeechRecognition`/`webkitSpeechRecognition` (`lang = 'id-ID'`, `continuous = true`, `interimResults = true`, auto-reconnect saat jeda hening hingga user berhenti), serta integrasi tombol mikrofon di toolbar Tiptap `EditorPage.tsx` (tema terang MindfulMe, indikator *pulse* & pratinjau transkrip sementara, konversi perintah `titik`/`koma`/`tanda tanya`/`tanda seru`/`baris baru`/`paragraf baru`, penyisipan aman di kursor tanpa menimpa teks, pemicu auto-save Dexie + outbox, nonaktif saat offline dengan pesan jelas, panduan izin mikrofon Chrome Android, serta saling mengunci dengan `AudioRecorderModal` di `AttachmentSection.tsx`). Tanpa file audio rekaman dan tanpa unggah ke Drive.
- `2026-12-02` | Tahap 6 selesai (Ekspor/Impor Cadangan `.json` & Penyempurnaan Profil) | Menambahkan `backupUtils.ts` + 5 unit test Vitest (pembentuk payload `formatVersion: 1` tanpa `pin_hash`/token, validator Zod ketat dengan sanitasi HTML `DOMPurify` sebelum menulis ke database, serta `planBackupMerge` aman yang melindungi catatan lokal lebih baru atau `dibuang`). Menambahkan `listAllCatatanForBackup()` & `mergeImportedCatatanWithOutbox()` di `catatanRepo.ts` agar catatan terimpor otomatis masuk transaksi atomik Dexie + `outbox`. Memperbarui `useAppStore.ts`, `App.tsx`, dan `ProfilPage.tsx` dengan kartu **Cadangan Data Lokal (.json)** (tombol **Ekspor Cadangan (.json)** & **Impor Cadangan** + feedback toast/banner jelas), pemilih **Tema tampilan** (`Terang`/`Gelap`/`Sistem`), dialog **Ganti PIN 6 angka**, dan pembaruan info versi `0.6.0`.

## Masalah terbuka

- Spreadsheet `notes` milik pengguna masih memakai 12 kolom (`A:L`). Kolom `status` (`M`) akan otomatis ditambahkan pada proses sinkronisasi berikutnya; sampai itu terjadi, catatan yang sudah dibuang permanen akan terbaca sebagai `aktif` dari sisi remote. Perlu deploy + satu kali sinkron manual setelah rilis.

## Cara melanjutkan sesi berikutnya

Setelah menguji **Ekspor/Impor Cadangan (.json)**, **Tema tampilan**, dan **Ganti PIN** di `https://diary-pribadi-hjaeqss.vercel.app` lewat Chrome HP/tablet Android, lanjutkan ke **Tahap 7 — Uji menyeluruh, pengamanan, dokumentasi (`PANDUAN.md` & `README.md`), dan finalisasi rilis**.

- `2026-12-02` | Redesign bersih + palet referensi 2, dock bulat, kategori dinonaktifkan sementara (`src/config/fitur.ts`), Kalender Mood, Statistik Mood, Catatan dari Acara, Rekap Mingguan Sheets (tombol di Profil). Semua fungsi penyimpanan/sinkron/PIN/editor/lampiran/backup/Sampah tetap.
- `2026-12-03` | Koleksi/Tag dinamis, Auto-Set Tag, Glassmorphism Kartu, Fix Virtual Keyboard Mobile, dan Rebranding ke Mindnotes | Menambah integrasi tag koleksi (1 catatan = maks. 1 tag) beserta auto-set tag dari filter aktif Beranda, memfokuskan efek glassmorphism pada `CatatanCard.tsx` di atas latar `#F7FBFA`, menambahkan hook `useVisualViewport` + `interactive-widget=resizes-content` untuk menangani keyboard virtual mobile, mengganti seluruh teks/metadata/aset ikon PWA (`auto_stories`) ke **Mindnotes**, serta menjaga kompatibilitas mundur folder Drive lama (`Diary Pribadi` / `Diary_Pribadi_DB`) dan cadangan `.json` lama.
- `2026-12-04` | Kunci PIN Opsional & Pemulihan Google, Multi-Kalender Read-Only, Simpan Manual Editor, Optimalisasi Sync, & Penyederhanaan Pengaturan | Menjadikan PIN 6 angka opsional dengan default nonaktif untuk pengguna baru, pengaturan durasi auto-lock (`segera`/`1m`/`5m`/`tidak-pernah`), serta pemulihan PIN asli via OAuth Google (`recoverPinWithGoogle`); menambahkan pembacaan semua kalender Google (`calendarList.list`) dalam tampilan baca saja (*read-only*) + sakelar tampil/sembunyikan kartu kalender (default tampil); mengganti autosave timer editor dengan tombol **Simpan** manual (`Ctrl/Cmd+S`) + konfirmasi perubahan belum disimpan serta memperbaiki *race condition* lampiran & muat catatan (`updateCatatanLampiranOnly`); menserialisasi `syncNow()` dan menjaga penulisan sinkron dengan transaksi Dexie agar edit lokal tidak tertimpa; serta merapikan halaman Pengaturan (`ProfilPage.tsx`).
- `2026-12-06` | Pembaruan UI/UX Beranda, List View, Multi-Select & Arsip, Skala UI, Editor, Checklist, & Audio Recorder | Menjadikan widget kata motivasi opsional, menyederhanakan chip filter tag (glassmorphism netral saat nonaktif & border warna tag saat aktif, sebaris dengan menu titik tiga), memindahkan toggle agenda bulan kalender ke ikon mata di pojok kanan atas, menambahkan Grid/Daftar/Kalender + **Pilih Beberapa** + Bottom Sheet aksi massal (**Hapus**, **Arsip**, **Pindah Tag**) beserta `ArsipPage.tsx`, memindahkan status sinkronisasi ke bingkai melingkar animatif foto profil, auto-hide navbar bawah saat scroll turun dengan FAB `+` proporsional, meniadakan pop-up toast/snackbar, menambahkan pengaturan **Skala UI & Ukuran Teks**, merestrukturisasi Pengaturan, memperbarui `EditorPage.tsx` (tampilan *loss layout* penuh tanpa kotak *card* putih dengan margin nyaman `px-6 tablet:px-10`, header & baris meta satu baris transparan tanpa kotak warna — tanggal dengan ikon kalender minimalis, ikon stiker mood tanpa teks, dan titik bulat warna tag berukuran sama `w-6 h-6` tanpa label teks — menu titik tiga `.glass` konsisten tanpa shadow tebal, panel Mood & Tag sebaris *scrollable* horizontal dengan gaya pil `[ikon/titik] + [teks]` dan border warna tanpa fill saat aktif, dock dengan tombol **Checklist** di sebelah Teks, fitur **Checklist Interaktif** via `TaskChecklistExtensions.tsx` dengan *drag handle* `=` tipis, *checkbox* coret + auto-sort turun ke bawah tanpa menggeser kursor, tombol hapus `×` minimalis di ujung kanan, dan tombol `+ Tambah item`, panel lampiran ringkas satu baris ikon, panel styling teks berbasis **Bottom Sheet** dengan perataan *cycle*, tombol daftar, ukuran teks *cycle* ringkas `S/M/L/XL`, palet warna sorot/teks terstruktur + `TextColorPickerDialog`, dan pilihan font bersih `Sans`/`Serif`/`Script`), serta menyempurnakan `AudioRecorderModal.tsx` (dirender via `createPortal` ke `document.body` agar pop-up benar-benar terpusat di viewport mobile dengan visualizer garis tengah koral dan pemutar pratinjau).
