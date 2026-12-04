import { useAppStore } from '../stores/useAppStore';
import { getWarnaOption } from '../config/warna';
import { resolveKoleksiId } from '../db/koleksiRepo';
import { formatTanggalCatatan } from '../utils/tanggal';
import { MaterialIcon } from '../components/MaterialIcon';
import { MoodSticker } from '../components/MoodSticker';
import { SketchDoodle } from '../components/SketchDoodle';

export function ArsipPage() {
  const arsipList = useAppStore((s) => s.arsipList);
  const koleksiList = useAppStore((s) => s.koleksiList);
  const closeSubScreen = useAppStore((s) => s.closeSubScreen);
  const openExistingCatatan = useAppStore((s) => s.openExistingCatatan);
  const unarchiveCatatan = useAppStore((s) => s.unarchiveCatatan);
  const trashCatatan = useAppStore((s) => s.trashCatatan);

  return (
    <div className="sketch-page min-h-dvh w-full max-w-full overflow-x-clip text-on-surface flex flex-col">
      <header className="glass !border-x-0 !border-t-0 sticky top-0 z-20 h-16 w-full px-3 tablet:px-4 flex items-center gap-3">
        <button
          type="button"
          onClick={closeSubScreen}
          aria-label="Kembali"
          data-testid="archive-back-button"
          className="w-11 h-11 rounded-full bg-[var(--sketch-paper)] shadow-[var(--elevation-card)] flex items-center justify-center text-on-surface active:scale-95 transition-transform"
        >
          <MaterialIcon name="arrow_back" />
        </button>
        <div className="min-w-0 flex-1 flex items-center gap-2">
          <h1 className="text-[20px] font-extrabold text-on-surface">Arsip</h1>
          {arsipList.length > 0 && (
            <span className="h-6 px-2.5 rounded-full bg-primary-container text-on-primary-container text-[12px] font-bold inline-flex items-center">
              {arsipList.length}
            </span>
          )}
        </div>
      </header>

      <main className="flex-1 w-full max-w-[1040px] mx-auto px-4 tablet:px-6 py-5 space-y-4">
        <p className="m3-body-medium text-on-surface-variant">
          Catatan yang diarsipkan disimpan rapi di sini agar Beranda tetap lapang, dan tetap
          tersinkron ke Google Sheets.
        </p>

        {arsipList.length === 0 ? (
          <div
            data-testid="archive-empty-state"
            className="soft-card bg-[var(--sketch-paper)] px-6 py-12 text-center space-y-3"
          >
            <SketchDoodle variant="catatan" className="w-44 h-32 mx-auto animate-sketch-wiggle" />
            <p className="m3-title-medium text-on-surface">Belum ada catatan diarsipkan</p>
            <p className="m3-body-medium text-on-surface-variant">
              Gunakan opsi Pilih Beberapa di Beranda untuk mengarsipkan catatan kapan saja.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 tablet:grid-cols-2 desktop:grid-cols-3 gap-3.5">
            {arsipList.map((note) => {
              const activeTagId = resolveKoleksiId(note);
              const tag = activeTagId ? koleksiList.find((k) => k.id === activeTagId) : undefined;
              const tagOption = tag ? getWarnaOption(tag.warna) : undefined;

              return (
                <article
                  key={note.id}
                  data-testid={`archive-card-${note.id}`}
                  style={{
                    backgroundColor: 'var(--glass-card-bg)',
                    border: tagOption
                      ? `2px solid ${tagOption.dot}`
                      : '1px solid var(--glass-border)',
                  }}
                  className="soft-card backdrop-blur-md p-4 flex flex-col justify-between gap-3"
                >
                  <button
                    type="button"
                    onClick={() => openExistingCatatan(note.id)}
                    className="w-full text-left space-y-2 focus:outline-none"
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="m3-label-medium text-on-surface-variant">
                        {formatTanggalCatatan(note.tanggal)}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        {note.mood && <MoodSticker mood={note.mood} className="w-6 h-6" />}
                        {tag && tagOption && (
                          <span
                            style={{ backgroundColor: tagOption.dot, color: tagOption.onDot }}
                            className="h-6 px-2.5 rounded-full text-[11px] font-bold inline-flex items-center"
                          >
                            {tag.nama}
                          </span>
                        )}
                      </span>
                    </div>
                    <h2 className="text-[16px] leading-[21px] font-extrabold text-on-surface line-clamp-2">
                      {note.judul.trim() || 'Tanpa judul'}
                    </h2>
                    <p className="m3-body-medium text-on-surface-variant line-clamp-3">
                      {note.teksPolos.replace(/\s+/g, ' ').trim() || 'Belum ada isi teks'}
                    </p>
                  </button>

                  <div className="flex flex-wrap items-center justify-end gap-2 pt-1 border-t border-[var(--md-outline-variant)]">
                    <button
                      type="button"
                      onClick={() => void trashCatatan(note.id)}
                      data-testid={`archive-trash-${note.id}-button`}
                      className="h-9 px-3.5 rounded-full bg-error-container text-on-error-container text-[12px] font-bold inline-flex items-center gap-1.5 m3-state"
                    >
                      <MaterialIcon name="delete_outline" className="text-[17px]" />
                      <span>Hapus</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void unarchiveCatatan(note.id)}
                      data-testid={`archive-restore-${note.id}-button`}
                      className="h-9 px-3.5 rounded-full bg-primary text-on-primary text-[12px] font-bold inline-flex items-center gap-1.5 m3-state"
                    >
                      <MaterialIcon name="unarchive" className="text-[17px]" />
                      <span>Keluarkan</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
