interface MaterialIconProps {
  name: string;
  filled?: boolean;
  className?: string;
}

export function MaterialIcon({ name, filled = false, className = '' }: MaterialIconProps) {
  return (
    <span
      className={`material-symbols-rounded ${filled ? 'is-filled' : ''} ${className}`.trim()}
      aria-hidden="true"
    >
      {name}
    </span>
  );
}
