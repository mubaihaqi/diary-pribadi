import { MaterialIcon } from './MaterialIcon';

export function LoadingScreen() {
  return (
    <main
      className="min-h-dvh bg-surface text-on-surface flex flex-col items-center justify-center px-6 py-10"
      aria-busy="true"
      aria-label="Memuat Diary Pribadi"
    >
      <div className="w-full max-w-sm flex flex-col items-center gap-6">
        <div className="w-16 h-16 rounded-lg bg-primary-container text-on-primary-container flex items-center justify-center">
          <MaterialIcon name="menu_book" filled className="text-[32px]" />
        </div>

        <div className="text-center space-y-1">
          <h1 className="m3-title-large text-on-surface">Diary Pribadi</h1>
          <p className="m3-body-medium text-on-surface-variant">Menyiapkan ruang catatanmu…</p>
        </div>

        {/* Skeleton bertint sesuai DESAIN.md */}
        <div className="w-full space-y-3 pt-2" aria-hidden="true">
          <div className="h-20 w-full rounded-md bg-surface-container-high animate-pulse" />
          <div className="grid grid-cols-2 gap-3">
            <div className="h-24 rounded-md bg-surface-container-high animate-pulse" />
            <div className="h-24 rounded-md bg-surface-container-high animate-pulse" />
          </div>
        </div>
      </div>
    </main>
  );
}
