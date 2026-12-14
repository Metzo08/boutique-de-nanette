'use client';

import React from 'react';

interface ElegancyLogoProps {
  variant?: 'dark' | 'light';
  compact?: boolean;
}

export function ElegancyLogo({ variant = 'dark', compact = false }: ElegancyLogoProps) {
  const isLight = variant === 'light';
  return (
    <div className="inline-flex items-center gap-2.5 sm:gap-3 select-none shrink-0 whitespace-nowrap">
      <div
        className={`relative shrink-0 rounded-xl overflow-hidden shadow-md ring-1 ring-gold/50 ${
          compact ? 'w-9 h-9 sm:w-10 sm:h-10' : 'w-11 h-11 sm:w-12 sm:h-12'
        }`}
      >
        <img
          src="/brand/logo-elegancy-ndiapaly.svg"
          alt="Logo Élégancy Ndiapaly"
          className="w-full h-full object-cover"
        />
      </div>
      <div className="text-left leading-none">
        <div
          className={`font-editorial font-semibold tracking-tight whitespace-nowrap ${
            compact ? 'text-xl sm:text-2xl' : 'text-2xl sm:text-[28px]'
          } ${isLight ? 'text-ivory' : 'text-obsidian'}`}
        >
          Élégancy <span className={isLight ? 'text-gold' : 'text-gold-dark'}>Ndiapaly</span>
        </div>
        <div
          className={`text-[9px] uppercase tracking-[0.22em] mt-0.5 font-medium whitespace-nowrap ${
            isLight ? 'text-ivory/65' : 'text-anthracite/65'
          }`}
        >
          Chez Nanette MBENGUE
        </div>
      </div>
    </div>
  );
}
