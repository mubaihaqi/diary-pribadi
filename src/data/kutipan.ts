export interface KutipanItem {
  id: number;
  teks: string;
}

export const DAFTAR_KUTIPAN: readonly KutipanItem[] = [
  { id: 1, teks: 'Langkah kecil yang ditulis hari ini tetap lebih jauh daripada rencana besar yang ditunda.' },
  { id: 2, teks: 'Tidak semua hari harus terasa luar biasa; cukup hadir dan jujur pada diri sendiri.' },
  { id: 3, teks: 'Pikiran yang terasa penuh sering menjadi lebih ringan begitu dituangkan ke halaman kosong.' },
  { id: 4, teks: 'Berhenti sejenak untuk bernapas bukan tanda mundur, melainkan cara menjaga arah tetap jelas.' },
  { id: 5, teks: 'Hal-hal sederhana yang disyukuri hari ini sering menjadi penopang paling kuat di hari esok.' },
  { id: 6, teks: 'Kamu tidak perlu menjawab semua hal sekaligus; selesaikan saja bagian yang ada di depan mata.' },
  { id: 7, teks: 'Ketenangan lahir bukan dari hari yang tanpa masalah, melainkan dari hati yang mau mendengar dirinya.' },
  { id: 8, teks: 'Setiap catatan adalah pengingat bahwa kamu pernah melewati hari yang terasa berat dan tetap melangkah.' },
  { id: 9, teks: 'Memberi ruang bagi perasaan sendiri adalah bentuk keberanian yang paling sunyi.' },
  { id: 10, teks: 'Kemajuan sejati jarang berisik; ia tumbuh pelan lewat kebiasaan yang dijaga setiap hari.' },
  { id: 11, teks: 'Jika hari ini terasa lambat, biarkan saja begitu—tidak semua proses bisa dipaksa matang sebelum waktunya.' },
  { id: 12, teks: 'Menulis untuk diri sendiri berarti boleh tampil apa adanya tanpa perlu terlihat sempurna.' },
  { id: 13, teks: 'Satu kalimat yang tulus lebih berharga daripada seribu kata yang hanya ingin tampak baik.' },
  { id: 14, teks: 'Apa yang kamu pelajari dari hari ini akan menuntun keputusanmu menjadi lebih bijak besok.' },
  { id: 15, teks: 'Jangan mengukur nilai harimu hanya dari seberapa banyak tugas yang selesai, tapi juga dari ketenanganmu.' },
  { id: 16, teks: 'Keletihan adalah sinyal lembut agar kamu lebih ramah kepada tubuh dan pikiranmu sendiri.' },
  { id: 17, teks: 'Kadang kejelasan tidak datang sebelum bertindak, melainkan muncul di tengah perjalanan.' },
  { id: 18, teks: 'Ingatan mudah memudar, tetapi catatan kecil menjaga jejak momen yang layak dikenang.' },
  { id: 19, teks: 'Boleh merasa ragu, asalkan keraguan itu tidak membuatmu lupa sejauh apa kamu sudah berjalan.' },
  { id: 20, teks: 'Hari baru selalu membuka kesempatan untuk memulai ulang dengan hati yang lebih lapang.' },
  { id: 21, teks: 'Mendengarkan suara hati di tengah riuhnya hari adalah hadiah kecil yang selalu bisa kamu pilih.' },
  { id: 22, teks: 'Kesalahan kemarin adalah guru, bukan alasan untuk terus menghukum dirimu hari ini.' },
  { id: 23, teks: 'Fokus pada hal yang bisa kamu kendalikan akan mengembalikan tenagamu yang sempat terpecah.' },
  { id: 24, teks: 'Keindahan sering bersembunyi di detail kecil: secangkir minuman hangat, udara pagi, atau obrolan singkat.' },
  { id: 25, teks: 'Tidak apa-apa berjalan dengan ritme sendiri; hidup bukan perlombaan yang garis akhirnya sama.' },
  { id: 26, teks: 'Merapikan isi kepala lewat tulisan membantumu melihat masalah dalam ukuran yang lebih wajar.' },
  { id: 27, teks: 'Keberanian bukan berarti bebas dari cemas, melainkan tetap melangkah meski ada rasa khawatir.' },
  { id: 28, teks: 'Luangkan beberapa menit untuk menutup hari dengan rasa cukup sebelum memikirkan hari esok.' },
  { id: 29, teks: 'Setiap halaman baru adalah ruang aman untuk menyimpan harapan, pelajaran, dan rasa syukur.' },
  { id: 30, teks: 'Jaga konsistensi kecilmu hari ini; waktu akan merangkainya menjadi perubahan yang bermakna.' },
];

export function pilihKutipanAcak(sebelumnyaId?: number): KutipanItem {
  const kandidat =
    sebelumnyaId !== undefined
      ? DAFTAR_KUTIPAN.filter((item) => item.id !== sebelumnyaId)
      : DAFTAR_KUTIPAN;
  const indeks = Math.floor(Math.random() * kandidat.length);
  return kandidat[indeks] ?? DAFTAR_KUTIPAN[0];
}
