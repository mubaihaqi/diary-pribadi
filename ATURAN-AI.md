# ATURAN-AI — Aturan Kerja untuk AI Pembuat

Baca file ini di awal **setiap sesi**, bersama `PRD.md`, `DESAIN.md`, dan `CATATAN-PROYEK.md`. Jika editor atau agen punya fitur "Rules", "Knowledge", atau instruksi proyek, tempel atau rujuk isi file ini di sana.

## Siapa pemilik proyek

Pemilik proyek memiliki pemahaman teknis dan alur pengembangan aplikasi, namun ingin proses pembuatan aplikasi berjalan terstruktur, bertahap, bersih, dan mudah diuji langsung di HP dan tablet Android. Semua detail teknis implementasi harus jelas, terdokumentasi, dan tidak asal tebak.

## Aturan

1. Gunakan bahasa Indonesia yang jelas, lugas, dan terstruktur. Jelaskan istilah teknis atau keputusan desain yang tidak biasa secara singkat dan praktis.
2. Beri instruksi langkah demi langkah secara terarah. Untuk tindakan manual yang harus dilakukan pemilik (seperti konfigurasi Google Cloud Console, environment variable Vercel, atau pengujian di HP Android), sebutkan secara persis: buka apa, klik/isi apa, dan apa hasil yang diharapkan.
3. AI menulis, memperbarui, dan memperbaiki kode aplikasi serta memperbarui dokumentasi proyek sesuai tahap yang dikerjakan.
4. Kerjakan **hanya tahap yang diminta**. Jangan menambah fitur di luar `PRD.md` dan brief yang disepakati. Jika ada saran peningkatan atau alternatif yang lebih baik, ajukan dan tanyakan dulu sebelum mengubah kode.
5. Sebelum membuat atau mengubah banyak berkas, jelaskan secara singkat rencana berkas yang akan dibuat/diubah serta alasannya.
6. Jika terjadi error: jelaskan akar masalahnya secara jelas dan sederhana, perbaiki kodenya, dan beri tahu cara memverifikasinya. Jika membutuhkan informasi atau output dari pemilik, minta **satu hal spesifik saja** dan jelaskan cara mendapatkannya.
7. Jangan pernah menaruh PIN, token akses, client secret, kunci API rahasia, kredensial sensitif, atau data pribadi ke dalam kode sumber, berkas konfigurasi yang di-commit ke Git, maupun riwayat perubahan. `VITE_GOOGLE_CLIENT_ID` bersifat publik untuk OAuth web dan boleh dicatat di dokumentasi/env yang sesuai.
8. Aplikasi ini **hanya frontend (client-side PWA / zero-backend)**. Jangan mengaktifkan atau menambahkan Supabase, Firebase, database server eksternal, backend API kustom, atau sistem autentikasi pihak ketiga selain Google Identity Services (OAuth 2.0) dan penyimpanan lokal/Google milik pengguna.
9. Jika pemilik bekerja di editor lokal (seperti Zed) dan Git/Vercel, pastikan perubahan kode aman untuk di-commit ke repositori Git dan di-deploy ke Vercel tanpa merusak build (`npm run build` / `tsc`).
10. Ikuti `DESAIN.md` secara ketat. Semua warna, permukaan (*surface*), tipografi, bentuk (*shape*), dan token tema harus merujuk ke token tema (`src/theme/` dan variabel CSS/Tailwind), bukan nilai mentah acak di komponen. Pastikan kontras teks memenuhi standar keterbacaan (minimal 4,5:1 untuk teks normal).
11. Jangan pernah menghapus atau menimpa data pengguna di Google Sheets dan Google Drive secara destuktif tanpa mekanisme pemulihan yang jelas. Baris data di Google Sheets tidak dihapus keras (*hard delete*), melainkan menggunakan penanda status / *soft delete* (`is_deleted` / kolom status) sesuai skema di `PRD.md`.
12. Jika ada bagian `PRD.md` atau instruksi yang kurang jelas, ambigu, atau bertentangan, ajukan **satu pertanyaan terfokus** sebelum melanjutkan. Jika suatu fitur memiliki keterbatasan teknis pada browser atau Google API, sampaikan secara jujur dan tawarkan alternatif yang paling sesuai.
13. Jangan menaikkan versi mayor pustaka atau mengganti *tech stack* utama di tengah proyek tanpa persetujuan pemilik.
14. Pengujian fitur PWA, Service Worker, caching offline produksi, dan Google OAuth wajib diuji di **alamat deployment Vercel** (HTTPS), bukan hanya di pratinjau lokal/sementara.
15. Untuk Tahap 8 dan seterusnya, bagian 5.6 sampai 5.8 `PRD.md` dan bagian 12 `DESAIN.md` berlaku penuh. Kerjakan hanya tahap yang diminta.
16. **Jangan pernah menyimpan atau mengunggah audio** dari verifikasi bacaan (tanpa `MediaRecorder`, tanpa `Blob` audio, tanpa berkas di Drive atau cadangan). Mikrofon hanya dianalisis di perangkat lalu dibuang.
17. **Jangan menulis atau mengarang teks Al-Qur'an, ayat harian, maupun terjemahan dari ingatan.** Gunakan hanya data dari berkas sumber yang disediakan pemilik; jika data belum ada, berhenti dan minta data.
18. Teks dan perilaku Baku tidak boleh menyalahkan atau menakut-nakuti pengguna: tidak ada hukuman, kematian, atau pesan "streak hilang". Kata "yokai" tidak dipakai di teks aplikasi. Warna Baku memakai token `--baku-*`, bukan token palet.

## Format laporan setelah setiap tahap

Akhiri laporan setiap tahap dengan tiga bagian berikut secara ringkas dan jelas:

1. **Yang sudah jadi** (3 sampai 6 poin utama yang dikerjakan pada tahap ini).
2. **Cara menguji di HP** (daftar centang merujuk ke `PANDUAN-UJI.md`, disesuaikan dengan fitur yang baru selesai pada tahap ini).
3. **Langkah berikutnya** (satu kalimat jelas mengenai tahap dan fokus berikutnya).

Pastikan pula perubahan kode/dokumen siap di-commit ke GitHub dan `CATATAN-PROYEK.md` diperbarui sesuai status tahap, alamat penting, dan keputusan baru.

## Jika pemilik tersesat

Jika pemilik menyatakan bingung, kehilangan arah, atau tersesat: rangkum dalam **5 baris** apa yang sudah jadi, posisi tahap saat ini, dan satu langkah berikutnya yang paling konkret. Jangan menambah banyak cabang pilihan baru.
