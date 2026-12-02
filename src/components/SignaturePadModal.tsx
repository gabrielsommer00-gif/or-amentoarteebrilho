import React, { useEffect, useRef, useState } from 'react';
import { Check, Eraser, X } from 'lucide-react';

interface SignaturePadModalProps {
  title: string;
  initialImage?: string;
  onClose: () => void;
  onSave: (dataUrl: string) => void;
}

export const SignaturePadModal: React.FC<SignaturePadModalProps> = ({
  title,
  initialImage,
  onClose,
  onSave,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);
  const [hasStroke, setHasStroke] = useState(Boolean(initialImage));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // White canvas surface so exported PNG stays crisp and legible on white A4 PDF
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = '#E4E4E7';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(24, canvas.height - 34);
    ctx.lineTo(canvas.width - 24, canvas.height - 34);
    ctx.stroke();

    if (initialImage) {
      const img = new Image();
      img.onload = () => {
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      };
      img.src = initialImage;
    }
  }, [initialImage]);

  const getCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    canvas.setPointerCapture(e.pointerId);
    const { x, y } = getCoords(e);
    isDrawingRef.current = true;
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
    setHasStroke(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const { x, y } = getCoords(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const handlePointerUp = () => {
    isDrawingRef.current = false;
  };

  const handleClear = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = '#E4E4E7';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(24, canvas.height - 34);
    ctx.lineTo(canvas.width - 24, canvas.height - 34);
    ctx.stroke();
    setHasStroke(false);
  };

  const handleConfirm = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (!hasStroke) {
      onSave('');
      onClose();
      return;
    }
    onSave(canvas.toDataURL('image/png'));
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sig-modal-title"
    >
      <div className="w-full sm:max-w-lg bg-[#11141B] rounded-t-2xl sm:rounded-2xl border border-white/15 shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
          <h3 id="sig-modal-title" className="font-display text-base font-bold text-[#F4F4F5]">
            {title}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-[#A1A1AA] hover:bg-white/10 hover:text-white"
            aria-label="Fechar janela de assinatura"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-5 bg-[#0C0E13]">
          <p className="text-xs text-[#A1A1AA] mb-2.5">
            Assine com o dedo ou caneta no quadro abaixo:
          </p>
          <div className="border-2 border-[#D4AF37]/40 rounded-xl bg-white overflow-hidden touch-none">
            <canvas
              ref={canvasRef}
              width={640}
              height={240}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              className="w-full h-44 sm:h-48 cursor-crosshair block touch-none"
            />
          </div>
        </div>

        <div className="px-5 py-4 bg-[#11141B] border-t border-white/10 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleClear}
            className="min-h-[46px] px-4 py-2.5 rounded-xl border border-white/15 bg-[#161A23] text-sm font-semibold text-[#E4E4E7] hover:border-[#D4AF37]/50 flex items-center gap-2 whitespace-nowrap"
          >
            <Eraser className="w-4 h-4" />
            <span>Limpar</span>
          </button>

          <button
            type="button"
            onClick={handleConfirm}
            className="min-h-[46px] flex-1 sm:flex-initial px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#E8CA6B] via-[#D4AF37] to-[#B98E23] text-[#090B10] text-sm font-extrabold hover:brightness-110 flex items-center justify-center gap-2 whitespace-nowrap"
          >
            <Check className="w-4 h-4 stroke-[2.5]" />
            <span>Confirmar Assinatura</span>
          </button>
        </div>
      </div>
    </div>
  );
};
