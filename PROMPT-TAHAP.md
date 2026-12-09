# PROMPT-TAHAP — Prompt Siap Tempel per Tahap

Gunakan *prompt* ini untuk menjalankan pembangunan secara bertahap (**satu tahap per sesi/thread**). Ganti bagian dalam `[kurung siku]` sesuai kebutuhan. Setelah menyelesaikan satu tahap, uji hasilnya di HP/tablet Android menggunakan `PANDUAN-UJI.md` sebelum melanjutkan ke tahap berikutnya.

## A. Prompt pembuka (tempel di awal SETIAP sesi, sebelum prompt tahap)

```text
Baca berkas ATURAN-AI.md, PRD.md, DESAIN.md, dan CATATAN-PROYEK.md di proyek ini lalu ikuti seluruh aturan dan spesifikasi di dalamnya. Jika ada berkas yang belum kamu baca atau tidak ditemukan, sebutkan secara spesifik.

Ringkasan batasan utama:
- Bahasa Indonesia yang jelas dan terstruktur; jelaskan langkah satu per satu untuk tindakan manual.
- Kerjakan HANYA tahap yang diminta pada sesi ini; jangan menambah fitur di luar PRD.md.
- Aplikasi ini HANYA frontend (zero-backend): jangan aktifkan Supabase, Firebase, backend server, atau autentikasi lain.
- Jangan menaruh rahasia/PIN/token di kode atau repo; jangan menghapus data Sheets/Drive secara destuktif.
- Di akhir tahap, tulis laporan singkat (Yang sudah jadi, Cara menguji di HP, Langkah berikutnya) dan perbarui CATATAN-PROYEK.md.
- Untuk Tahap 8 dan seterusnya, baca juga bagian 5.6 sampai 5.8 di PRD.md dan bagian 12 di DESAIN.md. Hemat token: buka hanya berkas yang perlu (gunakan pencarian teks, jangan membaca seluruh repo) dan jalankan `npm test` serta `npm run build` sekali di akhir.

## B. Tahap 8 — Kartu Ayat Harian

Siapkan dulu: daftar ayat (minimal 30) dengan teks Arab berharakat dan terjemahan Indonesia, beserta sumber dan lisensinya. Tempel di tempat yang ditandai.

```text
TAHAP 8 — Kartu Ayat Harian + pilihan Motivasi/Ayat. Ikuti PRD.md bagian 5.6.
1. src/data/ayatHarian.ts (AyatItem + DAFTAR_AYAT) dari data yang kutempel di bawah. JANGAN menulis atau mengarang teks ayat/terjemahan sendiri; jika data kosong, berhenti dan minta data.
2. src/utils/ayatHarian.ts: ayatHariIni(tanggalLokal, daftar) = daftar[(hariKeDalamTahun - 1) % daftar.length] + tes Vitest (deterministik, ganti hari, 31 Des, tahun kabisat).
3. Paket @fontsource/amiri-quran (subset arabic, bobot 400); periksa paketnya ada. Teks Arab dir="rtl" lang="ar".
4. src/components/AyatHarianCard.tsx: kartu STATIS (tanpa teks berjalan): Arab besar rata kanan, terjemahan, rujukan "Nama Surat: nomor", tombol Salin (Arab + arti + rujukan). Token tema saja.
5. Meta lokal `beranda_kartu_mode` ('motivasi' default | 'ayat'), TIDAK disinkronkan, ditambah ke META_KEYS dan store (pola sama dengan palet/skala UI).
6. BerandaPage menampilkan isi kartu sesuai mode; MOTIVATION_CARD_VISIBLE tetap mengatur tampil/tidaknya kartu.
7. ProfilPage > Pengaturan: pilihan "Kartu Beranda: Motivasi | Ayat harian" (segmented, gaya baris "Tema tampilan").
8. Halaman Tentang: sumber teks dan terjemahan sesuai informasi di bawah.
DATA AYAT: [tempel]
SUMBER & LISENSI: [tempel]
```

Selesai bila: mode berganti dari Pengaturan; ayat sama di HP dan tablet pada tanggal yang sama; Arab terbaca di semua palet; tes lulus.

## C. Tahap 9 — Baku: buku poin dan telur

```text
TAHAP 9 — Baku: buku poin, sinkron, dan telur. Ikuti PRD.md bagian 5.7. Belum ada gambar Baku final, floating pet, dock, dan Al-Qur'an.
1. src/config/bakuKonfig.ts persis seperti di PRD 5.7.
2. database.ts: Dexie versi 4, tabel `poin` ('id, tanggal, jenis, sumber'), tipe PoinRecord, OutboxRecord.entitas ditambah 'poin', META_KEYS baru: baku_mulai_pada (sinkron) dan baku_float_visible, baku_terakhir_dibuka, baku_penetasan_dilihat, baku_tahap_dilihat (lokal).
3. src/db/poinRepo.ts: tulis baris poin + outbox dalam satu transaksi Dexie; id deterministik; penggabungan (dapat = poin terbesar, makan = updatedAt terbaru). Tanpa hapus keras.
4. src/utils/bakuLogika.ts + tes Vitest: hitungPoinCatatan, terapkanBatasHarian, totalDapat/totalMakan/persediaan (dengan pengaman min()), tahapDari, sudahMenetas, bisaBeriMakan. Semua kasus batas di PRD 5.8 bagian "Pengujian wajib".
5. Hubungkan ke penyimpanan catatan: setelah tombol Simpan (bukan autosave) pada catatan berstatus aktif, panggil catatPoinCatatan(catatan). Impor cadangan TIDAK memberi poin baru.
6. Sheets: tab `poin` A:H dibuat/di-upgrade otomatis seperti tab lain; syncEngine mengunggah entitas 'poin' dan menarik + menggabungkan. Pelajari dulu cara kunci settings (mis. pin_hash) disinkronkan lalu ikuti pola itu untuk baku_mulai_pada (yang paling awal menang).
7. backupUtils: formatVersion 2 dengan `poin` opsional; formatVersion 1 tetap bisa diimpor. Tes.
8. Alur Beri Makan sesuai PRD 5.7 (syncNow, hitung, tulis baris makan + outbox, syncNow, batalkan bila gagal dan belum terkirim). Tombol Beri Makan dan Mulai hanya aktif saat online + login Google + status Tersinkron.
9. UI sementara tanpa gambar di halaman uji `#baku`: status telur + hitung mundur, persediaan, total dimakan, tombol Mulai dan Beri Makan. Akan diganti Tahap 10.
Di luar tahap: sprite, floating pet, dock, Al-Qur'an.
```

Selesai bila: catatan 25+ kata menambah persediaan; edit berulang tidak menggandakan; dua perangkat menampilkan angka yang sama setelah sinkron; tombol makan terkunci saat offline; impor cadangan lama tetap berhasil.

## D. Tahap 10 — Baku: tumbuh dan interaksi

Siapkan dulu: *character sheet* atau deskripsi Baku. Jika kosong, minta bentuk bulat sederhana sesuai `DESAIN.md` bagian 12.

```text
TAHAP 10 — Baku: gambar, floating pet, halaman, dan dock. Ikuti PRD.md bagian 5.7 dan DESAIN.md bagian 12.
Lihat gambar acuan docs/referensi/baku-character-sheet.png (10 pose) sebelum menggambar. Bentuk, proporsi, dan ekspresi mengikuti gambar itu; warna memakai token DESAIN 12.1 (kolom "Nilai pakai").
Kerjakan BERTAHAP dan berhenti untuk kutinjau setelah langkah 2: (a) telur, (b) Bayi dengan ekspresi idle, tap, makan, mengantuk, kangen. Setelah kusetujui baru Anak, Remaja, Dewasa. Jangan menggambar semuanya sekaligus.
1. Token --baku-* dan --baku-scene-* di tokens.css pada :root (nilai di DESAIN 12.1 dan 12.2). Palet TIDAK boleh menimpanya.
2. src/components/BakuSprite.tsx: SVG inline modular (badan, telinga, mata, mulut, lengan, cookie, kilau, "zZ"). Props: tahap (telur|bayi|anak|remaja|dewasa), keadaan (idle|tap|makan|mengantuk|kangen), retak 0-3 untuk telur, tampilan ('stiker' | 'scene'). Warna hanya dari --baku-*. Garis tubuh --baku-garis-tubuh selalu ada. Mode 'stiker' = garis tepi putih (CSS filter drop-shadow bertumpuk ke empat arah, atribut data-tampilan="stiker") + bayangan lembut; mode 'scene' = tanpa garis putih, dengan bayangan tanah elips di bawah kaki. Animasi CSS @keyframes dengan data-state; TANPA pustaka animasi baru; mati bila prefers-reduced-motion.
3. src/components/BakuFloating.tsx di Beranda: 72px, tampilan 'stiker', diam di tempat (idle), kiri di atas dock, ketuk membuka #baku. Disembunyikan di Editor/Lihat, saat keyboard terbuka (useVisualViewport), di atas dialog/bottom sheet, layar PIN, dan mode Pilih Beberapa. Dikontrol BAKU_AKTIF dan baku_float_visible.
4. Dock: tambahkan ikon Baku (buka #baku) di samping Beranda, Cari, Profil; muat di lebar 360px bersama tombol +; ikuti pola label item aktif dan historyNavigation agar gestur Kembali HP tetap benar.
5. src/pages/BakuPage.tsx (#baku): scene padang rumput SVG berlapis (DESAIN 12.2; siang untuk mode terang, malam untuk mode gelap; token --baku-scene-*; dekoratif aria-hidden), Baku besar 200-240px dengan tampilan 'scene', lalu kartu --md-surface-container berisi tahap, bilah menuju tahap berikut, persediaan, total dimakan, Beri Makan, riwayat poin 7 hari, dan tombol sembunyikan/tampilkan floating pet. Hapus UI sementara Tahap 9.
6. Alur telur: Mulai, hitung mundur, retak bertahap, layar menetas sekali (baku_penetasan_dilihat), naik tahap menampilkan animasi dan teks sekali per kenaikan (baku_tahap_dilihat).
7. Sapaan: bila > 24 jam sejak baku_terakhir_dibuka, tampilkan mengantuk (~1,5 dtk atau sampai diketuk) lalu kangen (~3 dtk) lalu idle; perbarui baku_terakhir_dibuka.
8. Teks dari DESAIN 12.4; DILARANG bahasa menyalahkan/menakut-nakuti. aria-label sesuai DESAIN 12.5.
9. Sakelar "Tampilkan Baku" di Pengaturan (per perangkat). Tes Vitest untuk keadaanSapaan dan pemilihan tahap. Uji kontras palet tetap lulus.
Di luar tahap: Al-Qur'an, mikrofon, aksesori.
```

Selesai bila: telur menetas tepat 24 jam sejak Mulai; tahap naik tepat di 100/400/1.000 poin dimakan; floating pet terbaca di semua palet berkat garis tepi putih; halaman Baku menampilkan Baku tanpa garis putih di atas scene; floating pet tidak menutupi apa pun penting; gestur Kembali benar; SVG mirip gambar acuan.

## E. Tahap 11 — Pembaca Al-Qur'an

Siapkan dulu: berkas sumber teks dengan pemetaan 604 halaman, terjemahan, dan lisensinya. Tanpa itu, jangan mulai.

```text
TAHAP 11 — Data dan pembaca Al-Qur'an (belum ada mikrofon dan poin). Ikuti PRD.md bagian 5.8.
SUMBER DATA: [lokasi berkas/paket + lisensi + cara mencantumkan sumber]
1. scripts/buat-data-quran.mjs mengubah berkas sumber menjadi 30 berkas src/data/quran/juz-XX.json (bentuk HalamanQuran). JANGAN menulis atau mengarang teks Al-Qur'an sendiri. Validasi: 604 halaman berurutan, setiap ayat (6.236) muncul sekali. Laporkan ukuran total.
2. src/utils/quranData.ts: muat per juz secara lazy; cari per halaman/juz/surat. Service worker meng-cache juz yang sudah dibuka (runtime caching), bukan precache semuanya.
3. src/pages/QuranPage.tsx (#quran dan #quran/<halaman>, ikuti historyNavigation): Arab (Amiri Quran, rtl), nama surat di awal surat, nomor ayat, tombol terjemahan tampil/sembunyi, ukuran teks Arab, navigasi sebelumnya/berikutnya dan lompat ke halaman/juz/surat.
4. quran_terakhir (penanda terakhir baca) disinkronkan lewat pola settings (terbaru menang).
5. Sakelar "Modul Al-Qur'an" di Pengaturan (per perangkat, default aktif) lewat QURAN_AKTIF; pintu masuk dari Profil dan halaman Baku.
6. Halaman Tentang: sumber teks dan terjemahan, serta catatan bahwa teks tampil mengalir, bukan tata letak mushaf cetak.
7. Tes Vitest: pencarian halaman/juz/surat dan validasi data.
Di luar tahap: mikrofon, poin, gambar halaman mushaf.
```

Selesai bila: 604 halaman terbuka (juz yang pernah dibuka tetap terbuka offline); lompat benar; penanda terakhir sama di dua perangkat; ukuran data sesuai laporan.

## F. Tahap 12 — Verifikasi bacaan dan streak

```text
TAHAP 12 — Verifikasi bacaan lewat suara, poin halaman, dan streak. Ikuti PRD.md bagian 5.7 dan 5.8.
1. src/utils/voiceVerify.ts: FrameSuara, HasilVerifikasi, VERIF_KONFIG, nilaiSesi(frames) murni sesuai algoritma PRD 5.8 + tes Vitest dengan frame sintetis (sunyi=gagal, bising konstan=gagal, bicara dengan jeda napas=lolos, terlalu singkat=gagal, hening 25 detik=gagal).
2. src/hooks/useVoiceSession.ts: getUserMedia (echoCancellation, noiseSuppression), AudioContext + AnalyserNode (rms dan rasio pita 85-3000 Hz tiap ~100 ms), Wake Lock, jeda saat tab tersembunyi, pembersihan lengkap. TIDAK memakai MediaRecorder dan TIDAK membuat Blob audio. Saling mengunci dengan dikte dan perekam lampiran.
3. QuranPage: Mulai membaca / Jeda / Selesai halaman per halaman, penghitung waktu, indikator mikrofon jelas, ringkasan hasil (suara terdeteksi X dari Y detik). Pesan jujur: verifikasi hanya mengecek ada suara melantun, bukan menilai bacaan; layar harus menyala.
4. Jika lolos: tulis dapat:quran:<tanggal>:<halaman> via poinRepo (+5, batas 10 halaman per hari; halaman sama sekali per hari). Jika itu halaman pertama hari itu, tulis dapat:quran-streak:<tanggal> = min(streak, 10) memakai hitungStreak (satu hari libur gratis per 7 hari; putus = mulai 1 tanpa pesan "streak hilang").
5. src/utils/bakuLogika.ts: hitungStreak + tes (berturut-turut, satu hari diampuni, dua hari kosong dalam 7 hari memutus, maksimal +10).
6. Halaman Baku: ringkasan positif "Hari membaca berturut-turut: N". Tidak pernah menampilkan rantai yang putus.
7. Izin mikrofon ditolak: pakai panduan Chrome Android yang sudah ada. Tanpa Wake Lock: tampilkan peringatan.
8. Pastikan tidak ada audio tersimpan di IndexedDB/Drive/cadangan.
Di luar tahap: menilai tajwid, aksesori Baku, pengingat.
```

Selesai bila: halaman yang dibaca lebih dari 2 menit memberi +5 (+ bonus streak di halaman pertama hari itu); membuka dan menggeser tanpa suara tidak memberi poin; tidak ada audio tersimpan; mikrofon mati saat selesai atau pindah halaman.

## G. Bila prompt tidak berjalan baik

* Antigravity terlalu banyak membaca berkas: ulangi butir hemat token dan sebut berkas yang boleh dibuka.
* Hasil melenceng dari PRD: minta ia membandingkan hasilnya dengan bagian PRD yang relevan dan memperbaiki selisihnya saja.
* Tes gagal: minta memperbaiki kode, bukan melonggarkan tes.
