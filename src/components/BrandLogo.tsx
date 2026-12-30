import React, { useState } from 'react';
import { DEFAULT_BRAND_LOGO } from '../data/defaults';

interface BrandLogoProps {
  logoUrl?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showText?: boolean;
  className?: string;
}

const SIZE_MAP = {
  sm: { img: 'h-7 sm:h-8', pad: 'px-2 py-1 rounded-lg' },
  md: { img: 'h-9 sm:h-10', pad: 'px-2.5 py-1.5 rounded-lg' },
  lg: { img: 'h-12 sm:h-14', pad: 'px-3.5 py-2 rounded-xl' },
  xl: { img: 'h-14 sm:h-20', pad: 'px-4 py-2.5 rounded-xl' },
};

export const BrandLogo: React.FC<BrandLogoProps> = ({
  logoUrl,
  size = 'md',
  className = '',
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const src =
    !imgFailed && logoUrl && logoUrl.includes('Splice_Sense_3X_Futuristic_Logo')
      ? logoUrl
      : DEFAULT_BRAND_LOGO;
  const dims = SIZE_MAP[size];

  return (
    <div
      className={`inline-flex items-center bg-white shadow-sm ring-1 ring-slate-200/80 shrink-0 ${dims.pad} ${className}`}
    >
      {!imgFailed ? (
        <img
          src={src}
          alt="SpliceSense-3X Official Logo"
          onError={() => setImgFailed(true)}
          className={`${dims.img} w-auto object-contain block`}
        />
      ) : (
        <span className="font-display font-bold tracking-wide text-[#0b1f3b] text-lg whitespace-nowrap px-1">
          SPLICE <span className="text-sky-600">SENSE</span>{' '}
          <span className="text-orange-500">3X</span>
        </span>
      )}
    </div>
  );
};
