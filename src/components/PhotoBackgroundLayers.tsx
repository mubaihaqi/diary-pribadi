import type { CSSProperties } from 'react';
import {
  isValidBackgroundDataUrl,
  PROFIL_BG_BLUR_PX,
  type HomeBackgroundState,
} from '../utils/homeBackground';

interface PhotoBackgroundLayersProps {
  background: HomeBackgroundState;
  mode: 'beranda' | 'profil' | 'preview';
  className?: string;
  testId?: string;
}

export function PhotoBackgroundLayers({
  background,
  mode,
  className = '',
  testId,
}: PhotoBackgroundLayersProps) {
  if (!isValidBackgroundDataUrl(background.imageDataUrl)) {
    return null;
  }

  const effectiveBlurPx = mode === 'profil' ? PROFIL_BG_BLUR_PX : background.blurPx;
  const edgeScale = effectiveBlurPx > 0 ? 1 + effectiveBlurPx * 0.008 : 1;

  const filterParts: string[] = [];
  if (effectiveBlurPx > 0) filterParts.push(`blur(${effectiveBlurPx}px)`);
  if (background.matte) filterParts.push('contrast(0.92) saturate(0.88)');

  const imgStyle: CSSProperties = {
    filter: filterParts.length > 0 ? filterParts.join(' ') : undefined,
    transform: edgeScale > 1 ? `scale(${edgeScale.toFixed(3)})` : undefined,
    transformOrigin: 'center center',
    willChange: effectiveBlurPx > 0 ? 'filter, transform' : undefined,
  };

  const groovePitch = mode === 'beranda' ? 16 : 12;
  const groovedStyle: CSSProperties = {
    backgroundImage: `repeating-linear-gradient(
      90deg,
      rgb(255 255 255 / 0.16) 0px,
      rgb(255 255 255 / 0.04) ${Math.round(groovePitch * 0.25)}px,
      rgb(0 0 0 / 0.08) ${Math.round(groovePitch * 0.5)}px,
      rgb(0 0 0 / 0.18) ${Math.round(groovePitch * 0.75)}px,
      rgb(255 255 255 / 0.06) ${groovePitch - 1}px,
      rgb(255 255 255 / 0.16) ${groovePitch}px
    )`,
  };

  const matteStyle: CSSProperties = {
    backgroundColor: 'color-mix(in srgb, var(--md-surface) 18%, transparent)',
    backgroundImage:
      'radial-gradient(rgb(255 255 255 / 0.14) 0.6px, transparent 0.6px), radial-gradient(rgb(0 0 0 / 0.07) 0.6px, transparent 0.6px)',
    backgroundSize: '4px 4px',
    backgroundPosition: '0 0, 2px 2px',
  };

  const scrimStyle: CSSProperties =
    mode === 'profil'
      ? {
          backgroundColor: 'color-mix(in srgb, var(--md-surface) 72%, transparent)',
        }
      : {
          backgroundColor: `rgb(0 0 0 / ${(background.dimPercent / 100).toFixed(2)})`,
        };

  return (
    <div
      aria-hidden="true"
      data-testid={testId}
      data-bg-mode={mode}
      data-bg-blur={effectiveBlurPx}
      data-bg-dim={background.dimPercent}
      data-bg-matte={background.matte ? 'true' : 'false'}
      data-bg-grooved={background.grooved ? 'true' : 'false'}
      className={`overflow-hidden pointer-events-none select-none ${className}`}
    >
      <img
        src={background.imageDataUrl}
        alt=""
        draggable={false}
        style={imgStyle}
        className="w-full h-full object-cover select-none"
      />

      {background.grooved && (
        <div
          data-testid={testId ? `${testId}-grooved` : undefined}
          style={groovedStyle}
          className="absolute inset-0"
        />
      )}

      {background.matte && (
        <div
          data-testid={testId ? `${testId}-matte` : undefined}
          style={matteStyle}
          className="absolute inset-0"
        />
      )}

      <div
        data-testid={testId ? `${testId}-scrim` : undefined}
        style={scrimStyle}
        className="absolute inset-0 transition-colors duration-150"
      />
    </div>
  );
}
