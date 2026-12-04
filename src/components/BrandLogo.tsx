import React, { useState } from 'react';

export const OFFICIAL_LOGO_PATH = '/assets/aistudio/Gemini_Generated_Image_zblpobzblpobzblp_ca79622f.png';

interface BrandLogoProps {
  variant?: 'hero' | 'header';
  className?: string;
}

/**
 * Displays the official Arte & Brilho Serviços Automotivos logo asset
 * without redrawing or altering its original artwork.
 */
export const BrandLogo: React.FC<BrandLogoProps> = ({ variant = 'header', className = '' }) => {
  const [failed, setFailed] = useState(false);
  const isHero = variant === 'hero';

  if (failed) {
    return (
      <div className={`inline-flex flex-col items-center text-center select-none ${className}`}>
        <span
          className={`font-display font-extrabold tracking-tight text-[#E7C86A] ${
            isHero ? 'text-2xl sm:text-3xl' : 'text-xl sm:text-2xl'
          }`}
        >
          ARTE &amp; BRILHO
        </span>
        <span className="text-[10px] font-semibold tracking-[0.2em] text-[#E4E4E7] uppercase mt-1">
          SERVIÇOS AUTOMOTIVOS
        </span>
      </div>
    );
  }

  return (
    <div className={`inline-flex items-center justify-center select-none ${className}`}>
      <img
        src={OFFICIAL_LOGO_PATH}
        alt="Arte & Brilho Serviços Automotivos"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={
          isHero
            ? 'w-auto h-24 sm:h-28 max-w-full object-contain drop-shadow-[0_10px_24px_rgba(0,0,0,0.65)]'
            : 'w-auto h-20 sm:h-24 max-w-full object-contain drop-shadow-[0_6px_16px_rgba(0,0,0,0.5)]'
        }
      />
    </div>
  );
};

/**
 * Loads the official Arte & Brilho PNG asset onto a crisp white canvas
 * and returns a high-resolution data URL + natural aspect ratio for jsPDF.
 */
export async function renderBrandLogoPngDataUrl(): Promise<{
  dataUrl: string;
  aspectRatio: number;
}> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const natW = img.naturalWidth || 1344;
      const natH = img.naturalHeight || 756;
      const targetW = Math.min(640, natW);
      const targetH = Math.round((targetW / natW) * natH);
      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve({ dataUrl: '', aspectRatio: 16 / 9 });
        return;
      }
      ctx.clearRect(0, 0, targetW, targetH);
      ctx.drawImage(img, 0, 0, targetW, targetH);
      resolve({
        dataUrl: canvas.toDataURL('image/png'),
        aspectRatio: natW / natH,
      });
    };
    img.onerror = () => {
      resolve({ dataUrl: '', aspectRatio: 16 / 9 });
    };
    img.src = OFFICIAL_LOGO_PATH;
  });
}
