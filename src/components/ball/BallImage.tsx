import React, { useState, useEffect, useRef } from 'react';
import type { CardRarity } from '@/types';

interface BallImageProps {
  name: string;
  imagePath: string;
  rarity: CardRarity;
  className?: string;
  objectFit?: 'contain' | 'cover';
}

export const BallImage: React.FC<BallImageProps> = ({
  name,
  imagePath,
  rarity,
  className = '',
  objectFit = 'contain',
}) => {
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);

  // Reset states if source path changes
  useEffect(() => {
    setIsLoading(true);
    setHasError(false);

    // If browser cache loaded the image instantly (complete is true), resolve loading state immediately
    if (imgRef.current && imgRef.current.complete) {
      setIsLoading(false);
    }

    const isDev = (typeof (globalThis as any).process !== 'undefined' && (globalThis as any).process.env?.NODE_ENV === 'development') || 
                  (typeof import.meta !== 'undefined' && import.meta.env?.DEV);

    if (isDev && imagePath) {
      const isStatic = !imagePath.startsWith('http') && !imagePath.startsWith('blob:');
      if (isStatic) {
        console.log('[DEV-DIAGNOSTIC] Fallback static image used');
      } else {
        console.log('[DEV-DIAGNOSTIC] Resolved runtime image asset');
      }
    }
  }, [imagePath]);

  const initial = React.useMemo(() => {
    return name ? name.trim().charAt(0).toUpperCase() : '?';
  }, [name]);

  // Gradient themes matching rarity for the SVG fallback monograms
  const getMonogramGradient = () => {
    switch (rarity) {
      case 'legend':
        return { from: '#f59e0b', to: '#78350f', bg: 'bg-amber-955/20' };
      case 'black':
        return { from: '#64748b', to: '#0f172a', bg: 'bg-slate-900/40' };
      case 'gold':
        return { from: '#eab308', to: '#713f12', bg: 'bg-yellow-955/20' };
      case 'silver':
        return { from: '#cbd5e1', to: '#334155', bg: 'bg-slate-800/20' };
      case 'bronze':
        return { from: '#b45309', to: '#451a03', bg: 'bg-amber-955/10' };
      default:
        return { from: '#94a3b8', to: '#1e293b', bg: 'bg-slate-900/10' };
    }
  };

  const theme = getMonogramGradient();

  return (
    <div className={`relative w-full h-full flex items-center justify-center overflow-hidden ${className}`}>
      {/* 1. Loading Skeleton layer */}
      {isLoading && !hasError && (
        <div className="absolute inset-0 shimmer rounded-lg" />
      )}

      {/* 2. Primary Image layer */}
      {!hasError && imagePath ? (
        <img
          ref={imgRef}
          src={imagePath}
          alt={`Collectible Ball card: ${name}`}
          onLoad={() => setIsLoading(false)}
          onError={() => {
            setHasError(true);
            setIsLoading(false);
          }}
          className={`w-full h-full transition-all duration-300 ${
            objectFit === 'cover' ? 'object-cover' : 'object-contain'
          } ${
            isLoading ? 'scale-90 opacity-0' : 'scale-100 opacity-100'
          }`}
        />
      ) : null}

      {/* 3. High-Quality SVG Monogram Fallback layer */}
      {(hasError || !imagePath) && (
        <div className={`w-14 h-14 rounded-full flex items-center justify-center relative shadow-inner select-none ${theme.bg}`}>
          {/* Animated decorative spinning outer ring */}
          <div className="absolute inset-0 rounded-full border border-dashed border-slate-700/40 animate-[spin_40s_linear_infinite]" />
          
          <svg className="w-full h-full absolute inset-0 p-1" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <linearGradient id={`grad-${rarity}`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor={theme.from} />
                <stop offset="100%" stopColor={theme.to} />
              </linearGradient>
            </defs>
            {/* Styled Soccer Ball lines layout */}
            <circle cx="50" cy="50" r="45" stroke={`url(#grad-${rarity})`} strokeWidth="1.5" strokeDasharray="3 3" />
            <path d="M20 50C20 33.4315 33.4315 20 50 20" stroke={`url(#grad-${rarity})`} strokeWidth="0.75" />
            <path d="M50 80C33.4315 80 20 66.5685 20 50" stroke={`url(#grad-${rarity})`} strokeWidth="0.75" />
            <path d="M80 50C80 66.5685 66.5685 80 50 80" stroke={`url(#grad-${rarity})`} strokeWidth="0.75" />
            <path d="M50 20C66.5685 20 80 33.4315 80 50" stroke={`url(#grad-${rarity})`} strokeWidth="0.75" />
          </svg>

          {/* Letter initial styled */}
          <span 
            className="text-lg font-black tracking-tight z-10 font-mono drop-shadow-[0_2px_4px_rgba(0,0,0,0.5)]"
            style={{
              background: `linear-gradient(135deg, ${theme.from} 0%, #ffffff 100%)`,
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
            }}
          >
            {initial}
          </span>
        </div>
      )}
    </div>
  );
};

export default BallImage;
