import { useEffect, useState } from 'react';
import { MaterialIcon } from '../components/MaterialIcon';
import { BAKU_KONFIG, type TahapBaku } from '../config/bakuKonfig';
import { useAppStore } from '../stores/useAppStore';
import {
  bisaBeriMakan,
  bisaMulaiTelur,
  persediaan as hitungPersediaan,
  sisaWaktuMenetasMs,
  sudahMenetas as cekSudahMenetas,
  tahapDari,
  totalDapat as hitungTotalDapat,
  totalMakanAman,
} from '../utils/bakuLogika';

const LABEL_TAHAP: Record<TahapBaku, string> = {
  bayi: 'Bayi',
  anak: 'Anak',
  remaja: 'Remaja',
  dewasa: 'Dewasa',
};

function formatHitungMundur(ms: number): string {
  const totalDetik = Math.max(0, Math.ceil(ms / 1000));
  const jam = Math.floor(totalDetik / 3600);
  const menit = Math.floor((totalDetik % 3600) / 60);
  const detik = totalDetik % 60;
  return `${String(jam).padStart(2, '0')}:${String(menit).padStart(2, '0')}:${String(detik).padStart(2, '0')}`;
}

function targetBerikutnya(tahap: TahapBaku): number | null {
  switch (tahap) {
    case 'bayi':
      return BAKU_KONFIG.ambangTahap.anak;
    case 'anak':
      return BAKU_KONFIG.ambangTahap.remaja;
    case 'remaja':
      return BAKU_KONFIG.ambangTahap.dewasa;
    default:
      return null;
  }
}

