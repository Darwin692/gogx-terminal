import React from 'react';

export interface WillLogoProps {
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  variant?: 'bare' | 'badge' | 'solid';
  showWordmark?: boolean;
  className?: string;
}

const SIZE_MAP: Record<NonNullable<WillLogoProps['size']>, number> = {
  xs: 18,
  sm: 24,
  md: 32,
  lg: 42,
  xl: 56,
};

/**
 * Self-contained inline SVG brand emblem for GOGX Terminal (zero external assets).
 */
export const WillLogo: React.FC<WillLogoProps> = ({
  size = 'md',
  showWordmark = false,
  className = '',
}) => {
  const px = SIZE_MAP[size] ?? 32;
  return (
    <span className={`inline-flex items-center gap-2 select-none ${className}`}>
      <svg
        width={px}
        height={px}
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-label="GOGX"
      >
        <defs>
          <linearGradient id="gogx_grad" x1="2" y1="2" x2="34" y2="34" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#2563EB" />
            <stop offset="100%" stopColor="#00E676" />
          </linearGradient>
        </defs>
        <rect x="2" y="2" width="32" height="32" rx="9" fill="url(#gogx_grad)" />
        <path
          d="M11 18C11 14.134 14.134 11 18 11C20.4 11 22.52 12.21 23.77 14.05L21.2 15.6C20.45 14.52 19.31 13.85 18 13.85C15.71 13.85 13.85 15.71 13.85 18C13.85 20.29 15.71 22.15 18 22.15C19.86 22.15 21.43 20.92 21.96 19.22H18V16.65H24.95V18.2C24.95 22.1 21.96 25 18 25C14.134 25 11 21.866 11 18Z"
          fill="#FFFFFF"
        />
      </svg>
      {showWordmark && (
        <span className="font-extrabold tracking-tight text-white text-sm">
          GOGX
        </span>
      )}
    </span>
  );
};
