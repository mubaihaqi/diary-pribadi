import { useEffect, useState } from 'react';
import type { KoleksiItem, WarnaCatatan } from '../db/database';
import { MAX_NAMA_KOLEKSI } from '../db/koleksiRepo';
import { WARNA_OPTIONS, getWarnaOption } from '../config/warna';
import { useVisualViewport } from '../hooks/useVisualViewport';
import { useAppStore } from '../stores/useAppStore';
import { MaterialIcon } from './MaterialIcon';

interface KoleksiDialogProps {
  open: boolean;
  /** Isi untuk mengubah koleksi; `null` untuk membuat koleksi baru. */
  koleksi: KoleksiItem | null;
  onClose: () => void;
  onSaved?: (item: KoleksiItem) => void;
}

/** Bottom sheet kaca untuk membuat, mengubah, atau menghapus koleksi. */
export function KoleksiDialog({ open, koleksi, onClose, onSaved }: KoleksiDialogProps) {
  const simpanKoleksi = useAppStore((s) => s.simpanKoleksi);
  const hapusKoleksi = useAppStore((s) => s.hapusKoleksi);
  const showSnackbar = useAppStore((s) => s.showSnackbar);

  const [nama, setNama] = useState('');
  const [warna, setWarna] = useState<WarnaCatatan>('mint');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { viewportHeight, keyboardHeight, isKeyboardOpen } = useVisualViewport();

  useEffect(() => {
    if (!open) return;
    setNama(koleksi?.nama ?? '');
    setWarna(koleksi?.warna ?? 'mint');
    setError('');
    setConfirmDelete(false);
  }, [open, koleksi]);

  if (!open) return null;

  const handleSave = async () => {
    setBusy(true);
    setError('');
    try {
      const saved = await simpanKoleksi({ id: koleksi?.id, nama, warna });
      showSnackbar(koleksi ? `Koleksi "${saved.nama}" diperbarui.` : `Koleksi "${saved.nama}" dibuat.`);
      onSaved?.(saved);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan koleksi.');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!koleksi) return;
    setBusy(true);
    setError('');
    try {
      await hapusKoleksi(koleksi.id);
      showSnackbar(`Koleksi "${koleksi.nama}" dihapus. Catatannya tetap aman.`);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus koleksi.');
    } finally {
      setBusy(false);
    }
  };

  const dot = getWarnaOption(warna)?.dot ?? '#49b0ac';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="koleksi-dialog-title"
      data-testid="koleksi-dialog"
      style={isKeyboardOpen ? { paddingBottom: keyboardHeight + 8 } : undefined}
      className="fixed inset-0 z-50 flex items-end tablet:items-center justify-center bg-scrim/30 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        style={{ maxHeight: Math.max(240, viewportHeight - 16) }}
        className="glass animate-panel-pop w-full tablet:max-w-sm rounded-t-[32px] tablet:rounded-[32px] p-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] tablet:pb-5 space-y-4 shadow-[var(--elevation-dialog)] overflow-y-auto overscroll-contain"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto w-10 h-1.5 rounded-full bg-on-surface-variant/25 tablet:hidden" aria-hidden="true" />
        <div className="flex items-center justify-between gap-2">
          <h2 id="koleksi-dialog-title" className="text-[19px] font-extrabold text-on-surface">
            {koleksi ? 'Ubah koleksi' : 'Koleksi baru'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            data-testid="koleksi-dialog-close-button"
            className="w-9 h-9 rounded-full bg-[var(--sketch-soft)] flex items-center justify-center"
          >
            <MaterialIcon name="close" className="text-[20px]" />
          </button>
        </div>

        {confirmDelete && koleksi ? (
          <div className="space-y-4" data-testid="koleksi-delete-confirm">
            <p className="m3-body-medium text-on-surface">
              Hapus koleksi <b>{koleksi.nama}</b>? Catatan di dalamnya tidak terhapus, hanya menjadi tanpa koleksi.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                data-testid="koleksi-delete-cancel-button"
                className="h-11 px-5 rounded-full bg-[var(--sketch-soft)] text-on-surface text-[14px] font-bold"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => void handleDelete()}
                disabled={busy}
                data-testid="koleksi-delete-confirm-button"
                className="h-11 px-5 rounded-full bg-error text-on-error text-[14px] font-bold disabled:opacity-50"
              >
                Hapus
              </button>
            </div>
          </div>
        ) : (
          <>
            <label className="block space-y-1.5">
              <span className="text-[12px] font-bold text-on-surface-variant px-1">Nama koleksi</span>
              <span className="h-12 rounded-full bg-[var(--sketch-paper)] shadow-[var(--elevation-card)] pl-4 pr-3 flex items-center gap-2.5">
                <span className="w-3.5 h-3.5 rounded-full shrink-0 transition-colors" style={{ backgroundColor: dot }} />
                <input
                  type="text"
                  value={nama}
                  autoFocus
                  maxLength={MAX_NAMA_KOLEKSI}
                  onFocus={(e) => e.currentTarget.scrollIntoView({ block: 'nearest', behavior: 'smooth' })}
                  onChange={(e) => setNama(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !busy && nama.trim()) void handleSave();
                  }}
                  placeholder="mis. Kuliner, Liburan, Kerja"
                  data-testid="koleksi-name-input"
                  className="flex-1 min-w-0 bg-transparent text-[15px] font-semibold text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none"
                />
                <span className="text-[11px] font-bold text-on-surface-variant tabular-nums">
                  {nama.trim().length}/{MAX_NAMA_KOLEKSI}
                </span>
              </span>
            </label>

            <div className="space-y-2">
              <span className="text-[12px] font-bold text-on-surface-variant px-1">Warna</span>
              <div className="grid grid-cols-8 gap-2" role="radiogroup" aria-label="Warna koleksi">
                {WARNA_OPTIONS.map((opt) => {
                  const active = warna === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      aria-label={opt.label}
                      onClick={() => setWarna(opt.id)}
                      data-testid={`koleksi-color-${opt.id}`}
                      className={`aspect-square rounded-full flex items-center justify-center transition-transform duration-200 ${
                        active ? 'scale-110 ring-2 ring-offset-2 ring-primary ring-offset-[var(--sketch-paper)]' : 'hover:scale-105'
                      }`}
                      style={{ backgroundColor: opt.dot }}
                    >
                      {active && <MaterialIcon name="check" className="text-[16px] text-white drop-shadow" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {error && (
              <p role="alert" data-testid="koleksi-dialog-error" className="rounded-2xl bg-error-container text-on-error-container px-4 py-2 m3-body-medium">
                {error}
              </p>
            )}

            <div className="flex items-center justify-between gap-2 pt-1">
              {koleksi ? (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  data-testid="koleksi-delete-button"
                  className="h-11 px-4 rounded-full text-error text-[14px] font-bold inline-flex items-center gap-1.5 hover:bg-error-container"
                >
                  <MaterialIcon name="delete" className="text-[18px]" />
                  Hapus
                </button>
              ) : (
                <span />
              )}
              <button
                type="button"
                onClick={() => void handleSave()}
                disabled={busy || !nama.trim()}
                data-testid="koleksi-save-button"
                className="h-11 px-6 rounded-full bg-primary text-on-primary text-[14px] inline-flex items-center gap-1.5 shadow-[var(--elevation-fab)] disabled:opacity-45"
              >
                <MaterialIcon name="check" className="text-[18px]" />
                {koleksi ? 'Simpan' : 'Buat koleksi'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
