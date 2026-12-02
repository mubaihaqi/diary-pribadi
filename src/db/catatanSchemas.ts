import { z } from 'zod';

export const KategoriSchema = z.enum(['Lihat', 'Dengar', 'Tulis', 'Makan']);
export const FontCatatanSchema = z.enum(['Sans', 'Serif', 'Script']);
export const StatusCatatanSchema = z.enum(['aktif', 'dihapus', 'dibuang']);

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
});
