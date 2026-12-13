import React from 'react';

interface BrandLogoProps {
  showTagline?: boolean;
  variant?: 'light' | 'dark';
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  showTagline = false,
  variant = 'light',
}) => {
  const isDarkSurface = variant === 'dark';

  return (
    <span className="inline-flex items-center gap-2.5 sm:gap-3 select-none whitespace-nowrap shrink-0 bg-transparent">
      <img
        src="/assets/aistudio/Screenshot_20261211-192858_80452428.jpg"
        alt="LELO JI CAKE"
        className="w-10 h-10 sm:w-12 sm:h-12 shrink-0 rounded-full object-cover object-top ring-2 ring-[#D6AD60]/80 shadow-sm bg-[#4A2925]"
      />

      {/* Brand Wordmark */}
      <span className="inline-flex flex-col leading-none">
        <span
          className={`font-serif text-base sm:text-xl font-bold tracking-[0.06em] whitespace-nowrap ${
            isDarkSurface ? 'text-[#FFF9F2]' : 'text-[#4A2925]'
          }`}
        >
          LELO JI{' '}
          <span className="text-[#D6AD60]">CAKE</span>
        </span>
        {showTagline && (
          <span
            className={`text-[10px] sm:text-[11px] font-medium tracking-[0.14em] uppercase mt-1 ${
              isDarkSurface ? 'text-[#D6AD60]' : 'text-[#B88D3E]'
            }`}
          >
            Har Celebration Mein Mithaas!
          </span>
        )}
      </span>
    </span>
  );
};
