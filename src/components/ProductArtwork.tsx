import { useState } from 'react';
import type { Product } from '../shared/types.ts';

interface ProductArtworkProps {
  product: Pick<Product, 'title' | 'fileFormat' | 'coverTheme' | 'previews' | 'isFree' | 'isBundle'>;
  className?: string;
}

export function ProductArtwork({ product, className = '' }: ProductArtworkProps) {
  const [imageError, setImageError] = useState(false);
  const primaryPreview = product.previews?.[0]?.url;

  if (primaryPreview && !imageError) {
    return (
      <div className={`relative w-full aspect-[4/3] overflow-hidden bg-[#EEF2F7] ${className}`}>
        <img
          src={primaryPreview}
          alt={product.previews[0]?.alt || product.title}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setImageError(true)}
          className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
        />
      </div>
    );
  }

  const themeClasses: Record<Product['coverTheme'], { bg: string; fg: string; accent: string; line: string }> = {
    navy: {
      bg: 'bg-[#071426]',
      fg: 'text-white',
      accent: '#268BFF',
      line: 'rgba(255,255,255,0.12)',
    },
    electric: {
      bg: 'bg-[#0F2C59]',
      fg: 'text-white',
      accent: '#64B2FF',
      line: 'rgba(255,255,255,0.16)',
    },
    slate: {
      bg: 'bg-[#EEF2F7]',
      fg: 'text-[#071426]',
      accent: '#268BFF',
      line: 'rgba(7,20,38,0.10)',
    },
    ice: {
      bg: 'bg-[#F2F7FF]',
      fg: 'text-[#071426]',
      accent: '#268BFF',
      line: 'rgba(38,139,255,0.18)',
    },
  };

  const t = themeClasses[product.coverTheme] || themeClasses.navy;

  return (
    <div
      className={`relative w-full aspect-[4/3] overflow-hidden flex flex-col justify-between p-6 ${t.bg} ${t.fg} ${className}`}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 320 240"
        className="absolute inset-0 h-full w-full opacity-90 pointer-events-none"
        preserveAspectRatio="xMidYMid slice"
      >
        <line x1="0" y1="60" x2="320" y2="60" stroke={t.line} strokeWidth="1" />
        <line x1="0" y1="120" x2="320" y2="120" stroke={t.line} strokeWidth="1" />
        <line x1="0" y1="180" x2="320" y2="180" stroke={t.line} strokeWidth="1" />
        <line x1="80" y1="0" x2="80" y2="240" stroke={t.line} strokeWidth="1" />
        <line x1="160" y1="0" x2="160" y2="240" stroke={t.line} strokeWidth="1" />
        <line x1="240" y1="0" x2="240" y2="240" stroke={t.line} strokeWidth="1" />
        <rect x="200" y="34" width="84" height="84" rx="4" fill={t.accent} fillOpacity="0.16" />
        <rect x="224" y="58" width="60" height="60" rx="3" stroke={t.accent} strokeWidth="1.5" fill="none" />
      </svg>

      <div className="relative z-10 text-xs font-medium tracking-wide opacity-75">
        {product.isFree ? 'Complimentary Edition' : product.isBundle ? 'Curated Bundle' : 'Digital Resource'}
      </div>

      <div className="relative z-10">
        <div className="text-lg font-semibold leading-snug tracking-tight max-w-[16ch]">{product.title}</div>
        <div className="mt-2 text-xs font-mono opacity-70">{product.fileFormat}</div>
      </div>
    </div>
  );
}
