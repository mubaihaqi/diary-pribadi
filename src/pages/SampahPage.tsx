import { useState } from 'react';
import { useAppStore } from '../stores/useAppStore';
import { formatTanggalCatatan } from '../utils/tanggal';
import { KategoriChip } from '../components/KategoriChip';
import { MaterialIcon } from '../components/MaterialIcon';
import { SketchDoodle } from '../components/SketchDoodle';
import type { CatatanRecord } from '../db/database';

export function SampahPage() {
  const sampahList = useAppStore((s) => s.sampahList);
  const closeSubScreen = useAppStore((s) => s.closeSubScreen);
  const restoreCatatan = useAppStore((s) => s.restoreCatatan);
  const purgeCatatan = useAppStore((s) => s.purgeCatatan);

  const [konfirmasiTarget, setKonfirmasiTarget] = useState<CatatanRecord | null>(null);
  const [sedangMemproses, setSedangMemproses] = useState(false);

  const handlePulihkan = async (id: string) => {
    await restoreCatatan(id);
  };

  const handleHapusPermanen = async () => {
    if (!konfirmasiTarget || sedangMemproses) return;
    setSedangMemproses(true);
    try {
      await purgeCatatan(konfirmasiTarget.id);
      setKonfirmasiTarget(null);
    } finally {
      setSedangMemproses(false);
    }
  };

  return (
    <div className="sketch-page min-h-dvh w-full max-w-full overflow-x-clip text-on-surface flex flex-col">
      <header className="glass !border-x-0 !border-t-0 sticky top-0 z-20 h-16 w-full px-3 tablet:px-4 flex items-center gap-3">
        <button
          type="button"
          onClick={closeSubScreen}
          aria-label="Kembali"
          data-testid="trash-back-button"
          className="w-11 h-11 rounded-full bg-[var(--sketch-paper)] shadow-[var(--elevation-card)] flex items-center justify-center text-on-surface active:scale-95 transition-transform"
        >
          <MaterialIcon name="arrow_back" />
        </button>
        <h1 className="text-[20px] font-extrabold text-on-surface">Sampah</h1>
      </header>

      <main className="flex-1 w-full max-w-[1040px] mx-auto px-4 tablet:px-6 py-5 space-y-4">
        <p className="m3-body-medium text-on-surface-variant">
          Catatan yang dihapus tersimpan aman di Sampah dan dapat dipulihkan kapan saja.
          Hapus permanen akan mengosongkan isi catatan, membuang lampirannya, dan tidak
          dapat dibatalkan.
        </p>

        {sampahList.length === 0 ? (
          <div data-testid="trash-empty-state" className="soft-card bg-[var(--sketch-paper)] px-6 py-12 text-center space-y-3">
            <SketchDoodle variant="sampah" className="w-48 h-36 mx-auto animate-sketch-wiggle" />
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
                className="soft-card bg-[var(--accent-pink)] shadow-[var(--elevation-card)] p-4 flex flex-col justify-between gap-3"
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

                <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setKonfirmasiTarget(note)}
                    data-testid={`trash-delete-${note.id}-button`}
                    className="h-10 px-3.5 rounded-full text-error border border-error/50 m3-label-large inline-flex items-center gap-1.5 m3-state"
                  >
                    <MaterialIcon name="delete_forever" className="text-[18px]" />
                    <span>Hapus Permanen</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handlePulihkan(note.id)}
                    data-testid={`trash-restore-${note.id}-button`}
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

      {konfirmasiTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-scrim/30 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-labelledby="sampah-hapus-permanen-judul"
        >
          <div className="sketch-dialog w-full max-w-sm max-h-[90dvh] overflow-y-auto overscroll-contain rounded-3xl bg-[var(--sketch-paper)] text-on-surface p-6 shadow-[var(--elevation-dialog)] space-y-4">
            <div className="flex items-center gap-3">
              <span className="w-11 h-11 rounded-2xl bg-error-container text-on-error-container flex items-center justify-center">
                <MaterialIcon name="warning" />
              </span>
              <h2 id="sampah-hapus-permanen-judul" className="m3-title-large font-semibold">
                Hapus permanen?
              </h2>
            </div>

            <p className="m3-body-medium text-on-surface-variant">
              Catatan{' '}
              <span className="text-on-surface font-medium">
                {konfirmasiTarget.judul.trim() || 'Tanpa judul'}
              </span>{' '}
              akan dibuang permanen: isi catatan dikosongkan, lampiran dipindahkan ke
              sampah Google Drive, dan catatan tidak lagi bisa dipulihkan. Baris data di
              Google Sheets tetap ada dengan penanda status.
            </p>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setKonfirmasiTarget(null)}
                disabled={sedangMemproses}
                data-testid="trash-permanent-delete-cancel-button"
                className="m3-label-large text-on-surface-variant px-4 h-12 rounded-full m3-state disabled:opacity-45"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => void handleHapusPermanen()}
                disabled={sedangMemproses}
                data-testid="trash-permanent-delete-confirm-button"
                className="m3-label-large bg-error text-on-error px-5 h-12 rounded-full m3-state disabled:opacity-45"
              >
                {sedangMemproses ? 'Menghapus…' : 'Hapus Permanen'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
