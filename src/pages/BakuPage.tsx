import { useEffect, useRef, useState } from 'react';
import {
  BakuSprite,
  type BakuSpriteState,
  type BakuSpriteTahap,
} from '../components/BakuSprite';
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
  const [liveTap, setLiveTap] = useState(false);
  const tapTimerRef = useRef<number | null>(null);

  // State pratinjau sementara Tahap 10a (Telur & Bayi + 5 ekspresi)
  const [previewTahap, setPreviewTahap] = useState<BakuSpriteTahap>('bayi');
  const [previewState, setPreviewState] = useState<BakuSpriteState>('idle');
  const [previewRetak, setPreviewRetak] = useState<0 | 1 | 2 | 3>(0);

  useEffect(() => {
    void loadBakuState();
    return () => {
      if (tapTimerRef.current !== null && typeof window !== 'undefined') {
        window.clearTimeout(tapTimerRef.current);
      }
    };
  }, [loadBakuState]);

  const triggerLiveTap = () => {
    setLiveTap(true);
    if (typeof window !== 'undefined') {
      if (tapTimerRef.current !== null) window.clearTimeout(tapTimerRef.current);
      tapTimerRef.current = window.setTimeout(() => setLiveTap(false), 650);
    }
  };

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
  const retakLive: 0 | 1 | 2 | 3 =
    !bakuMulaiPada || persenTelur < 25
      ? 0
      : persenTelur < 55
        ? 1
        : persenTelur < 85
          ? 2
          : 3;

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
            Pendamping membaca &amp; menulis (Pratinjau Tahap 10b)
          </p>
        </div>
      </header>

      <main className="flex-1 w-full max-w-[680px] mx-auto px-4 tablet:px-6 py-5 space-y-4">
        {/* Kartu Status Telur / Tahap */}
        <section
          data-testid="baku-status-card"
          className="soft-card w-full bg-[var(--sketch-paper)] p-5 space-y-4"
        >
          <div className="flex justify-center">
            <button
              type="button"
              onClick={triggerLiveTap}
              aria-label="Baku, pendamping kamu"
              data-testid="baku-live-sprite-button"
              className="rounded-3xl p-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
            >
              <BakuSprite
                tahap={!bakuMulaiPada || !menetas ? 'telur' : tahap}
                state={liveTap ? 'tap' : 'idle'}
                tampilan="scene"
                retak={retakLive}
                size={180}
              />
            </button>
          </div>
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

        {/* Pratinjau Sprite Sementara (Tahap 10b: Seluruh Tahap & 5 Ekspresi) */}
        <section
          data-testid="baku-preview-card"
          className="soft-card bg-[var(--sketch-paper)] p-4 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-[13px] font-extrabold text-on-surface">
                Pratinjau Sprite (Tahap 10b)
              </h3>
              <p className="text-[11px] text-on-surface-variant">
                Bandingkan Telur, Bayi, Anak, Remaja, &amp; Dewasa (mode scene &amp; stiker) dengan acuan
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 tablet:grid-cols-[1fr_auto] gap-3 items-center">
            <div className="rounded-[20px] bg-[var(--sketch-soft)] p-3 flex flex-col items-center justify-center gap-1">
              <BakuSprite
                tahap={previewTahap}
                state={previewState}
                tampilan="scene"
                retak={previewRetak}
                size={200}
              />
              <span className="text-[11px] font-bold text-on-surface-variant">
                Mode scene (200px, tanpa garis putih)
              </span>
            </div>

            <div className="rounded-[20px] bg-[#2D3B63] p-4 flex flex-col items-center justify-center gap-2 min-w-[132px]">
              <BakuSprite
                tahap={previewTahap}
                state={previewState}
                tampilan="stiker"
                retak={previewRetak}
                size={72}
              />
              <span className="text-[11px] font-bold text-white/90 text-center">
                Mode stiker (72px)
              </span>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Pilih tahap pratinjau">
              {(
                [
                  { id: 'telur', label: 'Telur' },
                  { id: 'bayi', label: 'Bayi' },
                  { id: 'anak', label: 'Anak' },
                  { id: 'remaja', label: 'Remaja' },
                  { id: 'dewasa', label: 'Dewasa' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={previewTahap === item.id}
                  onClick={() => setPreviewTahap(item.id)}
                  data-testid={`baku-preview-tahap-${item.id}`}
                  className={`h-8 px-3 rounded-full text-[12px] font-bold transition-colors ${
                    previewTahap === item.id
                      ? 'bg-primary text-on-primary'
                      : 'bg-[var(--sketch-soft)] text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  {item.label}
                </button>
              ))}

              {previewTahap === 'telur' &&
                ([0, 1, 2, 3] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    aria-pressed={previewRetak === r}
                    onClick={() => setPreviewRetak(r)}
                    data-testid={`baku-preview-retak-${r}`}
                    className={`h-8 px-2.5 rounded-full text-[11px] font-bold transition-colors ${
                      previewRetak === r
                        ? 'bg-secondary text-on-secondary'
                        : 'bg-[var(--sketch-soft)] text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    Retak {r}
                  </button>
                ))}
            </div>

            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Pilih ekspresi pratinjau">
              {(['idle', 'tap', 'makan', 'mengantuk', 'kangen'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  aria-pressed={previewState === st}
                  onClick={() => setPreviewState(st)}
                  data-testid={`baku-preview-state-${st}`}
                  className={`h-8 px-3 rounded-full text-[12px] font-bold capitalize transition-colors ${
                    previewState === st
                      ? 'bg-primary text-on-primary'
                      : 'bg-[var(--sketch-soft)] text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>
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
