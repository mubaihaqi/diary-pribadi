# Diary Pribadi — Living Spec

## Tujuan
Diary Pribadi adalah PWA offline-first untuk menulis, mencari, mengedit, menghapus, memulihkan, mengekspor, dan menyinkronkan catatan pribadi.

## Data dan fungsi yang dipertahankan
- Catatan dan lampiran disimpan lokal melalui Dexie; perubahan masuk antrean outbox.
- Sinkronisasi Google Drive/Sheets, login Google, PIN 6 angka, auto-lock, dictation, editor Tiptap, backup JSON, dan Sampah tetap menggunakan logika existing.
- Kategori catatan: Lihat, Dengar, Tulis, Makan.
- Mood catatan (opsional, satu per catatan): Senang, Tenang, Semangat, Lelah, Sedih, Marah. Field `mood` (nullable) di Dexie, skema Zod (default `null` untuk catatan/backup lama), ikut dibandingkan di resolver konflik, dan tersinkron ke kolom `N` (`mood`) sheet `notes` — header kolom yang hilang ditambahkan otomatis.
- Google Calendar (hanya baca): `google/calendarService.ts` meminta scope `calendar.readonly` secara TERPISAH (token sendiri di memori, tidak menggantikan token Drive/Sheets) hanya saat pengguna mengetuk tombol di kartu. Jadwal hari ini & besok dari kalender `primary` di-cache di meta `calendar_cache` (per email, hanya untuk hari ini) agar tetap tampil offline; dihapus saat akun Google dilepas.

## Alur UI utama
- Beranda: greeting, tanggal, status sinkronisasi, motivasi, kartu Jadwal Kalender (saat Google terhubung), filter kategori, Grid/Kalender, dan kartu catatan.
- Editor: mode Lihat/Edit, tanggal, judul, kategori, rich text, font, dictation, lampiran, autosave, dan hapus ke Sampah.
- Profil: akun/sinkronisasi, backup lokal, pilihan tema, keamanan PIN, Sampah, dan informasi aplikasi.
- Navigasi: floating charcoal navbar di mobile dengan tombol tambah coral di tengah; navigation rail di tablet.
- Modal: status sinkronisasi, konfirmasi putus akun, ganti PIN, dan hapus permanen.

## Pembaruan Desember 2026 (redesign bersih + 4 fitur)
- Gaya: bersih ala referensi 1 (tanpa garis tepi, sudut bulat besar, bayangan lembut, kaca blur `.glass`), palet persis referensi 2: teal `#49B0AC`, teal tua `#418785`, mint `#DCEFEC`, pink pucat `#FCE4E4`, coral `#E58E8E`, kuning `#FFDF1C`, biru pucat `#EAF7FF`, teks `#1E1E1E`, latar `#F5F6F8`. Font UI Nunito (bulat); font catatan Sans/Serif/Script tetap.
- Header: ikon+nama app · status sinkron · foto profil. Dock bawah HP: Beranda · Cari · Profil (tombol aktif melebar) + tombol tambah bulat terpisah. Tablet: rail kaca.
- Beranda: sapaan & tanggal compact berdampingan, motivasi running text seamless (tombol acak tetap), kartu Jadwal Kalender, toggle Grid/Kalender, masonry dinamis (warna dari mood atau pastel stabil per id, panjang pratinjau bervariasi).
- Kategori DINONAKTIFKAN sementara via `src/config/fitur.ts` (`KATEGORI_AKTIF=false`) di Beranda, Editor, dan Cari. Data kategori tetap disimpan/disinkron (default catatan baru `Tulis`).
- Editor: dock melayang Mic · Teks · Mood · Lampiran; tombol melebar saat dipilih & membuka panel kaca di atasnya. Panel Lampiran tetap ter-mount (hidden) agar rekaman tidak terputus. Mode Lihat menampilkan lampiran langsung di bawah isi.
- Kalender Mood: `computeDailyMoods` (KalenderBulanan) — stiker mood dominan per hari (paling sering, seri → terbaru); tanggal terpilih lingkaran teal, hari ini cincin teal.
- Statistik Mood (Profil, `MoodInsightsCard`): grafik batang bulat per mood untuk bulan terpilih (bisa mundur bulan).
- Catatan dari Acara: ketuk acara di kartu Kalender → `openNewCatatan(tanggalAcara, judulAcara)`.
- Rekap Mingguan (Profil, tombol manual `WeeklyRecapButton`, hanya saat Google terhubung): `buildWeeklyRecap` (utils/rekapMood.ts, minggu Senin–Minggu, hanya catatan aktif) ditulis ulang ke tab `rekap_mingguan` (dibuat otomatis) lewat `writeWeeklyRecapSheet`. Kolom: minggu_mulai, minggu_selesai, total_catatan, mood_* (6), tanpa_mood, kategori_* (4), diperbarui_pada.

## Sistem visual (lama — digantikan bagian di atas)
- Warm Cream solid `#F7FBFA`, tanpa gradien.
- Charcoal ink `#111316` untuk teks/border, border 2px, shadow offset keras.
- Aksen Coral `#FF5A4F`, Sky Blue `#4D4AFF`, Lime `#AEECA0`, Warm Yellow `#FFC830`, Lavender `#D8B4FE`.
- Tema gelap sketchy: variabel `--sketch-ink/paper/shadow/soft/nav` (tokens.css) — tinta kapur `#F2EEE6` di atas kertas charcoal, aksen cerah tetap sama.
- Doodle SVG inline (`SketchDoodle`) untuk layar kosong Beranda, Sampah, Pencarian, dan Kalender; stiker wajah `MoodSticker`.
- Radius organik, kartu warna solid per kategori, font heading Lora, body Roboto, catatan Script Caveat.

## Auth dan peran
Pengguna memakai alur PIN lokal dan dapat menghubungkan satu akun Google untuk sinkronisasi. Tidak ada role tambahan.
