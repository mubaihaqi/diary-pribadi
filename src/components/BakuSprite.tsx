import { useId } from 'react';
import type { TahapBaku } from '../config/bakuKonfig';

export type BakuSpriteTahap = 'telur' | TahapBaku;
export type BakuSpriteState = 'idle' | 'tap' | 'makan' | 'mengantuk' | 'kangen';
export type BakuSpriteTampilan = 'stiker' | 'scene';

export interface BakuSpriteProps {
  tahap: BakuSpriteTahap;
  state?: BakuSpriteState;
  tampilan?: BakuSpriteTampilan;
  retak?: 0 | 1 | 2 | 3;
  size?: number;
  className?: string;
  label?: string;
}

const EGG_PATH =
  'M80 24 C104 24 122 57 122 93 C122 122 104 139 80 139 C56 139 38 122 38 93 C38 57 56 24 80 24 Z';

const SHADOW_RX: Record<BakuSpriteTahap, number> = {
  telur: 31,
  bayi: 41,
  anak: 43,
  remaja: 46,
  dewasa: 49,
};

export function BakuSprite({
  tahap,
  state = 'idle',
  tampilan = 'stiker',
  retak = 0,
  size,
  className = '',
  label = 'Baku, pendamping kamu',
}: BakuSpriteProps) {
  const uid = useId().replace(/:/g, '');
  const eggClipId = `baku-egg-clip-${uid}`;
  const resolvedSize = size ?? (tampilan === 'stiker' ? 72 : 200);

  return (
    <div
      role="img"
      aria-label={label}
      data-testid="baku-sprite"
      data-tahap={tahap}
      data-state={state}
      data-tampilan={tampilan}
      data-retak={tahap === 'telur' ? retak : undefined}
      style={{ width: resolvedSize, height: resolvedSize }}
      className={`baku-sprite-wrap relative inline-flex items-center justify-center shrink-0 select-none ${className}`}
    >
      <svg
        viewBox="-8 -10 176 176"
        width={resolvedSize}
        height={resolvedSize}
        className="w-full h-full overflow-visible"
        aria-hidden="true"
      >
        {tampilan === 'scene' && (
          <g data-part="bayangan">
            <ellipse
              cx={tahap === 'bayi' || tahap === 'telur' ? 80 : 83}
              cy="143"
              rx={SHADOW_RX[tahap]}
              ry="7.5"
              fill="rgb(39 50 75 / 0.14)"
            />
          </g>
        )}

        <g className="baku-sticker-target">
          {tahap === 'telur' ? (
            <g data-part="telur" className="baku-anim-breath baku-anim-egg-wobble">
              <defs>
                <clipPath id={eggClipId}>
                  <path d={EGG_PATH} />
                </clipPath>
              </defs>

              <path d={EGG_PATH} fill="var(--baku-telur)" />

              <g data-part="telur-bintik" clipPath={`url(#${eggClipId})`}>
                <path
                  d="M44 123 Q80 143 117 110 C123 125 107 142 80 142 C56 142 41 132 44 123 Z"
                  fill="var(--baku-telur-bintik)"
                  opacity="0.22"
                />
                <ellipse cx="97" cy="36" rx="10" ry="7.5" transform="rotate(14 97 36)" fill="var(--baku-telur-bintik)" />
                <ellipse cx="53" cy="65" rx="9" ry="12" transform="rotate(-14 53 65)" fill="var(--baku-telur-bintik)" />
                <circle cx="84" cy="73" r="5.5" fill="var(--baku-telur-bintik)" />
                <ellipse cx="109" cy="95" rx="10.5" ry="13.5" transform="rotate(10 109 95)" fill="var(--baku-telur-bintik)" />
                <ellipse cx="43" cy="103" rx="6" ry="9" fill="var(--baku-telur-bintik)" />
                <ellipse cx="66" cy="126" rx="11.5" ry="8" transform="rotate(-6 66 126)" fill="var(--baku-telur-bintik)" />
              </g>

              {retak > 0 && (
                <g
                  data-part="telur-retak"
                  fill="none"
                  stroke="var(--baku-telur-garis)"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  {retak >= 1 && <path d="M62 41 L70 49 L64 57 L74 64" />}
                  {retak >= 2 && <path d="M113 69 L101 75 L106 83 L95 88" />}
                  {retak >= 3 && (
                    <>
                      <path d="M74 64 L83 71 L78 81 L91 88 L85 97" />
                      <path d="M83 71 L92 67" />
                    </>
                  )}
                </g>
              )}

              <path
                d={EGG_PATH}
                fill="none"
                stroke="var(--baku-telur-garis)"
                strokeWidth="3.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>
          ) : tahap === 'bayi' ? (
            <BayiModular state={state} />
          ) : tahap === 'anak' ? (
            <AnakModular state={state} />
          ) : tahap === 'remaja' ? (
            <RemajaModular state={state} />
          ) : (
            <DewasaModular state={state} />
          )}
        </g>
      </svg>
    </div>
  );
}

