import React from 'react';
import { Check } from 'lucide-react';

export type QuoteFlowStep = 'salesperson' | 'client' | 'quote' | 'review';

interface StepProgressBarProps {
  currentStep: QuoteFlowStep;
  hasSalesperson: boolean;
  onNavigate?: (target: QuoteFlowStep) => void;
}

const STEPS: { id: 'salesperson' | 'client' | 'quote'; number: number; label: string }[] = [
  { id: 'salesperson', number: 1, label: 'Vendedor' },
  { id: 'client', number: 2, label: 'Cliente e Veículo' },
  { id: 'quote', number: 3, label: 'Orçamento' },
];

export const StepProgressBar: React.FC<StepProgressBarProps> = ({
  currentStep,
  hasSalesperson,
  onNavigate,
}) => {
  const currentRank =
    currentStep === 'salesperson'
      ? 1
      : currentStep === 'client'
      ? 2
      : currentStep === 'quote'
      ? 3
      : 4;

  return (
    <nav
      aria-label="Progresso do orçamento"
      className="w-full bg-[#0C0E13] border border-white/10 rounded-xl px-3 py-2.5 sm:px-5 sm:py-3"
    >
      <ol className="grid grid-cols-3 gap-2 sm:gap-4 items-center">
        {STEPS.map((step) => {
          const isCompleted = currentRank > step.number;
          const isCurrent =
            (currentStep === 'salesperson' && step.number === 1) ||
            (currentStep === 'client' && step.number === 2) ||
            ((currentStep === 'quote' || currentStep === 'review') && step.number === 3);

          const isClickable =
            Boolean(onNavigate) &&
            (step.number === 1 || hasSalesperson) &&
            step.id !== currentStep;

          return (
            <li key={step.id} className="min-w-0">
              <button
                type="button"
                disabled={!isClickable}
                onClick={() => isClickable && onNavigate?.(step.id)}
                className={`w-full min-h-[40px] px-2 py-1.5 rounded-lg border text-left flex items-center gap-2 transition-colors ${
                  isCurrent
                    ? 'bg-[#171C26] border-[#D4AF37] text-[#F4F4F5]'
                    : isCompleted
                    ? 'bg-[#121720] border-[#22D3EE]/35 text-[#E4E4E7] hover:border-[#D4AF37]/60 cursor-pointer'
                    : 'bg-[#11141B] border-white/8 text-[#71717A]'
                } ${!isClickable ? 'cursor-default' : 'cursor-pointer'}`}
              >
                <span
                  className={`w-6 h-6 rounded-md font-mono-num text-xs font-extrabold flex items-center justify-center shrink-0 ${
                    isCompleted
                      ? 'bg-[#22D3EE] text-[#090B10]'
                      : isCurrent
                      ? 'bg-gradient-to-br from-[#E8CA6B] to-[#C2972B] text-[#090B10]'
                      : 'bg-[#181C26] text-[#71717A]'
                  }`}
                >
                  {isCompleted ? <Check className="w-3.5 h-3.5 stroke-[3]" /> : step.number}
                </span>
                <div className="min-w-0 flex-1">
                  <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#A1A1AA] truncate">
                    Etapa {step.number}
                  </span>
                  <span className="block text-xs font-bold truncate">
                    {step.label}
                  </span>
                </div>
              </button>
            </li>
          );
        })}
      </ol>

      <div className="mt-2 flex items-center justify-between text-[11px] text-[#A1A1AA] px-0.5">
        <span>
          {currentStep === 'salesperson' && 'Etapa 1 de 3 — Identificação do vendedor'}
          {currentStep === 'client' && 'Etapa 2 de 3 — Cadastro do cliente e veículo'}
          {currentStep === 'quote' && 'Etapa 3 de 3 — Montagem completa do orçamento'}
          {currentStep === 'review' && 'Etapa Final — Conferência e envio pelo WhatsApp'}
        </span>
        <span className="font-mono-num text-[#E7C86A] font-semibold whitespace-nowrap">
          {currentStep === 'review' ? 'Conferência' : `Passo ${Math.min(currentRank, 3)}/3`}
        </span>
      </div>
    </nav>
  );
};
