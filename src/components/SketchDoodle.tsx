export type DoodleVariant = 'catatan' | 'sampah' | 'pencarian' | 'kalender';

interface SketchDoodleProps {
  variant: DoodleVariant;
  className?: string;
}

/** INK: garis yang jatuh di atas latar halaman. LINE: garis di atas isian berwarna. */
const INK = 'var(--doodle-ink)';
const LINE = 'var(--doodle-line, var(--doodle-ink))';
const SHADOW = 'var(--doodle-shadow)';
const PAPER = 'var(--doodle-paper, #ffffff)';
const PAPER_WARM = 'var(--doodle-paper-warm, #fff6c2)';
const MINT = 'var(--doodle-mint, #dcefec)';
const PINK = 'var(--doodle-pink, #e58e8e)';
const YELLOW = 'var(--doodle-yellow, #ffdf1c)';
const TEAL = 'var(--doodle-teal, #49b0ac)';
const LENS = 'var(--doodle-lens, #49b0ac)';

/** Ilustrasi doodle bergaya gambar tangan (SVG inline, tetap tampil saat offline). */
export function SketchDoodle({ variant, className = 'w-40 h-32' }: SketchDoodleProps) {
  return (
    <svg
      viewBox="0 0 200 160"
      className={className}
      fill="none"
      stroke={LINE}
      strokeWidth={2.4}
      strokeLinecap="round"
      strokeLinejoin="round"
      role="img"
      aria-hidden="true"
      data-testid={`doodle-${variant}`}
    >
      {variant === 'catatan' && <NotebookDoodle />}
      {variant === 'sampah' && <TrashDoodle />}
      {variant === 'pencarian' && <SearchDoodle />}
      {variant === 'kalender' && <CalendarDoodle />}
    </svg>
  );
}

function Sparkle({ x, y, s = 1, fill = YELLOW }: { x: number; y: number; s?: number; fill?: string }) {
  return (
    <path
      transform={`translate(${x} ${y}) scale(${s})`}
      d="M0 -10 C1.5 -3 3 -1.5 10 0 C3 1.5 1.5 3 0 10 C-1.5 3 -3 1.5 -10 0 C-3 -1.5 -1.5 -3 0 -10Z"
      fill={fill}
      strokeWidth={2.2}
    />
  );
}

function NotebookDoodle() {
  return (
    <g>
      {/* bayangan buku */}
      <path d="M38 52 C60 44 84 46 101 58 C118 46 142 44 166 52 L163 136 C140 129 118 131 101 142 C84 131 62 129 41 136 Z" fill={SHADOW} stroke="none" transform="translate(4 6)" />
      {/* halaman kiri & kanan */}
      <path d="M38 52 C60 44 84 46 101 58 L101 142 C84 131 62 129 41 136 Z" fill={PAPER} />
      <path d="M101 58 C118 46 142 44 166 52 L163 136 C140 129 118 131 101 142 Z" fill={PAPER_WARM} />
      {/* garis tulisan */}
      <path d="M52 70 C64 66 76 67 90 71" strokeWidth={2.2} />
      <path d="M52 84 C62 81 74 81 88 85" strokeWidth={2.2} />
      <path d="M52 98 C66 94 76 95 86 98" strokeWidth={2.2} />
      <path d="M114 68 C126 64 138 63 152 66" strokeWidth={2.2} />
      <path d="M114 82 C124 79 136 79 146 81" strokeWidth={2.2} />
      {/* hati kecil */}
      <path d="M126 104 C120 96 110 102 118 111 L126 118 L134 111 C142 102 132 96 126 104Z" fill={PINK} strokeWidth={2.4} />
      {/* pensil */}
      <path d="M150 20 L176 46 L120 102 L106 106 L110 92 Z" fill={YELLOW} />
      <path d="M150 20 L176 46 L168 54 L142 28 Z" fill={PINK} />
      <path d="M110 92 L120 102" />
      <path d="M106 106 L110 92 L120 102 Z" fill={LINE} />
      <Sparkle x={30} y={30} s={1.1} />
      <Sparkle x={182} y={92} s={0.8} fill={TEAL} />
      <path d="M22 70 c4 -4 4 -10 0 -14" stroke={INK} strokeWidth={2.2} />
    </g>
  );
}

