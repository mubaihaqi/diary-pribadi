import { MaterialIcon } from './MaterialIcon';

export function LoadingScreen() {
  return (
    <main
      className="min-h-dvh w-full bg-surface text-on-surface flex flex-col items-center justify-center px-6 py-10"
      aria-busy="true"
      aria-label="Memuat Diary Pribadi"
    >
      <div className="w-full max-w-sm flex flex-col items-center gap-6">
        <div
          style={{ background: 'var(--md-hero-gradient)', color: 'var(--md-primary)' }}
          className="w-20 h-20 rounded-3xl flex items-center justify-center shadow-[var(--elevation-card)]"
        >
          <MaterialIcon name="menu_book" filled className="text-[36px]" />
        </div>

        <div className="text-center space-y-1">
          <h1 className="text-[22px] leading-[28px] font-semibold text-on-surface">Diary Pribadi</h1>
          <p className="m3-body-medium text-on-surface-variant">Menyiapkan ruang catatanmu…</p>
        </div>

        <div className="w-full space-y-3 pt-2" aria-hidden="true">
          <div className="h-20 w-full rounded-3xl bg-surface-container-highest/65 animate-pulse" />
          <div className="grid grid-cols-2 gap-3">
            <div className="h-24 rounded-3xl bg-surface-container-highest/65 animate-pulse" />
            <div className="h-24 rounded-3xl bg-surface-container-highest/65 animate-pulse" />
          </div>
        </div>
      </div>
    </main>
  );
}
