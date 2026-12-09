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

## Tahap 8 — Kartu Ayat Harian

- [ ] Pengaturan menampilkan pilihan **Kartu Beranda: Motivasi | Ayat harian**.
- [ ] Mode Motivasi: kartu lama dengan teks berjalan masih berfungsi seperti sebelumnya.
- [ ] Mode Ayat: kartu **tidak bergerak**, Arab rata kanan dan terbaca jelas, terjemahan di bawahnya, rujukan `Surat: nomor` terlihat.
- [ ] Tombol **Salin** menyalin Arab, arti, dan rujukan (tempel ke catatan untuk memeriksa).
- [ ] Mode pesawat: kartu ayat tetap tampil.
- [ ] Ayat di HP dan tablet **sama** pada tanggal yang sama; berganti saat tanggal berganti.
- [ ] Arab terbaca di minimal 3 palet (terang dan gelap) dan di skala UI Kecil dan Besar.
- [ ] Halaman Tentang memuat sumber teks dan terjemahan.

## Tahap 9 — Baku: buku poin dan telur (UI sementara)

- [ ] Tombol **Mulai** menampilkan hitung mundur 24 jam; menutup dan membuka aplikasi tidak mengulang.
- [ ] Saat offline atau status belum *Tersinkron*: tombol **Mulai** dan **Beri Makan** nonaktif dengan teks yang jelas.
- [ ] Catatan 24 kata lalu Simpan: persediaan **tidak** bertambah. Catatan 25 kata: bertambah **3**.
- [ ] Edit catatan yang sama lalu Simpan tanpa menambah kata: persediaan **tetap**.
- [ ] Tambah teks sampai sekitar 125 kata lalu Simpan: poin catatan itu naik menjadi 4, total bertambah **1**, bukan 4.
- [ ] Hapus catatan lalu tulis ulang isi yang sama sebagai catatan baru: tidak menggandakan poin catatan lama.
- [ ] Setelah 15 poin dari catatan di satu hari, catatan tambahan tidak menambah persediaan.
- [ ] Menulis catatan saat mode pesawat tetap menambah persediaan lokal; setelah online dan sinkron tidak ada poin ganda.
- [ ] **Beri Makan** (online, tersinkron) menyuapi seluruh persediaan: persediaan menjadi 0 dan total dimakan bertambah sejumlah itu.
- [ ] **Dua perangkat:** setelah sinkron, persediaan, total dimakan, dan waktu mulai telur **sama** di HP dan tablet. Mulai telur di tablet saat HP belum Mulai: waktu menetas yang dipakai yang paling awal.
- [ ] Impor cadangan `.json` lama berhasil dan **tidak** menambah poin. Ekspor lalu impor cadangan baru tidak menggandakan baris poin.
- [ ] Spreadsheet `Mindnotes_DB` memiliki tab `poin` dengan header yang benar.

## Tahap 10 — Baku: tumbuh dan interaksi

- [ ] Telur: goyang saat diketuk, retak bertambah seiring waktu, hitung mundur akurat; menetas tepat 24 jam setelah Mulai dengan layar menetas **sekali**.
- [ ] **Beri Makan:** animasi makan, persediaan menjadi 0, total dimakan bertambah, Baku tumbuh bila melewati ambang.
- [ ] Tahap naik tepat di total dimakan 100, 400, dan 1.000; animasi dan teks naik tahap tampil sekali per kenaikan.
- [ ] Persediaan 0: tombol Beri Makan nonaktif dengan teks yang menjelaskan cara mendapat cookies.
- [ ] **Floating pet** tampil di Beranda, **diam di tempat** dengan gerak idle, tidak menutupi dock atau tombol `+`.
- [ ] Floating pet **tidak** tampil di Editor/Mode Lihat, saat keyboard terbuka, di atas dialog atau *bottom sheet*, layar PIN, dan mode Pilih Beberapa.
- [ ] Ketuk floating pet membuka halaman Baku; gestur **Kembali** HP kembali ke Beranda tanpa keluar aplikasi.
- [ ] Ikon Baku di dock membuka halaman Baku dan muat bersama tombol `+` di layar sempit (360 px).
- [ ] Sembunyikan floating pet lewat halaman Baku: pet hilang dari Beranda, dock tetap bisa membuka halaman Baku; tampilkan lagi berfungsi. Pilihan ini hanya berlaku di perangkat itu.
- [ ] Tidak dibuka lebih dari 24 jam (atau ubah jam perangkat): saat dibuka Baku tampil mengantuk lalu menyapa kangen, lalu kembali idle. **Tidak ada** pesan menyalahkan dan progres tidak berkurang.
- [ ] Warna Baku **sama** di semua palet (terang dan gelap). Sebagai floating pet ia terbaca jelas berkat garis tepi putih, termasuk di atas kartu dan latar berwarna biru.
- [ ] "Kurangi gerakan" di Android mematikan animasi.
- [ ] Sakelar "Tampilkan Baku" di Pengaturan menyembunyikan dan menampilkan seluruh fitur.
- [ ] Halaman Baku menampilkan *scene* padang rumput: **siang** di mode terang dan **malam** di mode gelap; Baku tampil **tanpa garis tepi putih** dan ada bayangan tanah di bawah kakinya.
- [ ] Teks dan tombol di atas *scene* tetap terbaca di semua palet; mengganti palet tidak mengubah warna Baku maupun *scene*.
- [ ] Bentuk, proporsi, dan ekspresi (telur, 4 tahap, idle, tap, makan, mengantuk, kangen) mirip gambar acuan `docs/referensi/baku-character-sheet.png`.

