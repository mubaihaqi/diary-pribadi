import { useAppStore } from '../stores/useAppStore';
import { formatTanggalCatatan } from '../utils/tanggal';
import { KategoriChip } from '../components/KategoriChip';
import { MaterialIcon } from '../components/MaterialIcon';

export function SampahPage() {
  const sampahList = useAppStore((s) => s.sampahList);
  const closeSubScreen = useAppStore((s) => s.closeSubScreen);
  const restoreCatatan = useAppStore((s) => s.restoreCatatan);

  return (
    <div className="min-h-dvh w-full max-w-full overflow-x-clip bg-surface text-on-surface flex flex-col">
      <header className="sticky top-0 z-20 h-16 w-full bg-surface-container-lowest/95 backdrop-blur-md border-b border-outline-variant/70 px-2 tablet:px-4 flex items-center gap-2">
        <button
          type="button"
          onClick={closeSubScreen}
          aria-label="Kembali"
          className="w-12 h-12 rounded-full flex items-center justify-center text-on-surface m3-state"
        >
          <MaterialIcon name="arrow_back" />
        </button>
        <h1 className="m3-title-large font-semibold text-on-surface">Sampah</h1>
      </header>

      <main className="flex-1 w-full max-w-[1040px] mx-auto px-4 tablet:px-6 py-5 space-y-4">
        <p className="m3-body-medium text-on-surface-variant">
          Catatan yang dihapus tersimpan aman di Sampah dan dapat dipulihkan kapan saja.
        </p>

        {sampahList.length === 0 ? (
          <div className="rounded-3xl bg-surface-container-lowest border border-outline-variant/80 shadow-[var(--elevation-card)] px-6 py-12 text-center space-y-3">
            <div className="w-16 h-16 mx-auto rounded-3xl bg-primary-container text-primary flex items-center justify-center">
              <MaterialIcon name="delete_outline" className="text-[30px]" />
            </div>
            <p className="m3-title-medium text-on-surface">Sampah kosong</p>
            <p className="m3-body-medium text-on-surface-variant">
              Tidak ada catatan terhapus saat ini.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 tablet:grid-cols-2 desktop:grid-cols-3 gap-3.5">
            {sampahList.map((note) => (
              <article
                key={note.id}
                className="rounded-3xl bg-surface-container-lowest border border-outline-variant/80 shadow-[var(--elevation-card)] p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="m3-label-medium text-on-surface-variant">
                      {formatTanggalCatatan(note.tanggal)}
                    </span>
                    <KategoriChip kategori={note.kategori} size="sm" />
                  </div>
                  <h2 className="m3-title-medium text-on-surface line-clamp-2">
                    {note.judul.trim() || 'Tanpa judul'}
                  </h2>
                  <p className="m3-body-medium text-on-surface-variant line-clamp-3">
                    {note.teksPolos.replace(/\s+/g, ' ').trim() || 'Belum ada isi teks'}
                  </p>
                </div>

                <div className="flex justify-end pt-1">
                  <button
                    type="button"
                    onClick={() => void restoreCatatan(note.id)}
                    className="h-10 px-4 rounded-full bg-primary text-on-primary m3-label-large inline-flex items-center gap-1.5 shadow-sm m3-state"
                  >
                    <MaterialIcon name="restore_from_trash" className="text-[18px]" />
                    <span>Pulihkan</span>
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
