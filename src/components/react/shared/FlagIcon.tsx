interface FlagIconProps {
  code: string;
  className?: string;
}

export function FlagIcon({ code, className = "" }: FlagIconProps) {
  if (code === "es") {
    return (
      <svg viewBox="0 0 24 16" className={className} aria-hidden="true" focusable="false">
        <rect width="24" height="16" fill="#AA151B" />
        <rect y="4" width="24" height="8" fill="#F1BF00" />
      </svg>
    );
  }

  if (code === "fr") {
    return (
      <svg viewBox="0 0 24 16" className={className} aria-hidden="true" focusable="false">
        <rect width="8" height="16" fill="#002395" />
        <rect x="8" width="8" height="16" fill="#FFFFFF" />
        <rect x="16" width="8" height="16" fill="#ED2939" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 24 16" className={className} aria-hidden="true" focusable="false">
      <rect width="24" height="16" fill="#FFFFFF" />
      {[0, 2, 4, 6, 8, 10, 12].map((y) => (
        <rect key={y} y={y * (16 / 13)} width="24" height={16 / 13} fill="#B22234" />
      ))}
      <rect width="10" height={16 * (7 / 13)} fill="#3C3B6E" />
    </svg>
  );
}
