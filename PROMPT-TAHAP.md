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
