import { useEffect, useState } from 'react';

const TABLET_MEDIA_QUERY = '(min-width: 600px)';

/**
 * Menyelaraskan perilaku tata letak split-view dengan breakpoint `tablet` (600px) di Tailwind.
 */
export function useIsTabletUp(): boolean {
  const [isTabletUp, setIsTabletUp] = useState(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia(TABLET_MEDIA_QUERY).matches
      : false,
  );

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return undefined;
    }
    const media = window.matchMedia(TABLET_MEDIA_QUERY);
    const update = () => setIsTabletUp(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);

  return isTabletUp;
}
