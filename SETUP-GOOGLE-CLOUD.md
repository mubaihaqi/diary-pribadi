# SETUP-GOOGLE-CLOUD — Panduan Izin Google (Tahap 3 dan Tahap 6)

Tujuan: Memberikan izin aplikasi frontend untuk mengakses **Google Sheets**, **Google Drive**, dan **Google Calendar** milik akun Google `justnuqthoh@gmail.com`. Konfigurasi ini dilakukan **sekali** di Google Cloud Console. Nama menu di antarmuka Google Cloud Console dapat sedikit berbeda mengikuti pembaruan tampilan Google; jika ada menu yang tidak ditemukan, kirim *screenshot* untuk dipandu sesuai tampilan terbaru.

Seluruh konfigurasi ini gratis untuk pemakaian pribadi. Jika pada langkah mana pun muncul permintaan metode pembayaran/kartu kredit, **berhenti** dan tanyakan terlebih dahulu.

## A. Buat project

1. Buka `console.cloud.google.com` dan masuk menggunakan akun `justnuqthoh@gmail.com`.
2. Setujui syarat layanan jika diminta.
3. Klik pemilih *project* di bagian atas, pilih **New Project / Project baru**, beri nama `diary-pribadi`, lalu klik **Create / Buat**.
4. Pastikan *project* `diary-pribadi` terpilih aktif pada pemilih *project* di bagian atas.

## B. Aktifkan API

Buka **APIs & Services → Library** (*Pustaka*), cari dan klik **Enable / Aktifkan** untuk API berikut:

1. **Google Sheets API** (diperlukan di Tahap 3)
2. **Google Drive API** (diperlukan di Tahap 3)
3. **Google Calendar API** (untuk kartu *Jadwal Kalender* di Beranda — hanya membaca)
3. **Google Calendar API** (diperlukan di Tahap 6; boleh diaktifkan sekarang atau saat masuk Tahap 6)

## C. Layar persetujuan (OAuth Consent Screen / Google Auth Platform)

1. Buka **APIs & Services → OAuth consent screen** (atau **Google Auth Platform**) dan mulai konfigurasi.
2. **App name / Nama aplikasi:** `Diary Pribadi`.
3. **User support email / Email dukungan:** `justnuqthoh@gmail.com`.
4. **Audience / Tipe pengguna:** Pilih **External**.
5. **Developer contact information / Email kontak pengembang:** `justnuqthoh@gmail.com`.
6. Setujui kebijakan dan buat konfigurasi.
7. Pada bagian **Audience**, pastikan status berada pada **Testing**, lalu tambahkan `justnuqthoh@gmail.com` ke daftar **Test users**.
8. Pada bagian **Data Access** (*Scopes*), tambahkan *scope* berikut:
   - `https://www.googleapis.com/auth/drive.file` (Tahap 3)
   - `https://www.googleapis.com/auth/calendar.readonly` (kartu Jadwal Kalender; diminta terpisah hanya saat pengguna mengetuk **Tampilkan jadwalku**, sehingga login & sinkronisasi Drive tidak terpengaruh)
   - `https://www.googleapis.com/auth/calendar.readonly` (Tahap 6)
9. Simpan perubahan.

## D. Buat OAuth Client ID

1. Buka **Clients** atau **APIs & Services → Credentials → Create credentials → OAuth client ID**.
2. **Application type:** Pilih **Web application**.
3. **Name:** `Diary Pribadi Web`.
4. **Authorized JavaScript origins:** Masukkan **alamat URL produksi Vercel** aplikasi, misalnya `https://nama-proyek.vercel.app` (gunakan `https://` dan **tanpa** garis miring `/` di akhir). Jangan memasukkan URL pratinjau sementara yang tidak stabil.
5. **Authorized redirect URIs:** Biarkan kosong (tidak digunakan untuk alur token browser ini).
6. Klik **Create**, lalu salin **Client ID** (berakhiran `.apps.googleusercontent.com`).
7. **Jangan** menyalin, menyimpan, atau membagikan *Client secret* ke kode/repo frontend. Aplikasi ini tidak menggunakan *Client secret*.

## E. Pasang Client ID di Vercel

1. Buka dasbor **Vercel** → pilih *project* `diary-pribadi` → masuk ke **Settings → Environment Variables**.
2. Tambahkan variabel bernama `VITE_GOOGLE_CLIENT_ID` dengan nilai *Client ID* yang baru disalin, aktifkan untuk environment **Production** (dan **Preview** bila diperlukan).
3. Lakukan **Redeploy** pada *deployment* terbaru agar variabel lingkungan baru terbaca saat *build*.
4. Informasikan kepada AI bahwa `VITE_GOOGLE_CLIENT_ID` sudah terpasang.

## F. Peringatan saat login pertama (Mode Testing)

Saat pertama kali login dengan akun `justnuqthoh@gmail.com`, Google akan menampilkan peringatan bahwa aplikasi belum diverifikasi (*"Google hasn't verified this app"*). Hal ini normal karena *project* masih berstatus **Testing** untuk akun pribadimu sendiri.

- Klik **Advanced / Lanjutan** → pilih **Go to Diary Pribadi (unsafe) / Lanjutkan ke Diary Pribadi**, lalu centang/setujui izin yang diminta.
- Pada status **Testing**, Google dapat meminta persetujuan ulang secara berkala; hal ini tidak menghapus data di Google Sheets maupun Google Drive.

## G. Jika bermasalah

| Gejala | Kemungkinan penyebab | Tindakan perbaikan |
|---|---|---|
| `redirect_uri_mismatch` atau `origin_mismatch` | Alamat di *Authorized JavaScript origins* tidak sama persis dengan alamat domain yang dibuka | Samakan persis (`https://...` tanpa `/` di akhir), simpan, dan tunggu beberapa saat |
| `access_denied` | Email `justnuqthoh@gmail.com` belum terdaftar di *Test users* | Tambahkan `justnuqthoh@gmail.com` pada menu **Audience → Test users** |
| `API has not been used... disabled` | API terkait (Sheets, Drive, atau Calendar) belum diaktifkan | Buka **APIs & Services → Library** dan klik **Enable** |
| Login berhasil di domain Vercel tetapi gagal di domain lain | Domain tersebut belum didaftarkan di *Authorized JavaScript origins* | Tambahkan domain yang dipakai ke *Authorized JavaScript origins* |
| Tombol login tidak muncul atau gagal memuat | Koneksi internet terputus / pemblokir skrip memblokir layanan Google | Pastikan terhubung internet dan periksa pemblokir/CSP |