function TrashDoodle() {
  return (
    <g>
      <path d="M62 50 L138 50 L130 140 L70 140 Z" fill={SHADOW} stroke="none" transform="translate(4 6)" />
      {/* badan tempat sampah */}
      <path d="M62 50 C86 47 112 47 138 50 L130 140 C110 143 90 143 70 140 Z" fill={MINT} />
      <path d="M84 66 L88 126" strokeWidth={2.4} />
      <path d="M100 66 L100 128" strokeWidth={2.4} />
      <path d="M116 66 L112 126" strokeWidth={2.4} />
      {/* tutup terangkat */}
      <path d="M52 36 C82 26 114 22 146 26 L148 38 C116 34 84 38 54 48 Z" fill={PINK} transform="rotate(-8 100 36)" />
      <path d="M90 24 C92 16 106 14 110 22" stroke={INK} transform="rotate(-8 100 36)" />
      {/* kertas yang melayang keluar */}
      <path d="M150 64 C160 58 172 62 174 72 C180 80 170 92 160 88 C150 92 142 82 146 74 C142 70 146 66 150 64Z" fill={PAPER} strokeWidth={2.4} />
      <path d="M152 72 L166 80 M156 84 L168 72" strokeWidth={1.8} />
      <Sparkle x={36} y={70} s={1} />
      <Sparkle x={168} y={124} s={0.8} fill={TEAL} />
      <path d="M30 120 c6 2 10 -2 14 0 s8 2 12 0" stroke={INK} strokeWidth={2.2} />
    </g>
  );
}

function SearchDoodle() {
  return (
    <g>
      <circle cx="90" cy="72" r="40" fill={SHADOW} stroke="none" transform="translate(4 6)" />
      <path d="M90 32 C113 31 131 49 130 72 C131 95 112 113 89 112 C66 113 49 94 50 71 C50 49 68 32 90 32Z" fill={LENS} />
      <path d="M68 60 C72 50 80 46 88 46" strokeWidth={2.4} />
      {/* gagang */}
      <path d="M118 102 L150 134 C154 138 160 132 156 128 L124 96" fill={PINK} />
      {/* tanda tanya di dalam lensa */}
      <path d="M80 66 C80 56 98 54 99 64 C100 71 90 72 90 80" strokeWidth={3.2} />
      <circle cx="90" cy="90" r="2.2" fill={LINE} />
      <Sparkle x={150} y={40} s={1.1} />
      <Sparkle x={36} y={118} s={0.8} fill={TEAL} />
      <path d="M160 70 c4 -4 10 -4 14 0" stroke={INK} strokeWidth={2.2} />
      <path d="M164 80 c3 -3 7 -3 10 0" stroke={INK} strokeWidth={2.2} />
    </g>
  );
}

function CalendarDoodle() {
  return (
    <g>
      <path d="M46 40 L154 40 L150 140 L50 140 Z" fill={SHADOW} stroke="none" transform="translate(4 6)" />
      <path d="M46 40 C82 37 118 37 154 40 L150 140 C116 143 84 143 50 140 Z" fill={PAPER} />
      <path d="M46 40 C82 37 118 37 154 40 L153 64 C118 61 82 61 47 64 Z" fill={PINK} />
      <path d="M74 28 L74 50 M126 28 L126 50" stroke={INK} strokeWidth={4} />
      <path d="M66 84 h12 M94 84 h12 M122 84 h12 M66 108 h12 M94 108 h12" strokeWidth={3.2} />
      <path d="M118 100 C124 96 134 98 136 108 C138 118 126 122 120 116" stroke={TEAL} strokeWidth={3} />
      <Sparkle x={170} y={34} s={1} />
    </g>
  );
}
