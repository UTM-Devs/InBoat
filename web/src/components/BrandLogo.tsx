import React from 'react';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showText?: boolean;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ size = 'md', showText = true }) => {
  const dimensions = {
    sm: 'w-7 h-7',
    md: 'w-9 h-9',
    lg: 'w-12 h-12',
  }[size];

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <img
        src="/inboat-logo.svg"
        alt="InBoat Logo"
        className={`${dimensions} rounded-xl shadow-lg shadow-sky-500/20 shrink-0`}
      />
      {showText && (
        <div className="flex flex-col">
          <span className="font-semibold tracking-tight text-white leading-none text-[17px]">
            InBoat
          </span>
          {size === 'lg' && (
            <span className="text-[11px] font-medium text-slate-400 mt-1">
              Batch Career Deck
            </span>
          )}
        </div>
      )}
    </div>
  );
};