## Tahap 11 — Pembaca Al-Qur'an

- [ ] Halaman 1 dan 604 terbuka dengan benar; teks Arab berharakat terbaca.
- [ ] Lompat ke halaman, juz, dan surat membawa ke halaman yang tepat (uji 3 contoh yang kamu kenal).
- [ ] Awal surat memiliki penanda nama surat; nomor ayat tampil.
- [ ] Tombol terjemahan menampilkan dan menyembunyikan arti; pengaturan ukuran teks Arab berfungsi.
- [ ] Mode pesawat: halaman dari juz yang **pernah dibuka** tetap terbuka.
- [ ] Penanda terakhir baca tersimpan dan sama di HP dan tablet setelah sinkron.
- [ ] Sakelar **Modul Al-Qur'an** menyembunyikan seluruh pintu masuknya tanpa mengganggu fitur lain.
- [ ] Halaman Tentang memuat sumber data dan catatan bahwa teks tampil mengalir.
- [ ] Waktu buka aplikasi tidak melambat terasa.

## Tahap 12 — Verifikasi bacaan dan streak

- [ ] Izin mikrofon diminta dengan penjelasan jelas; bila ditolak, muncul panduan Chrome Android.
- [ ] Indikator mikrofon terlihat jelas saat aktif dan hilang saat selesai atau pindah halaman; layar tetap menyala selama sesi.
- [ ] Membaca satu halaman sekitar 2 menit atau lebih dengan suara lalu **Selesai halaman**: lolos, persediaan **+5** (+ bonus streak bila halaman pertama hari itu).
- [ ] Tekan Mulai, diam saja, lalu Selesai setelah lebih dari 2 menit: **tidak lolos**, tampil suara terdeteksi vs yang dibutuhkan.
- [ ] Selesai sebelum 2 menit sambil bersuara: tidak lolos karena terlalu singkat. Hening lebih dari 20 detik: tidak lolos.
- [ ] Memutar suara bising atau musik tanpa melantun sendiri: tidak lolos (catat hasilnya; jika ada yang lolos, laporkan).
- [ ] Jeda lalu lanjut: waktu jeda tidak dihitung. Pindah ke aplikasi lain di tengah sesi: sesi dijeda dengan pesan saat kembali.
- [ ] Halaman sama di hari yang sama hanya memberi poin sekali; halaman ke-11 di hari yang sama tidak menambah poin.
- [ ] **Streak:** hari ke-1 bonus +1, hari ke-2 berturut-turut +2, dan seterusnya sampai maksimal +10 pada halaman pertama tiap hari.
- [ ] Melewatkan **satu** hari dalam seminggu tidak memutus streak; melewatkan dua hari dalam 7 hari memutusnya dan hitungan mulai lagi dari 1 **tanpa pesan "streak hilang"** dan tanpa notifikasi.
- [ ] Dikte dan perekam lampiran tidak bisa menyala bersamaan dengan sesi baca.
- [ ] **Tidak ada audio tersimpan:** tidak ada berkas baru di folder `Audio` Drive dan tidak ada audio di ekspor cadangan.
- [ ] Perangkat tanpa Wake Lock: tampil peringatan agar layar tidak dimatikan.

## Uji lintas tahap (setelah Tahap 12)

- [ ] Pakai seharian: 2 catatan, 3 halaman Al-Qur'an, 1 kali Beri Makan; angka persediaan dan total dimakan **sama** di kedua perangkat setelah sinkron.
- [ ] Ganti ke 3 palet berbeda: Baku tetap berwarna sama, dan seluruh layar baru (halaman Baku, Pembaca, Kartu Ayat) tetap kontras dan serasi.
- [ ] `npm test` dan `npm run build` lulus; tidak ada rahasia atau data pribadi di commit; `CATATAN-PROYEK.md` mutakhir.