/* --- Komponen ekspresi modular dipakai bersama di seluruh tahap --- */

function MataModular({
  state,
  lx,
  ly,
  rx,
  ry,
  radius = 5,
}: {
  state: BakuSpriteState;
  lx: number;
  ly: number;
  rx: number;
  ry: number;
  radius?: number;
}) {
  const arcHalf = Math.max(4.8, radius + 0.8);
  const sparkR = radius + 0.6;
  const sparkArm = radius * 0.9;
  const sparkInner = radius * 0.24;

  const renderSparkEye = (cx: number, cy: number) => (
    <>
      <circle cx={cx} cy={cy} r={sparkR} fill="var(--baku-mata)" />
      <path
        d={`M${cx} ${cy - sparkArm} L${cx + sparkInner} ${cy - sparkInner} L${cx + sparkArm} ${cy} L${cx + sparkInner} ${cy + sparkInner} L${cx} ${cy + sparkArm} L${cx - sparkInner} ${cy + sparkInner} L${cx - sparkArm} ${cy} L${cx - sparkInner} ${cy - sparkInner} Z`}
        fill="var(--baku-garis)"
      />
      <circle cx={cx + radius * 0.6} cy={cy + radius * 0.55} r="1" fill="var(--baku-garis)" />
    </>
  );

  return (
    <g data-part="mata" className={state === 'idle' ? 'baku-anim-blink' : undefined}>
      {state === 'idle' && (
        <>
          <circle cx={lx} cy={ly} r={radius} fill="var(--baku-mata)" />
          <circle cx={lx + radius * 0.34} cy={ly - radius * 0.36} r={Math.max(1.4, radius * 0.34)} fill="var(--baku-garis)" />
          <circle cx={rx} cy={ry} r={radius} fill="var(--baku-mata)" />
          <circle cx={rx + radius * 0.34} cy={ry - radius * 0.36} r={Math.max(1.4, radius * 0.34)} fill="var(--baku-garis)" />
        </>
      )}

      {(state === 'tap' || state === 'makan') && (
        <g
          fill="none"
          stroke="var(--baku-mata)"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d={`M${lx - arcHalf} ${ly + 2} Q${lx} ${ly - 7} ${lx + arcHalf} ${ly + 2}`} />
          <path d={`M${rx - arcHalf} ${ry + 2} Q${rx} ${ry - 7} ${rx + arcHalf} ${ry + 2}`} />
        </g>
      )}

      {state === 'mengantuk' && (
        <g fill="none" stroke="var(--baku-mata)" strokeWidth="3" strokeLinecap="round">
          <path d={`M${lx - arcHalf} ${ly + 2} Q${lx} ${ly + 8} ${lx + arcHalf} ${ly + 2}`} />
          <path d={`M${rx - arcHalf} ${ry + 2} Q${rx} ${ry + 8} ${rx + arcHalf} ${ry + 2}`} />
        </g>
      )}

      {state === 'kangen' && (
        <>
          {renderSparkEye(lx, ly)}
          {renderSparkEye(rx, ry)}
        </>
      )}
    </g>
  );
}

