# PANDUAN-UJI — Daftar Uji di HP dan Tablet Android

Gunakan daftar ini untuk menguji aplikasi **langsung di alamat Vercel** (HTTPS), bukan di pratinjau sementara. Centang satu per satu setiap butir. Jika ada bagian yang belum sesuai atau gagal, jangan lanjut ke tahap berikutnya sebelum diperbaiki.

## Cara menguji hal-hal dasar

- **Mode pesawat (uji offline):** Geser panel notifikasi dari atas di HP/tablet Android, aktifkan **Mode pesawat** (dan pastikan Wi-Fi mati jika menyala otomatis). Buka aplikasi dari ikon di layar utama.
- **Memasang ke layar utama (Install PWA):** Di Google Chrome Android, ketuk menu titik tiga (`⋮`) → **Instal aplikasi** atau **Tambahkan ke layar utama**.
- **Uji dua perangkat:** Buka alamat Vercel yang sama di HP dan tablet Android menggunakan akun Google yang sama (`justnuqthoh@gmail.com`).
- **Melaporkan masalah:** Ambil *screenshot* dan catat: (1) langkah yang dilakukan, (2) hasil yang diharapkan, dan (3) hasil aktual atau pesan error yang muncul.

## Tahap 1 — Fondasi, PIN 6 angka, dan tema M3 pastel gelap

- [ ] Alamat Vercel terbuka di Chrome HP Android.
- [ ] Diminta membuat **PIN 6 angka** dua kali, lalu berhasil masuk.
- [ ] Tutup aplikasi lalu buka kembali: aplikasi terkunci dan meminta PIN 6 angka.
- [ ] Biarkan aplikasi di latar belakang lebih dari 5 menit lalu buka kembali: aplikasi terkunci otomatis dan meminta PIN 6 angka.
- [ ] Salah memasukkan PIN 5 kali: muncul jeda (*cooldown*) sebelum percobaan berikutnya diperbolehkan.
- [ ] Aplikasi dapat dipasang ke layar utama (PWA) dan dibuka sebagai aplikasi mandiri.
- [ ] Mode pesawat aktif: aplikasi tetap dapat dibuka dan berjalan.
- [ ] Tampilan bertema gelap pastel Material Design 3 tampil rapi, kartu motivasi muncul, chip kategori (`Semua`, `Lihat`, `Dengar`, `Tulis`, `Makan`) dan navigation bar tampil sesuai desain.

## Tahap 2 — Catatan lokal, editor, kategori, dan pencarian

- [ ] Membuat catatan baru (judul, tanggal, isi) dan dapat membuat lebih dari satu catatan di hari yang sama.
- [ ] Format teks tebal, miring, indent, dan rata kiri/tengah/kanan berjalan.
- [ ] Mengganti font catatan (`Script`, `Sans`, `Serif`) mengubah tampilan teks dengan benar.
- [ ] Memberi kategori (`Lihat`, `Dengar`, `Tulis`, `Makan`) menampilkan chip kategori yang sesuai pada kartu catatan.
- [ ] Filter kategori di Beranda menyaring daftar catatan sesuai kategori yang dipilih.
- [ ] Catatan yang sudah ada dibuka dalam mode lihat terlebih dahulu, lalu tombol Edit masuk ke mode edit.
- [ ] Tutup lalu buka kembali aplikasi: catatan dan perubahan tersimpan utuh.
- [ ] Tampilan kalender bulanan menandai hari yang memiliki catatan; mengetuk tanggal menampilkan catatan pada hari tersebut.
- [ ] Pencarian menemukan kata dari judul maupun isi catatan (uji juga saat mode pesawat aktif).
- [ ] Menghapus catatan memindahkannya ke Sampah dan dapat dipulihkan kembali.
- [ ] Di halaman Sampah, tombol **Pulihkan** mengembalikan catatan ke Beranda dengan isi utuh (status kembali `aktif`).
- [ ] Di halaman Sampah, tombol **Hapus Permanen** memunculkan dialog konfirmasi; setelah dikonfirmasi catatan hilang dari Sampah dan tidak dapat dipulihkan.
- [ ] Setelah **Hapus Permanen**, baris catatan di Google Sheets tetap ada dengan kolom `status` bernilai `dibuang` dan isi HTML kosong (tidak ada baris yang dihapus permanen).
- [ ] Lampiran (foto/audio) pada catatan yang dibuang permanen dipindahkan ke Sampah Google Drive dan ditandai `dihapus` di sheet `media`.
- [ ] Setelah **Hapus Permanen** saat mode pesawat aktif: status sinkronisasi menjadi *Menunggu*, dan setelah kembali online perubahan tercatat di Google Sheets/Drive.
- [ ] Catatan yang dibuang permanen di HP **tidak** muncul kembali di tablet setelah sinkronisasi.
- [ ] Seluruh skenario di atas berjalan lancar saat mode pesawat aktif.

