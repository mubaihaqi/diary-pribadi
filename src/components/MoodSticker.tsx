import type { MoodCatatan } from '../db/database';

export interface MoodOption {
  id: MoodCatatan;
  label: string;
  fill: string;
}

export const MOOD_OPTIONS: MoodOption[] = [
  { id: 'Senang', label: 'Senang', fill: '#ffdf1c' },
  { id: 'Tenang', label: 'Tenang', fill: '#8fd3cf' },
  { id: 'Semangat', label: 'Semangat', fill: '#ffc56b' },
  { id: 'Lelah', label: 'Lelah', fill: '#cfc4f0' },
  { id: 'Sedih', label: 'Sedih', fill: '#a9d8f5' },
  { id: 'Marah', label: 'Marah', fill: '#e58e8e' },
];

const INK = '#1e1e1e';
const FACE_OUTLINE =
  'M24 4.6c10.7-.5 19.5 8.1 19.4 19.2.2 10.7-8.5 19.7-19.3 19.8C13.3 43.9 4.4 35.2 4.6 24.4 4.4 13.5 13.2 4.9 24 4.6z';

interface MoodStickerProps {
  mood: MoodCatatan;
  className?: string;
}

/** Stiker wajah bergaya sketsa; tinta selalu gelap karena berada di atas warna cerah. */
export function MoodSticker({ mood, className = 'w-9 h-9' }: MoodStickerProps) {
  const option = MOOD_OPTIONS.find((item) => item.id === mood) ?? MOOD_OPTIONS[0];
  return (
    <svg
      viewBox="0 0 48 48"
      className={className}
      fill="none"
      stroke={INK}
      strokeWidth={2.1}
      strokeLinecap="round"
      strokeLinejoin="round"
      role="img"
      aria-label={`Mood ${option.label}`}
    >
      <path d={FACE_OUTLINE} fill={option.fill} />
      <MoodFace mood={mood} />
    </svg>
  );
}

function MoodFace({ mood }: { mood: MoodCatatan }) {
  switch (mood) {
    case 'Senang':
      return (
        <g>
          <path d="M14.8 21.5q2.6-3.2 5.2 0M28 21.5q2.6-3.2 5.2 0" />
          <path d="M15 28q9 8.5 18 0" />
        </g>
      );
    case 'Tenang':
      return (
        <g>
          <path d="M14.5 21q3 2.6 6 0M27.5 21q3 2.6 6 0" />
          <path d="M19 30q5 3.2 10 0" />
          <circle cx="13.5" cy="27" r="2.2" fill="#ff8fa3" stroke="none" />
          <circle cx="34.5" cy="27" r="2.2" fill="#ff8fa3" stroke="none" />
        </g>
      );
    case 'Semangat':
      return (
        <g>
          <path d="M17 16.5l1 2.8 2.9.2-2.3 1.8.8 2.8-2.4-1.6-2.4 1.6.8-2.8-2.3-1.8 2.9-.2z" fill={INK} strokeWidth={1} />
          <path d="M31 16.5l1 2.8 2.9.2-2.3 1.8.8 2.8-2.4-1.6-2.4 1.6.8-2.8-2.3-1.8 2.9-.2z" fill={INK} strokeWidth={1} />
          <path d="M15.5 27.5h17q-1.4 8.6-8.5 8.6t-8.5-8.6z" fill={INK} />
        </g>
      );
    case 'Lelah':
      return (
        <g>
          <path d="M14.5 22.5h6.5M27 22.5h6.5" />
          <path d="M15 20q3 -1.5 6 0M27 20q3 -1.5 6 0" strokeWidth={1.6} />
          <path d="M18 31q3-2 6 0t6 0" />
          <path d="M35 8h4l-4 4h4" strokeWidth={1.8} />
        </g>
      );
    case 'Sedih':
      return (
        <g>
          <circle cx="17.5" cy="21" r="1.9" fill={INK} />
          <circle cx="30.5" cy="21" r="1.9" fill={INK} />
          <path d="M17 33q7-6 14 0" />
          <path d="M33.5 24.5q2.4 3.4 0 5q-2.4-1.6 0-5z" fill="#49b0ac" strokeWidth={1.4} />
        </g>
      );
    case 'Marah':
      return (
        <g>
          <path d="M13.5 16.5l7 3.2M34.5 16.5l-7 3.2" />
          <circle cx="17.5" cy="22.5" r="1.9" fill={INK} />
          <circle cx="30.5" cy="22.5" r="1.9" fill={INK} />
          <path d="M17.5 32.5q6.5-4 13 0" />
        </g>
      );
    default:
      return null;
  }
}