function MulutModular({
  state,
  cx,
  cy,
}: {
  state: BakuSpriteState;
  cx: number;
  cy: number;
}) {
  return (
    <g data-part="mulut">
      {state === 'idle' && (
        <path
          d={`M${cx - 6} ${cy} Q${cx - 3} ${cy + 3.5} ${cx} ${cy} Q${cx + 3} ${cy + 3.5} ${cx + 6} ${cy}`}
          fill="none"
          stroke="var(--baku-mata)"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}

      {(state === 'tap' || state === 'kangen') && (
        <>
          <path
            d={`M${cx - 6.5} ${cy - 0.5} Q${cx} ${cy + 1.5} ${cx + 6.5} ${cy - 0.5} C${cx + 6.5} ${cy + 7.5} ${cx + 3.5} ${cy + 9.5} ${cx} ${cy + 9.5} C${cx - 3.5} ${cy + 9.5} ${cx - 6.5} ${cy + 7.5} ${cx - 6.5} ${cy - 0.5} Z`}
            fill="var(--baku-mata)"
          />
          <path
            d={`M${cx - 4} ${cy + 5.6} Q${cx} ${cy + 3.5} ${cx + 4} ${cy + 5.6} C${cx + 3.2} ${cy + 8.4} ${cx + 1.6} ${cy + 9} ${cx} ${cy + 9} C${cx - 1.6} ${cy + 9} ${cx - 3.2} ${cy + 8.4} ${cx - 4} ${cy + 5.6} Z`}
            fill="var(--baku-pipi)"
          />
        </>
      )}

      {state === 'mengantuk' && (
        <path
          d={`M${cx - 3.5} ${cy + 1.5} Q${cx} ${cy + 4} ${cx + 3.5} ${cy + 1.5}`}
          fill="none"
          stroke="var(--baku-mata)"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      )}
    </g>
  );
}

function CookieModular({ cx, cy, r = 13 }: { cx: number; cy: number; r?: number }) {
  return (
    <g data-part="cookie">
      <circle
        cx={cx}
        cy={cy}
        r={r}
        fill="var(--baku-cookie)"
        stroke="var(--baku-cookie-coklat)"
        strokeWidth="2.4"
      />
      <circle cx={cx - r * 0.36} cy={cy - r * 0.36} r="1.9" fill="var(--baku-cookie-coklat)" />
      <circle cx={cx + r * 0.33} cy={cy - r * 0.42} r="1.7" fill="var(--baku-cookie-coklat)" />
      <circle cx={cx} cy={cy + r * 0.08} r="2.1" fill="var(--baku-cookie-coklat)" />
      <circle cx={cx - r * 0.45} cy={cy + r * 0.3} r="1.6" fill="var(--baku-cookie-coklat)" />
      <circle cx={cx + r * 0.42} cy={cy + r * 0.36} r="1.9" fill="var(--baku-cookie-coklat)" />
      <circle cx={cx - r - 6} cy={cy - 3} r="1.6" fill="var(--baku-cookie-coklat)" opacity="0.85" />
      <circle cx={cx - r - 3} cy={cy + 4} r="1.2" fill="var(--baku-cookie)" />
    </g>
  );
}

function KilauModular({ x, y }: { x: number; y: number }) {
  return (
    <g data-part="kilau" transform={`translate(${x}, ${y})`}>
      <g
        className="baku-anim-sparkle"
        stroke="var(--baku-cookie)"
        strokeWidth="3.2"
        strokeLinecap="round"
      >
        <path d="M0 -10 L-8 -15" />
        <path d="M-1 0 L-11 0" />
        <path d="M0 10 L-8 15" />
      </g>
    </g>
  );
}

function ZzModular({ x, y }: { x: number; y: number }) {
  return (
    <g data-part="zz" transform={`translate(${x}, ${y})`}>
      <g
        className="baku-anim-zz"
        fill="none"
        stroke="var(--baku-badan)"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M0 23 L7 23 L0 30 L7 30" />
        <path d="M9 12 L18 12 L9 21 L18 21" />
        <path d="M19 0 L30 0 L19 11 L30 11" />
      </g>
    </g>
  );
}

/**
 * Kepala menghadap 3/4 ke kiri untuk tahap Anak, Remaja, dan Dewasa.
 * Grup luar mengikat posisi statis (translate/scale); grup dalam menjalankan animasi CSS
 * agar animasi CSS tidak menimpa atribut transform SVG.
 */
function KepalaTigaPerempat({
  state,
  scale = 1,
  ty,
  tx,
}: {
  state: BakuSpriteState;
  scale?: number;
  tx: number;
  ty: number;
}) {
  const isEating = state === 'makan';
  const isSleepy = state === 'mengantuk';

  return (
    <g data-part="kepala" transform={`translate(${tx}, ${ty}) scale(${scale})`}>
      <g className={isSleepy ? 'baku-anim-sleep' : 'baku-anim-head'}>
      {/* Telinga bulat kiri & kanan */}
      <g data-part="telinga">
        <circle
          cx="-24"
          cy="-24"
          r="11"
          fill="var(--baku-badan)"
          stroke="var(--baku-garis-tubuh)"
          strokeWidth="3.1"
        />
        <circle cx="-23" cy="-23" r="6.2" fill="var(--baku-perut)" />

        <circle
          cx="25"
          cy="-23"
          r="11.5"
          fill="var(--baku-badan)"
          stroke="var(--baku-garis-tubuh)"
          strokeWidth="3.1"
        />
        <circle cx="24" cy="-22" r="6.5" fill="var(--baku-perut)" />
      </g>

      {/* Siluet kepala chubby menghadap 3/4 kiri */}
      <path
        d="M0 -30 C23 -30 39 -15 39 5 C39 23 23 30 0 30 C-23 30 -38 22 -38 5 C-38 -15 -22 -30 0 -30 Z"
        fill="var(--baku-badan)"
        stroke="var(--baku-garis-tubuh)"
        strokeWidth="3.2"
        strokeLinejoin="round"
      />

      {/* Pipi merah muda */}
      <g data-part="pipi">
        <ellipse
          cx="-27"
          cy={isEating ? 10 : 11}
          rx={isEating ? 8.5 : 7}
          ry={isEating ? 6.5 : 5.5}
          fill="var(--baku-pipi)"
          opacity={isSleepy ? 0.85 : 1}
        />
        <ellipse
          cx="15"
          cy={isEating ? 11 : 12}
          rx={isEating ? 9 : 7.5}
          ry={isEating ? 7 : 5.8}
          fill="var(--baku-pipi)"
          opacity={isSleepy ? 0.85 : 1}
        />
      </g>

      <MataModular
        state={state}
        lx={-22}
        ly={-2}
        rx={9}
        ry={-1}
        radius={4.6}
      />

      {/* Moncong pendek biru gelap agak ke kiri */}
      <g data-part="moncong">
        <ellipse
          cx="-9"
          cy={isSleepy ? 10 : 7.5}
          rx="14.5"
          ry="10.2"
          fill="var(--baku-badan-gelap)"
        />
        <path
          d={`M-19 ${isSleepy ? 4.5 : 2} Q-9 ${isSleepy ? 1 : -1.5} 1 ${isSleepy ? 4.5 : 2}`}
          fill="none"
          stroke="var(--baku-garis)"
          strokeWidth="1.3"
          strokeLinecap="round"
          opacity="0.24"
        />
        <ellipse
          cx="-14"
          cy={isSleepy ? 9 : 6.5}
          rx="1.7"
          ry="2.4"
          transform={`rotate(-8 -14 ${isSleepy ? 9 : 6.5})`}
          fill="var(--baku-mata)"
        />
        <ellipse
          cx="-4"
          cy={isSleepy ? 9 : 6.5}
          rx="1.7"
          ry="2.4"
          transform={`rotate(8 -4 ${isSleepy ? 9 : 6.5})`}
          fill="var(--baku-mata)"
        />
      </g>

      <MulutModular state={state} cx={-7.5} cy={15.5} />
      </g>
    </g>
  );
}

/* --- Tahap Bayi (tetap sesuai acuan baris atas #2 & baris bawah #1-5) --- */

function BayiModular({ state }: { state: BakuSpriteState }) {
  const isHappyBounce = state === 'tap';
  const isEating = state === 'makan';
  const isSleepy = state === 'mengantuk';
  const isKangen = state === 'kangen';

  return (
    <g data-part="bayi" className="baku-anim-breath baku-anim-bounce baku-anim-munch">
      <g data-part="ekor">
        <path
          d="M111 122 C119 119 123 125 117 130 C114 132 110 130 109 127 Z"
          fill="var(--baku-badan)"
          stroke="var(--baku-garis-tubuh)"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <path
          d="M113 123 C117 122 119 125 115 128"
          fill="none"
          stroke="var(--baku-badan-gelap)"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      </g>

      <g data-part="badan">
        <path
          d="M50 92 C44 103 43 124 52 133 C60 140 100 140 108 133 C117 124 116 103 110 92 Z"
          fill="var(--baku-badan)"
          stroke="var(--baku-garis-tubuh)"
          strokeWidth="3.2"
          strokeLinejoin="round"
        />
        <path
          d="M60 101 C58 117 64 135 80 135 C96 135 102 117 100 101 C93 97 67 97 60 101 Z"
          fill="var(--baku-perut)"
        />
        <path
          d="M54 96 Q80 105 106 96 Q94 102 80 102 Q66 102 54 96 Z"
          fill="var(--baku-badan-gelap)"
          opacity="0.22"
        />

        <g data-part="kaki">
          {isHappyBounce ? (
            <>
              <ellipse
                cx="59"
                cy="132"
                rx="9.5"
                ry="7"
                transform="rotate(-18 59 132)"
                fill="var(--baku-badan-gelap)"
                stroke="var(--baku-garis-tubuh)"
                strokeWidth="3"
              />
              <ellipse
                cx="101"
                cy="132"
                rx="9.5"
                ry="7"
                transform="rotate(18 101 132)"
                fill="var(--baku-badan-gelap)"
                stroke="var(--baku-garis-tubuh)"
                strokeWidth="3"
              />
            </>
          ) : (
            <>
              <path
                d="M44 127 C42 134 49 139 58 138 C64 137 66 131 61 126 C55 122 46 122 44 127 Z"
                fill="var(--baku-badan-gelap)"
                stroke="var(--baku-garis-tubuh)"
                strokeWidth="3"
                strokeLinejoin="round"
              />
              <path
                d="M116 127 C118 134 111 139 102 138 C96 137 94 131 99 126 C105 122 114 122 116 127 Z"
                fill="var(--baku-badan-gelap)"
                stroke="var(--baku-garis-tubuh)"
                strokeWidth="3"
                strokeLinejoin="round"
              />
            </>
          )}
        </g>
      </g>

      <g data-part="kepala" className={isSleepy ? 'baku-anim-sleep' : 'baku-anim-head'}>
        <g data-part="telinga">
          <circle
            cx="47"
            cy="45"
            r="12"
            fill="var(--baku-badan)"
            stroke="var(--baku-garis-tubuh)"
            strokeWidth="3.2"
          />
          <circle cx="48" cy="46" r="6.8" fill="var(--baku-perut)" />

          <circle
            cx="113"
            cy="45"
            r="12"
            fill="var(--baku-badan)"
            stroke="var(--baku-garis-tubuh)"
            strokeWidth="3.2"
          />
          <circle cx="112" cy="46" r="6.8" fill="var(--baku-perut)" />
        </g>

        <path
          d="M80 39 C104 39 124 53 124 75 C124 94 105 101 80 101 C55 101 36 94 36 75 C36 53 56 39 80 39 Z"
          fill="var(--baku-badan)"
          stroke="var(--baku-garis-tubuh)"
          strokeWidth="3.2"
          strokeLinejoin="round"
        />

        <g data-part="pipi">
          <ellipse
            cx="47"
            cy={isEating ? 82 : 83}
            rx={isEating ? 9.5 : 8}
            ry={isEating ? 7.2 : 6.2}
            fill="var(--baku-pipi)"
            opacity={isSleepy ? 0.85 : 1}
          />
          <ellipse
            cx="113"
            cy={isEating ? 82 : 83}
            rx={isEating ? 9.5 : 8}
            ry={isEating ? 7.2 : 6.2}
            fill="var(--baku-pipi)"
            opacity={isSleepy ? 0.85 : 1}
          />
        </g>

        <MataModular state={state} lx={56} ly={71} rx={104} ry={71} radius={5} />

        <g data-part="moncong">
          <ellipse
            cx="80"
            cy={isSleepy ? 82 : 79}
            rx="15.5"
            ry="10.8"
            fill="var(--baku-badan-gelap)"
          />
          <path
            d={`M69 ${isSleepy ? 76 : 73} Q80 ${isSleepy ? 72.5 : 69.5} 91 ${isSleepy ? 76 : 73}`}
            fill="none"
            stroke="var(--baku-garis)"
            strokeWidth="1.4"
            strokeLinecap="round"
            opacity="0.24"
          />
          <ellipse
            cx="74.5"
            cy={isSleepy ? 80.5 : 77.5}
            rx="1.8"
            ry="2.6"
            transform={`rotate(-8 74.5 ${isSleepy ? 80.5 : 77.5})`}
            fill="var(--baku-mata)"
          />
          <ellipse
            cx="85.5"
            cy={isSleepy ? 80.5 : 77.5}
            rx="1.8"
            ry="2.6"
            transform={`rotate(8 85.5 ${isSleepy ? 80.5 : 77.5})`}
            fill="var(--baku-mata)"
          />
        </g>

        <MulutModular state={state} cx={80} cy={87.5} />
      </g>

      {isEating && <CookieModular cx={80} cy={104} r={13.5} />}

      <g data-part="lengan">
        {state === 'idle' && (
          <>
            <path
              d="M52 99 C48 108 49 121 57 124 C62 126 67 121 65 113 C64 107 60 101 56 99"
              fill="var(--baku-badan)"
              stroke="var(--baku-garis-tubuh)"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path d="M53 118 C54 123 58 125 62 123 C64 121 64 118 62 116" fill="var(--baku-badan-gelap)" />

            <path
              d="M108 99 C112 108 111 121 103 124 C98 126 93 121 95 113 C96 107 100 101 104 99"
              fill="var(--baku-badan)"
              stroke="var(--baku-garis-tubuh)"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path d="M107 118 C106 123 102 125 98 123 C96 121 96 118 98 116" fill="var(--baku-badan-gelap)" />
          </>
        )}

        {isHappyBounce && (
          <>
            <path
              d="M49 101 C41 97 34 89 35 83 C36 78 43 79 47 84 C51 89 54 94 56 98"
              fill="var(--baku-badan)"
              stroke="var(--baku-garis-tubuh)"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="38" cy="84" r="4.2" fill="var(--baku-badan-gelap)" />

            <path
              d="M111 101 C119 97 126 89 125 83 C124 78 117 79 113 84 C109 89 106 94 104 98"
              fill="var(--baku-badan)"
              stroke="var(--baku-garis-tubuh)"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="122" cy="84" r="4.2" fill="var(--baku-badan-gelap)" />
          </>
        )}

        {isEating && (
          <>
            <path
              d="M52 101 C53 109 61 114 68 112 C73 111 73 104 68 102 C63 100 58 99 55 98"
              fill="var(--baku-badan)"
              stroke="var(--baku-garis-tubuh)"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="68" cy="107" r="4" fill="var(--baku-badan-gelap)" />

            <path
              d="M108 101 C107 109 99 114 92 112 C87 111 87 104 92 102 C97 100 102 99 105 98"
              fill="var(--baku-badan)"
              stroke="var(--baku-garis-tubuh)"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="92" cy="107" r="4" fill="var(--baku-badan-gelap)" />
          </>
        )}

        {isSleepy && (
          <>
            <path
              d="M52 101 C50 112 56 121 64 121 C69 121 71 115 66 111 C62 107 58 103 55 99"
              fill="var(--baku-badan)"
              stroke="var(--baku-garis-tubuh)"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M108 101 C110 112 104 121 96 121 C91 121 89 115 94 111 C98 107 102 103 105 99"
              fill="var(--baku-badan)"
              stroke="var(--baku-garis-tubuh)"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </>
        )}

        {isKangen && (
          <>
            <g className="baku-anim-wave">
              <path
                d="M49 103 C41 99 34 91 35 85 C36 80 43 81 47 86 C51 91 54 96 56 99"
                fill="var(--baku-badan)"
                stroke="var(--baku-garis-tubuh)"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle cx="38" cy="86" r="4.2" fill="var(--baku-badan-gelap)" />
            </g>

            <path
              d="M108 99 C112 108 111 121 103 124 C98 126 93 121 95 113 C96 107 100 101 104 99"
              fill="var(--baku-badan)"
              stroke="var(--baku-garis-tubuh)"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path d="M107 118 C106 123 102 125 98 123 C96 121 96 118 98 116" fill="var(--baku-badan-gelap)" />
          </>
        )}
      </g>

      {(isHappyBounce || isKangen) && <KilauModular x={25} y={80} />}
      {isSleepy && <ZzModular x={115} y={14} />}
    </g>
  );
}

/* --- Tahap Anak: berdiri 4 kaki dengan kepala besar proporsional (acuan baris atas #3) --- */

function AnakModular({ state }: { state: BakuSpriteState }) {
  const isHappyBounce = state === 'tap';
  const isEating = state === 'makan';
  const isSleepy = state === 'mengantuk';
  const isKangen = state === 'kangen';

  return (
    <g data-part="anak" className="baku-anim-breath baku-anim-bounce baku-anim-munch">
      {/* Ekor kecil di kanan */}
      <g data-part="ekor">
        <path
          d="M116 104 C124 101 127 107 121 112 C118 114 115 112 114 109 Z"
          fill="var(--baku-badan)"
          stroke="var(--baku-garis-tubuh)"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <path
          d="M118 106 C121 105 123 108 119 110"
          fill="none"
          stroke="var(--baku-badan-gelap)"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </g>

      {/* Badan berdiri kecil chubby + perut krem + kaki belakang & kanan depan */}
      <g data-part="badan">
        {/* Kaki kanan belakang (lapis belakang lebih gelap halus) */}
        <path
          d="M91 118 L91 134 C91 137 98 137 100 134 L100 118"
          fill="var(--baku-badan-gelap)"
          stroke="var(--baku-garis-tubuh)"
          strokeWidth="3"
          strokeLinejoin="round"
        />

        {/* Badan utama + kaki kanan depan & kaki kiri belakang */}
        <path
          d="M48 92 C45 104 46 119 52 127 L52 135 C52 138 62 138 63 135 L64 126 C70 128 77 128 82 127 L82 135 C82 138 92 138 93 135 L94 124 C100 123 104 121 106 123 L106 135 C106 138 116 138 117 135 C120 120 121 97 106 89 C94 82 62 82 48 92 Z"
          fill="var(--baku-badan)"
          stroke="var(--baku-garis-tubuh)"
          strokeWidth="3.2"
          strokeLinejoin="round"
        />

        {/* Perut krem lebar di sisi depan */}
        <path
          d="M52 98 C49 112 56 125 71 125 C84 125 89 112 85 96 C75 93 60 93 52 98 Z"
          fill="var(--baku-perut)"
        />

        {/* Telapak kaki gelap */}
        <g data-part="kaki">
          <path d="M52 131 C52 137 63 137 63 131 Z" fill="var(--baku-badan-gelap)" />
          <path d="M82 131 C82 137 93 137 93 131 Z" fill="var(--baku-badan-gelap)" />
          <path d="M106 131 C106 137 117 137 117 131 Z" fill="var(--baku-badan-gelap)" />
        </g>
      </g>

      <KepalaTigaPerempat state={state} scale={0.95} tx={66} ty={61} />

      {/* Lengan / kaki depan kiri modular untuk interaksi */}
      <g data-part="lengan">
        {isHappyBounce && (
          <>
            <path
              d="M51 101 C41 96 36 88 38 83 C40 79 47 82 51 88 L56 96"
              fill="var(--baku-badan)"
              stroke="var(--baku-garis-tubuh)"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="40" cy="85" r="4" fill="var(--baku-badan-gelap)" />
          </>
        )}

        {isKangen && (
          <g className="baku-anim-wave">
            <path
              d="M51 102 C41 97 35 88 37 83 C39 78 46 81 51 87 L56 96"
              fill="var(--baku-badan)"
              stroke="var(--baku-garis-tubuh)"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="39" cy="84" r="4" fill="var(--baku-badan-gelap)" />
          </g>
        )}

        {isEating && (
          <>
            <CookieModular cx={49} cy={87} r={12.5} />
            <path
              d="M53 102 C46 101 42 96 44 91 C46 87 52 89 55 94"
              fill="var(--baku-badan)"
              stroke="var(--baku-garis-tubuh)"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="46" cy="92" r="3.8" fill="var(--baku-badan-gelap)" />
          </>
        )}
      </g>

      {(isHappyBounce || isKangen) && <KilauModular x={25} y={81} />}
      {isSleepy && <ZzModular x={96} y={12} />}
    </g>
  );
}

/* --- Tahap Remaja: sedikit lebih tinggi, kaki depan kiri melangkah riang (acuan baris atas #4) --- */

function RemajaModular({ state }: { state: BakuSpriteState }) {
  const isHappyBounce = state === 'tap';
  const isEating = state === 'makan';
  const isSleepy = state === 'mengantuk';
  const isKangen = state === 'kangen';

  return (
    <g data-part="remaja" className="baku-anim-breath baku-anim-bounce baku-anim-munch">
      <g data-part="ekor">
        <path
          d="M123 99 C132 96 135 103 128 108 C125 110 121 108 120 104 Z"
          fill="var(--baku-badan)"
          stroke="var(--baku-garis-tubuh)"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <path
          d="M125 101 C129 100 130 103 126 106"
          fill="none"
          stroke="var(--baku-badan-gelap)"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      </g>

      <g data-part="badan">
        {/* Kaki kanan belakang di lapisan belakang */}
        <path
          d="M95 117 L95 135 C95 138 103 138 105 135 L105 117"
          fill="var(--baku-badan-gelap)"
          stroke="var(--baku-garis-tubuh)"
          strokeWidth="3"
          strokeLinejoin="round"
        />

        {/* Badan melengkung luwes + 3 kaki bertumpu */}
        <path
          d="M50 85 C47 99 50 116 61 124 L69 125 L69 135 C69 138 80 138 81 135 L82 124 C89 124 96 123 102 122 L106 135 C106 138 117 138 118 135 C124 117 126 88 108 79 C95 72 62 72 50 85 Z"
          fill="var(--baku-badan)"
          stroke="var(--baku-garis-tubuh)"
          strokeWidth="3.2"
          strokeLinejoin="round"
        />

        {/* Perut krem */}
        <path
          d="M53 91 C51 107 60 122 76 122 C89 122 93 107 88 88 C77 84 61 85 53 91 Z"
          fill="var(--baku-perut)"
        />

        <g data-part="kaki">
          <path d="M69 131 C69 137 81 137 81 131 Z" fill="var(--baku-badan-gelap)" />
          <path d="M106 131 C106 137 118 137 118 131 Z" fill="var(--baku-badan-gelap)" />
        </g>
      </g>

      {/* Kaki depan kiri melangkah / berinteraksi */}
      <g data-part="lengan">
        {isKangen ? (
          <g className="baku-anim-wave">
            <path
              d="M52 100 C40 96 32 86 35 79 C38 74 45 77 50 85 L58 95"
              fill="var(--baku-badan)"
              stroke="var(--baku-garis-tubuh)"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="37" cy="81" r="4.3" fill="var(--baku-badan-gelap)" />
          </g>
        ) : isEating ? (
          <>
            <CookieModular cx={48} cy={79} r={13} />
            <path
              d="M53 98 C45 96 41 90 43 84 C45 80 51 82 56 89"
              fill="var(--baku-badan)"
              stroke="var(--baku-garis-tubuh)"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="45" cy="86" r="4" fill="var(--baku-badan-gelap)" />
          </>
        ) : (
          /* Langkah kaki depan riang ciri khas Remaja di gambar acuan */
          <g>
            <path
              d={
                isHappyBounce
                  ? 'M52 100 C40 97 33 88 36 81 C39 76 47 80 52 87 L59 96'
                  : 'M53 98 C43 102 36 111 39 117 C42 122 50 119 55 113 L61 105'
              }
              fill="var(--baku-badan)"
              stroke="var(--baku-garis-tubuh)"
              strokeWidth="3.1"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <ellipse
              cx={isHappyBounce ? 38 : 42}
              cy={isHappyBounce ? 83 : 116}
              rx="4.6"
              ry="3.8"
              transform={`rotate(${isHappyBounce ? 20 : -24} ${isHappyBounce ? 38 : 42} ${isHappyBounce ? 83 : 116})`}
              fill="var(--baku-badan-gelap)"
            />
          </g>
        )}
      </g>

      <KepalaTigaPerempat state={state} scale={0.96} tx={67} ty={51} />

      {(isHappyBounce || isKangen) && <KilauModular x={24} y={79} />}
      {isSleepy && <ZzModular x={98} y={6} />}
    </g>
  );
}

/* --- Tahap Dewasa: badan tegak lebih besar, bahu mantap & perut krem lebih luas (acuan baris atas #5) --- */

function DewasaModular({ state }: { state: BakuSpriteState }) {
  const isHappyBounce = state === 'tap';
  const isEating = state === 'makan';
  const isSleepy = state === 'mengantuk';
  const isKangen = state === 'kangen';

  return (
    <g data-part="dewasa" className="baku-anim-breath baku-anim-bounce baku-anim-munch">
      <g data-part="ekor">
        <path
          d="M128 96 C137 93 140 101 133 106 C130 108 126 105 125 101 Z"
          fill="var(--baku-badan)"
          stroke="var(--baku-garis-tubuh)"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <path
          d="M130 98 C134 97 135 101 131 103"
          fill="none"
          stroke="var(--baku-badan-gelap)"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      </g>

      <g data-part="badan">
        {/* Kaki kanan belakang di lapisan belakang */}
        <path
          d="M97 118 L97 137 C97 140 107 140 109 137 L109 118"
          fill="var(--baku-badan-gelap)"
          stroke="var(--baku-garis-tubuh)"
          strokeWidth="3"
          strokeLinejoin="round"
        />

        {/* Badan tegak besar + 4 kaki kokoh */}
        <path
          d="M47 75 C44 96 47 116 53 125 L53 137 C53 141 67 141 68 137 L69 127 C75 128 81 128 85 128 L85 137 C85 141 99 141 100 137 L101 124 C106 123 111 122 113 124 L113 137 C113 141 126 141 127 137 C133 113 133 78 112 67 C96 58 58 60 47 75 Z"
          fill="var(--baku-badan)"
          stroke="var(--baku-garis-tubuh)"
          strokeWidth="3.2"
          strokeLinejoin="round"
        />

        {/* Perut krem lebar khas Dewasa */}
        <path
          d="M50 82 C46 105 56 126 78 126 C97 126 105 104 98 78 C83 72 60 73 50 82 Z"
          fill="var(--baku-perut)"
        />

        <g data-part="kaki">
          <path d="M53 132 C53 140 68 140 68 132 Z" fill="var(--baku-badan-gelap)" />
          <path d="M85 132 C85 140 100 140 100 132 Z" fill="var(--baku-badan-gelap)" />
          <path d="M113 132 C113 140 127 140 127 132 Z" fill="var(--baku-badan-gelap)" />
        </g>
      </g>

      <KepalaTigaPerempat state={state} scale={1.03} tx={69} ty={43} />

      {/* Aksi lengan depan kiri untuk pose interaktif */}
      <g data-part="lengan">
        {isHappyBounce && (
          <>
            <path
              d="M50 88 C39 83 33 74 35 68 C38 63 45 66 50 74 L56 83"
              fill="var(--baku-badan)"
              stroke="var(--baku-garis-tubuh)"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="37" cy="70" r="4.4" fill="var(--baku-badan-gelap)" />
          </>
        )}

        {isKangen && (
          <g className="baku-anim-wave">
            <path
              d="M50 89 C39 84 32 74 35 67 C38 62 46 65 51 73 L57 83"
              fill="var(--baku-badan)"
              stroke="var(--baku-garis-tubuh)"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="37" cy="69" r="4.4" fill="var(--baku-badan-gelap)" />
          </g>
        )}

        {isEating && (
          <>
            <CookieModular cx={48} cy={70} r={13.5} />
            <path
              d="M52 89 C43 87 39 81 42 75 C44 70 50 73 55 80"
              fill="var(--baku-badan)"
              stroke="var(--baku-garis-tubuh)"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="44" cy="77" r="4.2" fill="var(--baku-badan-gelap)" />
          </>
        )}
      </g>

      {(isHappyBounce || isKangen) && <KilauModular x={24} y={67} />}
      {isSleepy && <ZzModular x={102} y={2} />}
    </g>
  );
}
