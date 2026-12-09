import React from 'react';

interface UlaxLogoProps {
  variant?: 'light' | 'dark';
  className?: string;
}

export const UlaxLogo: React.FC<UlaxLogoProps> = ({ variant = 'light', className = '' }) => {
  const isDarkSurface = variant === 'dark';

  return (
    <span
      className={`inline-flex items-center gap-2.5 select-none whitespace-nowrap shrink-0 ${className}`}
      aria-label="ULAX"
    >
      <svg
        width="26"
        height="26"
        viewBox="0 0 28 28"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect
          width="28"
          height="28"
          rx="7"
          fill={isDarkSurface ? '#1D4ED8' : '#0F172A'}
        />
        <path
          d="M7.5 8.5V15.2C7.5 18.25 9.95 20.5 13.1 20.5C16.25 20.5 18.7 18.25 18.7 15.2V11.2"
          stroke="#FFFFFF"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
        <path
          d="M15.4 10.6L18.7 7.3L22 10.6"
          stroke={isDarkSurface ? '#93C5FD' : '#60A5FA'}
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span
        className={`text-lg font-bold tracking-[0.06em] leading-none ${
          isDarkSurface ? 'text-white' : 'text-slate-900'
        }`}
      >
        ULAX
      </span>
    </span>
  );
};