export function BakuPage() {
  const closeSubScreen = useAppStore((s) => s.closeSubScreen);
  const bakuPoinList = useAppStore((s) => s.bakuPoinList);
  const bakuMulaiPada = useAppStore((s) => s.bakuMulaiPada);
  const isBakuBusy = useAppStore((s) => s.isBakuBusy);
  const isOnline = useAppStore((s) => s.isOnline);
  const googleConnected = useAppStore((s) => s.googleConnected);
  const syncStatus = useAppStore((s) => s.syncStatus);
  const outboxCount = useAppStore((s) => s.outboxCount);
  const mulaiTelurBaku = useAppStore((s) => s.mulaiTelurBaku);
  const beriMakanBaku = useAppStore((s) => s.beriMakanBaku);
  const loadBakuState = useAppStore((s) => s.loadBakuState);

  const [nowMs, setNowMs] = useState(() => Date.now());
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    void loadBakuState();
  }, [loadBakuState]);

  const menetas = cekSudahMenetas(bakuMulaiPada, nowMs);
  const sisaMs = sisaWaktuMenetasMs(bakuMulaiPada, nowMs);

  useEffect(() => {
    if (!bakuMulaiPada || menetas || typeof window === 'undefined') return undefined;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [bakuMulaiPada, menetas]);

  const cookies = hitungPersediaan(bakuPoinList);
  const totalDiterima = hitungTotalDapat(bakuPoinList);
  const totalDimakan = totalMakanAman(bakuPoinList);
  const tahap = tahapDari(totalDimakan);
  const nextTarget = targetBerikutnya(tahap);

  const tersinkron = syncStatus === 'tersinkron' && outboxCount === 0;
  const cekMulai = bisaMulaiTelur({
    online: isOnline,
    google: googleConnected,
    tersinkron,
    mulaiPada: bakuMulaiPada,
  });
  const cekMakan = bisaBeriMakan({
    online: isOnline,
    google: googleConnected,
    tersinkron,
    persediaan: cookies,
  });

  const handleMulai = async () => {
    setFeedback(null);
    const res = await mulaiTelurBaku();
    setNowMs(Date.now());
    setFeedback({ ok: res.ok, text: res.message });
  };

  const handleBeriMakan = async () => {
    setFeedback(null);
    const res = await beriMakanBaku();
    setFeedback({ ok: res.ok, text: res.message });
  };

  const totalJamMs = BAKU_KONFIG.jamMenetas * 3_600_000;
  const persenTelur = bakuMulaiPada
    ? Math.min(100, Math.max(0, Math.round(((totalJamMs - sisaMs) / totalJamMs) * 100)))
    : 0;

  return (
    <div className="sketch-page min-h-dvh w-full max-w-full overflow-x-clip text-on-surface flex flex-col">
      <header className="glass !border-x-0 !border-t-0 sticky top-0 z-20 h-16 w-full px-3 tablet:px-4 flex items-center gap-3">
        <button
          type="button"
          onClick={closeSubScreen}
          aria-label="Kembali"
          data-testid="baku-back-button"
          className="w-11 h-11 rounded-full bg-[var(--sketch-paper)] shadow-[var(--elevation-card)] flex items-center justify-center text-on-surface active:scale-95 transition-transform"
        >
          <MaterialIcon name="arrow_back" />
        </button>
        <div className="min-w-0 flex-1">
          <h1 className="text-[20px] font-extrabold text-on-surface truncate">Baku</h1>
          <p className="text-[11px] font-semibold text-on-surface-variant">
            Pendamping membaca &amp; menulis (tampilan teks sementara)
          </p>
        </div>
      </header>

      <main className="flex-1 w-full max-w-[680px] mx-auto px-4 tablet:px-6 py-5 space-y-4">
        {/* Kartu Status Telur / Tahap */}
        <section
          data-testid="baku-status-card"
          className="soft-card w-full bg-[var(--sketch-paper)] p-5 space-y-4"
        >
          {!bakuMulaiPada ? (
            <>
              <div className="space-y-1">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--accent-yellow-soft)] text-on-surface text-[12px] font-bold">
                  <MaterialIcon name="egg" className="text-[16px]" />
                  <span>Telur belum dimulai</span>
                </span>
                <h2 className="text-[18px] font-extrabold text-on-surface pt-1">
                  Siap memulai perjalanan bersama Baku?
                </h2>
                <p className="m3-body-medium text-on-surface-variant">
                  Setelah menekan Mulai, telur akan menetas dalam {BAKU_KONFIG.jamMenetas} jam.
                  Cookies dari catatanmu tetap aman tersimpan di persediaan.
                </p>
              </div>

              <button
                type="button"
                disabled={!cekMulai.boleh || isBakuBusy}
                onClick={() => void handleMulai()}
                data-testid="baku-mulai-button"
                className="w-full h-12 px-5 rounded-full bg-primary text-on-primary text-[14px] font-bold inline-flex items-center justify-center gap-2 shadow-[var(--elevation-fab)] m3-state disabled:opacity-45 disabled:shadow-none"
              >
                <MaterialIcon name="play_arrow" className="text-[20px]" />
                <span>{isBakuBusy ? 'Memulai…' : 'Mulai'}</span>
              </button>

              {!cekMulai.boleh && cekMulai.alasan && (
                <p
                  data-testid="baku-mulai-lock-reason"
                  className="text-[12px] text-on-surface-variant text-center"
                >
                  {cekMulai.alasan}
                </p>
              )}
            </>
          ) : !menetas ? (
            <>
              <div className="flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--accent-mint)] text-[var(--md-on-primary-container)] text-[12px] font-bold">
                  <MaterialIcon name="egg_alt" className="text-[16px]" />
                  <span>Telur sedang mengeram</span>
                </span>
                <span className="text-[12px] font-bold tabular-nums text-on-surface-variant">
                  {persenTelur}%
                </span>
              </div>

              <div className="space-y-1.5">
                <p
                  data-testid="baku-countdown"
                  className="text-[28px] leading-tight font-extrabold tabular-nums text-on-surface"
                >
                  {formatHitungMundur(sisaMs)}
                </p>
                <p className="text-[12px] text-on-surface-variant">
                  Sisa waktu hingga menetas ({BAKU_KONFIG.jamMenetas} jam sejak Mulai)
                </p>
                <div className="w-full h-2.5 rounded-full bg-[var(--sketch-soft)] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-primary transition-all duration-300"
                    style={{ width: `${persenTelur}%` }}
                  />
                </div>
              </div>
            </>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span
                  data-testid="baku-tahap-badge"
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary-container text-on-primary-container text-[12px] font-bold"
                >
                  <MaterialIcon name="pets" className="text-[16px]" />
                  <span>Tahap {LABEL_TAHAP[tahap]}</span>
                </span>
                {nextTarget !== null && (
                  <span className="text-[12px] font-bold tabular-nums text-on-surface-variant">
                    {totalDimakan} / {nextTarget} poin
                  </span>
                )}
              </div>
              <p className="m3-body-medium text-on-surface-variant">
                {nextTarget !== null
                  ? `Beri makan cookies untuk tumbuh ke tahap berikutnya (${nextTarget - totalDimakan} poin lagi).`
                  : 'Baku sudah mencapai tahap Dewasa!'}
              </p>
            </div>
          )}
        </section>

        {/* Ringkasan Persediaan & Total Dimakan */}
        <div className="grid grid-cols-2 gap-3">
          <section className="soft-card bg-[var(--sketch-paper)] p-4 space-y-1">
            <p className="text-[12px] font-bold text-on-surface-variant">Persediaan cookies</p>
            <p
              data-testid="baku-persediaan-value"
              className="text-[26px] font-extrabold tabular-nums text-on-surface"
            >
              {cookies}
            </p>
            <p className="text-[11px] text-on-surface-variant">Total diterima: {totalDiterima}</p>
          </section>

          <section className="soft-card bg-[var(--sketch-paper)] p-4 space-y-1">
            <p className="text-[12px] font-bold text-on-surface-variant">Total dimakan</p>
            <p
              data-testid="baku-total-makan-value"
              className="text-[26px] font-extrabold tabular-nums text-on-surface"
            >
              {totalDimakan}
            </p>
            <p className="text-[11px] text-on-surface-variant">
              Tahap: {bakuMulaiPada && !menetas ? 'Telur' : LABEL_TAHAP[tahap]}
            </p>
          </section>
        </div>

        {/* Kartu Aksi Beri Makan */}
        <section className="soft-card bg-[var(--sketch-paper)] p-4 space-y-2.5">
          <button
            type="button"
            disabled={!cekMakan.boleh || isBakuBusy}
            onClick={() => void handleBeriMakan()}
            data-testid="baku-beri-makan-button"
            className="w-full h-12 px-5 rounded-full bg-primary text-on-primary text-[14px] font-bold inline-flex items-center justify-center gap-2 shadow-[var(--elevation-fab)] m3-state disabled:opacity-45 disabled:shadow-none"
          >
            <MaterialIcon name="cookie" className="text-[20px]" />
            <span>
              {isBakuBusy
                ? 'Menyuapi Baku…'
                : cookies > 0
                  ? `Beri Makan (${cookies} cookies)`
                  : 'Beri Makan'}
            </span>
          </button>

          {!cekMakan.boleh && cekMakan.alasan && (
            <p
              data-testid="baku-makan-lock-reason"
              className="text-[12px] text-on-surface-variant text-center"
            >
              {cekMakan.alasan}
            </p>
          )}

          {feedback && (
            <p
              role="status"
              data-testid="baku-feedback"
              className={`text-[12px] font-semibold text-center ${
                feedback.ok ? 'text-primary' : 'text-error'
              }`}
            >
              {feedback.text}
            </p>
          )}
        </section>

        {/* Buku Poin (riwayat ringkas) */}
        <section className="soft-card bg-[var(--sketch-paper)] p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[13px] font-extrabold text-on-surface">Buku Poin</h3>
            <span className="text-[11px] font-semibold text-on-surface-variant">
              {bakuPoinList.length} entri
            </span>
          </div>

          {bakuPoinList.length === 0 ? (
            <p className="text-[12px] text-on-surface-variant">
              Belum ada poin. Simpan catatan minimal {BAKU_KONFIG.minKataCatatan} kata untuk
              mendapatkan +{BAKU_KONFIG.poinCatatanDasar} cookies (batas{' '}
              {BAKU_KONFIG.batasHarianCatatan}/hari).
            </p>
          ) : (
            <ul className="divide-y divide-[var(--md-outline-variant)]">
              {[...bakuPoinList]
                .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
                .slice(0, 12)
                .map((row) => (
                  <li
                    key={row.id}
                    className="py-2 flex items-center justify-between gap-3 text-[12px]"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-on-surface truncate">
                        {row.jenis === 'makan'
                          ? 'Beri Makan Baku'
                          : row.sumber === 'catatan'
                            ? 'Catatan disimpan'
                            : row.sumber}
                      </p>
                      <p className="text-[11px] text-on-surface-variant">{row.tanggal}</p>
                    </div>
                    <span
                      className={`font-extrabold tabular-nums shrink-0 ${
                        row.jenis === 'makan' ? 'text-secondary' : 'text-primary'
                      }`}
                    >
                      {row.jenis === 'makan' ? `−${row.poin}` : `+${row.poin}`}
                    </span>
                  </li>
                ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}