## Tahap 3 — Login Google dan sinkronisasi Sheets / PIN

- [ ] Login dengan Google (`justnuqthoh@gmail.com`) berhasil (peringatan aplikasi belum diverifikasi pada mode Testing dapat dilewati lewat *Lanjutan / Advanced* → *Lanjutkan ke Mindnotes*).
- [ ] Di Google Drive muncul folder khusus aplikasi beserta spreadsheet catatan (`Mindnotes` / `Mindnotes_DB`, atau `Diary Pribadi` / `Diary_Pribadi_DB` untuk akun lama) dengan *sheet* yang sesuai.
- [ ] Catatan yang dibuat di HP tersinkron dan muncul di *sheet* catatan pada Google Sheets.
- [ ] Membuka aplikasi di tablet, login Google lalu memasukkan PIN 6 angka yang sama: catatan dari HP muncul dan PIN selaras.
- [ ] Aktifkan mode pesawat → tulis/ubah catatan → matikan mode pesawat: status berubah menjadi *Tersinkron* dan perubahan masuk ke Google Sheets.
- [ ] Mengubah catatan yang sama di dua perangkat: tidak ada data yang hilang diam-diam (konflik ditangani sesuai aturan).
- [ ] Aplikasi dibiarkan terbuka cukup lama hingga token sesi habis lalu dipakai menulis catatan: tetap tersinkron atau memicu login ulang dengan aman tanpa kehilangan catatan di antrean.

## Tahap 4 — Lampiran gambar dan audio

- [ ] Menambahkan foto dari kamera dan dari galeri menampilkan gambar pada blok lampiran di bawah teks catatan.
- [ ] Merekam audio (`MediaRecorder`), memutar ulang, dan melampirkannya ke catatan berjalan mulus.
- [ ] Menambahkan berkas audio dari perangkat berjalan sesuai batas ukuran yang ditentukan.
- [ ] Berkas lampiran tersimpan ke folder Google Drive yang sesuai (foto/audio) dan tercatat di data catatan/media.
- [ ] Di perangkat kedua (tablet), foto dan audio dari catatan yang sama dapat dimuat dan diputar/dilihat.
- [ ] Menambahkan foto saat mode pesawat: tampil secara lokal dan otomatis terunggah ke Drive setelah kembali online.

## Tahap 5 — Dikte suara bahasa Indonesia

- [ ] Menekan tombol mikrofon meminta izin mikrofon; setelah diizinkan, ucapan bahasa Indonesia berubah menjadi teks pada catatan.
- [ ] Ucapan perintah seperti "titik", "koma", "tanda tanya", "tanda seru", dan "baris baru" terkonversi sesuai aturan.
- [ ] Hasil teks dikte dapat diedit dan diformat lanjutan.
- [ ] Saat jeda hening beberapa detik, dikte menyambung kembali hingga tombol berhenti ditekan.
- [ ] Dikte tidak membuat berkas rekaman audio baru di Google Drive.
- [ ] Saat mode pesawat aktif, tombol dikte nonaktif dengan keterangan yang jelas; jika izin mikrofon ditolak, tampil panduan pengaktifan izin.
- [ ] Perekaman audio lampiran dan dikte suara tidak berjalan bentrok secara bersamaan.

## Tahap 6 — Header, kalender, Profil, dan cadangan

- [ ] Acara kalender utama hari ini dan besok tampil di header/beranda.
- [ ] Saat mode pesawat aktif, data jadwal terakhir yang tersimpan di cache tetap tampil.
- [ ] Foto profil dan nama pengguna dapat diperbarui dan tersinkron ke perangkat lain.
- [ ] Ganti PIN 6 angka: PIN lama tidak lagi berlaku dan PIN baru berlaku/tersinkron.
- [ ] Alur "Lupa PIN" meminta verifikasi Login Google sebelum membuat PIN baru.
- [ ] Opsi "Buat ulang folder" memperbaiki/memastikan struktur folder Drive tanpa menghapus catatan yang sudah ada.
- [ ] Fitur Ekspor menghasilkan berkas cadangan (ZIP berisi JSON & berkas `.md` catatan / lampiran) yang dapat dibuka.
- [ ] Fitur Impor menambahkan catatan baru yang belum ada tanpa menimpa catatan yang sudah ada.
- [ ] Pilihan tema Gelap, Terang, dan Ikut sistem bekerja sebagaimana mestinya.

## Tahap 7 — Uji menyeluruh dan pengamanan

- [ ] Seluruh kriteria selesai di `PRD.md` telah terverifikasi.
- [ ] Aplikasi nyaman dipakai beraktivitas di HP dan tablet Android tanpa kendala berarti.
- [ ] Repositori GitHub berstatus *private* dan tidak ada kredensial/rahasia yang terekspos di kode maupun riwayat commit.
- [ ] Dokumentasi panduan pengguna (`PANDUAN.md`) dan `README.md` tersedia dan mudah dipahami.
