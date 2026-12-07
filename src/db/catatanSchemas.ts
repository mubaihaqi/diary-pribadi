import { z } from 'zod';

export const KategoriSchema = z.enum(['Lihat', 'Dengar', 'Tulis', 'Makan']);
export const FontCatatanSchema = z.enum([
  'Sans',
  'Serif',
  'Script',
  'Rounded',
  'Typewriter',
  'Hand',
  'Lexend',
  'Book',
]);
export const MoodCatatanSchema = z.enum(['Senang', 'Tenang', 'Semangat', 'Lelah', 'Sedih', 'Marah']);
export const WarnaCatatanSchema = z.enum(['putih', 'mint', 'kuning', 'pink', 'biru', 'teal', 'coral', 'lavender']);
export const TemaLatarSchema = z.enum(['putih', 'warm', 'abu']);
export const TeksturKertasSchema = z.enum(['polos', 'titik', 'garis', 'kotak']);
export const StatusCatatanSchema = z.enum(['aktif', 'diarsipkan', 'dihapus', 'dibuang']);

export const CatatanSchema = z.object({
  id: z.string().min(1),
  tanggal: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  kategori: KategoriSchema,
  judul: z.string(),
  kontenHtml: z.string(),
  teksPolos: z.string(),
  font: FontCatatanSchema,
  lampiranIds: z.array(z.string()),
  createdAt: z.string().min(1),
  updatedAt: z.string().min(1),
  isDeleted: z.boolean(),
  deletedAt: z.string().nullable(),
  statusCatatan: StatusCatatanSchema.default('aktif'),
  mood: MoodCatatanSchema.nullable().default(null),
  warna: WarnaCatatanSchema.nullable().default(null),
  koleksiId: z.string().max(80).nullable().optional(),
  temaLatar: TemaLatarSchema.nullable().optional(),
  teksturKertas: TeksturKertasSchema.nullable().optional(),
});
