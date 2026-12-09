import { useId } from 'react';

export type BakuSpriteTahap = 'telur' | 'bayi';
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
        viewBox="0 0 160 160"
        width={resolvedSize}
        height={resolvedSize}
        className="w-full h-full overflow-visible"
        aria-hidden="true"
      >
        {tampilan === 'scene' && (
          <g data-part="bayangan">
            <ellipse
              cx="80"
              cy="143"
              rx={tahap === 'telur' ? 31 : 41}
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
                {/* Bayangan lembut sisi bawah telur */}
                <path
                  d="M44 123 Q80 143 117 110 C123 125 107 142 80 142 C56 142 41 132 44 123 Z"
                  fill="var(--baku-telur-bintik)"
                  opacity="0.22"
                />
                {/* Bintik aprikot hangat sesuai baku-character-sheet.png */}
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
          ) : (
            <BayiModular state={state} />
          )}
        </g>
      </svg>
    </div>
  );
}

function BayiModular({ state }: { state: BakuSpriteState }) {
  const isHappyBounce = state === 'tap';
  const isEating = state === 'makan';
  const isSleepy = state === 'mengantuk';
  const isKangen = state === 'kangen';

  return (
    <g
      data-part="bayi"
      className="baku-anim-breath baku-anim-bounce baku-anim-munch"
    >
      {/* Ekor kecil di kanan bawah */}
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

      {/* Badan duduk bulat + perut krem + kaki terlipat */}
      <g data-part="badan">
        <path
          d="M50 92 C44 103 43 124 52 133 C60 140 100 140 108 133 C117 124 116 103 110 92 Z"
          fill="var(--baku-badan)"
          stroke="var(--baku-garis-tubuh)"
          strokeWidth="3.2"
          strokeLinejoin="round"
        />

        {/* Perut krem lembut */}
        <path
          d="M60 101 C58 117 64 135 80 135 C96 135 102 117 100 101 C93 97 67 97 60 101 Z"
          fill="var(--baku-perut)"
        />

        {/* Bayangan dagu lembut di atas badan */}
        <path
          d="M54 96 Q80 105 106 96 Q94 102 80 102 Q66 102 54 96 Z"
          fill="var(--baku-badan-gelap)"
          opacity="0.22"
        />

        {/* Kaki belakang terlipat / terangkat sedikit saat tap */}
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

      {/* Kepala + telinga + wajah (ekspresi modular) */}
      <g
        data-part="kepala"
        className={isSleepy ? 'baku-anim-sleep' : 'baku-anim-head'}
      >
        {/* Telinga bulat kiri & kanan */}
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

        {/* Bentuk kepala chubby */}
        <path
          d="M80 39 C104 39 124 53 124 75 C124 94 105 101 80 101 C55 101 36 94 36 75 C36 53 56 39 80 39 Z"
          fill="var(--baku-badan)"
          stroke="var(--baku-garis-tubuh)"
          strokeWidth="3.2"
          strokeLinejoin="round"
        />

        {/* Pipi merah muda */}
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

        {/* Mata sesuai ekspresi */}
        <g data-part="mata" className={state === 'idle' ? 'baku-anim-blink' : undefined}>
          {state === 'idle' && (
            <>
              <circle cx="56" cy="71" r="5" fill="var(--baku-mata)" />
              <circle cx="57.7" cy="69.2" r="1.7" fill="var(--baku-garis)" />
              <circle cx="104" cy="71" r="5" fill="var(--baku-mata)" />
              <circle cx="105.7" cy="69.2" r="1.7" fill="var(--baku-garis)" />
            </>
          )}

          {(isHappyBounce || isEating) && (
            <g
              fill="none"
              stroke="var(--baku-mata)"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M50 73 Q56 64 62 73" />
              <path d="M98 73 Q104 64 110 73" />
            </g>
          )}

          {isSleepy && (
            <g
              fill="none"
              stroke="var(--baku-mata)"
              strokeWidth="3"
              strokeLinecap="round"
            >
              <path d="M50 74 Q56 80 62 74" />
              <path d="M98 74 Q104 80 110 74" />
            </g>
          )}

          {isKangen && (
            <>
              <circle cx="56" cy="71" r="5.6" fill="var(--baku-mata)" />
              <path
                d="M56 66.5 L57.2 69.8 L60.5 71 L57.2 72.2 L56 75.5 L54.8 72.2 L51.5 71 L54.8 69.8 Z"
                fill="var(--baku-garis)"
              />
              <circle cx="59.2" cy="73.8" r="1" fill="var(--baku-garis)" />

              <circle cx="104" cy="71" r="5.6" fill="var(--baku-mata)" />
              <path
                d="M104 66.5 L105.2 69.8 L108.5 71 L105.2 72.2 L104 75.5 L102.8 72.2 L99.5 71 L102.8 69.8 Z"
                fill="var(--baku-garis)"
              />
              <circle cx="107.2" cy="73.8" r="1" fill="var(--baku-garis)" />
            </>
          )}
        </g>

        {/* Moncong pendek biru gelap + lubang hidung */}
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

        {/* Mulut sesuai ekspresi */}
        <g data-part="mulut">
          {state === 'idle' && (
            <path
              d="M74 87.5 Q77 91 80 87.5 Q83 91 86 87.5"
              fill="none"
              stroke="var(--baku-mata)"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {(isHappyBounce || isKangen) && (
            <>
              <path
                d="M73 87 Q80 89 87 87 C87 95 84 97 80 97 C76 97 73 95 73 87 Z"
                fill="var(--baku-mata)"
              />
              <path
                d="M75.8 93.2 Q80 91 84.2 93.2 C83.4 96 81.8 96.6 80 96.6 C78.2 96.6 76.6 96 75.8 93.2 Z"
                fill="var(--baku-pipi)"
              />
            </>
          )}

          {isSleepy && (
            <path
              d="M76.5 91 Q80 93.5 83.5 91"
              fill="none"
              stroke="var(--baku-mata)"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
          )}
        </g>
      </g>

      {/* Cookie untuk pose makan */}
      {isEating && (
        <g data-part="cookie">
          <circle
            cx="80"
            cy="104"
            r="13.5"
            fill="var(--baku-cookie)"
            stroke="var(--baku-cookie-coklat)"
            strokeWidth="2.4"
          />
          <circle cx="75" cy="99" r="2" fill="var(--baku-cookie-coklat)" />
          <circle cx="84.5" cy="98" r="1.8" fill="var(--baku-cookie-coklat)" />
          <circle cx="80" cy="105" r="2.2" fill="var(--baku-cookie-coklat)" />
          <circle cx="73.5" cy="108" r="1.7" fill="var(--baku-cookie-coklat)" />
          <circle cx="86" cy="109" r="2" fill="var(--baku-cookie-coklat)" />
          <circle cx="38" cy="101" r="1.8" fill="var(--baku-cookie-coklat)" opacity="0.85" />
          <circle cx="43" cy="108" r="1.2" fill="var(--baku-cookie)" />
        </g>
      )}

      {/* Lengan depan modular per pose */}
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
            <path
              d="M53 118 C54 123 58 125 62 123 C64 121 64 118 62 116"
              fill="var(--baku-badan-gelap)"
            />

            <path
              d="M108 99 C112 108 111 121 103 124 C98 126 93 121 95 113 C96 107 100 101 104 99"
              fill="var(--baku-badan)"
              stroke="var(--baku-garis-tubuh)"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M107 118 C106 123 102 125 98 123 C96 121 96 118 98 116"
              fill="var(--baku-badan-gelap)"
            />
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
            <path
              d="M107 118 C106 123 102 125 98 123 C96 121 96 118 98 116"
              fill="var(--baku-badan-gelap)"
            />
          </>
        )}
      </g>

      {/* Garis kilau hangat untuk pose tap dan kangen */}
      {(isHappyBounce || isKangen) && (
        <g
          data-part="kilau"
          className="baku-anim-sparkle"
          stroke="var(--baku-cookie)"
          strokeWidth="3.2"
          strokeLinecap="round"
        >
          <path d="M26 70 L18 65" />
          <path d="M25 80 L15 80" />
          <path d="M26 90 L18 95" />
        </g>
      )}

      {/* Teks zZ untuk pose mengantuk */}
      {isSleepy && (
        <g
          data-part="zz"
          className="baku-anim-zz"
          fill="none"
          stroke="var(--baku-badan)"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M114 38 L121 38 L114 45 L121 45" />
          <path d="M123 27 L132 27 L123 36 L132 36" />
          <path d="M133 15 L144 15 L133 26 L144 26" />
        </g>
      )}
    </g>
  );
}
