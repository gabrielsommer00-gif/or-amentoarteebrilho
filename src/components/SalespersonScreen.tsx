import React from 'react';
import { ArrowRight, Check, FileSignature, UserCheck } from 'lucide-react';
import { COMPANY_INFO, resolveSalespersonInfo, SALESPEOPLE } from '../types/quote';
import { SalespersonSignatureRecord } from '../types/signatures';
import { getExclusiveSignatureForSalesperson } from '../utils/signatureRegistry';
import { BrandLogo } from './BrandLogo';
import { QuoteFlowStep, StepProgressBar } from './StepProgressBar';

interface SalespersonScreenProps {
  selectedSalesperson: string;
  signatureRecords: SalespersonSignatureRecord[];
  hasInProgressQuote: boolean;
  onSelect: (salespersonId: string, name: string, phone: string) => void;
  onContinue: () => void;
  onNavigateStep: (step: QuoteFlowStep) => void;
  onOpenSignatureManagement: () => void;
}

export const SalespersonScreen: React.FC<SalespersonScreenProps> = ({
  selectedSalesperson,
  signatureRecords,
  hasInProgressQuote,
  onSelect,
  onContinue,
  onNavigateStep,
  onOpenSignatureManagement,
}) => {
  const resolvedSelected = resolveSalespersonInfo(selectedSalesperson);
  const canContinue = Boolean(resolvedSelected || selectedSalesperson.trim().length > 0);

  return (
    <div className="min-h-screen bg-[#06070A] flex flex-col items-center justify-center px-4 py-6 sm:py-10">
      <div className="w-full max-w-xl space-y-3">
        <StepProgressBar
          currentStep="salesperson"
          hasSalesperson={canContinue}
          onNavigate={onNavigateStep}
        />

        <main className="w-full bg-[#11141B] border border-white/10 rounded-2xl shadow-[0_24px_60px_rgba(0,0,0,0.75)] overflow-hidden">
          {/* Top corporate identity block with centered official logo */}
          <header className="px-6 pt-8 pb-6 sm:px-10 sm:pt-10 sm:pb-7 border-b border-white/10 flex flex-col items-center text-center bg-gradient-to-b from-[#171B24] to-[#11141B]">
            <BrandLogo variant="hero" />

            <h1 className="sr-only">{COMPANY_INFO.brandName}</h1>

            <div
              className="w-28 h-px mt-5 mb-3 bg-gradient-to-r from-transparent via-[#22D3EE]/55 to-transparent"
              aria-hidden="true"
            />

            <p className="text-xs sm:text-sm font-semibold tracking-[0.2em] text-[#E7C86A] uppercase">
              {COMPANY_INFO.systemSubtitle}
            </p>
          </header>

          {/* Salesperson Selection (Preserving exact vertical 3-card layout from reference) */}
          <section className="px-6 py-7 sm:px-10 sm:py-8">
            <div className="flex items-center justify-between gap-3 mb-4">
              <h2 className="font-display text-base sm:text-lg font-bold text-[#F4F4F5] tracking-tight">
                Selecione o vendedor responsável
              </h2>
              <UserCheck className="w-5 h-5 text-[#22D3EE]/80 shrink-0" aria-hidden="true" />
            </div>

            <div className="space-y-2.5" role="radiogroup" aria-label="Vendedor responsável">
              {SALESPEOPLE.map((person, index) => {
                const isSelected =
                  resolvedSelected?.id === person.id ||
                  selectedSalesperson.trim().toUpperCase() === person.name.toUpperCase();
                const numLabel = String(index + 1).padStart(2, '0');
                const exclusiveSig = getExclusiveSignatureForSalesperson(
                  person.name,
                  signatureRecords
                );
                const resolvedPhone = person.phone || '';

                return (
                  <button
                    key={person.id}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    onClick={() =>
                      onSelect(person.id, person.name, resolvedPhone || COMPANY_INFO.storePhone)
                    }
                    className={`w-full min-h-[60px] px-4 py-3.5 rounded-xl border text-left flex items-center justify-between gap-4 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37] focus-visible:ring-offset-2 focus-visible:ring-offset-[#11141B] active:scale-[0.99] cursor-pointer ${
                      isSelected
                        ? 'bg-[#1A1F2B] border-[#D4AF37] text-white shadow-[0_0_24px_rgba(212,175,55,0.16)]'
                        : 'bg-[#161A23] border-white/10 text-[#E4E4E7] hover:border-[#D4AF37]/45 hover:bg-[#1B202B]'
                    }`}
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <span
                        className={`font-mono-num text-xs font-semibold shrink-0 ${
                          isSelected ? 'text-[#22D3EE]' : 'text-[#71717A]'
                        }`}
                      >
                        {numLabel}.
                      </span>
                      <div className="min-w-0">
                        <span className="font-display text-base font-semibold tracking-wide truncate block">
                          {person.name}
                        </span>
                        <span className="text-[11px] text-[#A1A1AA] flex flex-wrap items-center gap-x-2">
                          <span className="font-mono-num text-[#E7C86A]/90">
                            {resolvedPhone ? `Tel.: ${resolvedPhone}` : `Loja: ${COMPANY_INFO.storePhone}`}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>
                            {exclusiveSig
                              ? `Assinatura ${exclusiveSig.id}`
                              : 'Assinatura inativa'}
                          </span>
                        </span>
                      </div>
                    </div>

                    <span
                      className={`w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 transition-colors ${
                        isSelected
                          ? 'bg-gradient-to-br from-[#E8CA6B] to-[#C2972B] border-[#E8CA6B] text-[#090B10]'
                          : 'bg-[#0D1016] border-white/20 text-transparent'
                      }`}
                      aria-hidden="true"
                    >
                      <Check className="w-4 h-4 stroke-[2.75]" />
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="mt-7">
              <button
                type="button"
                disabled={!canContinue}
                onClick={onContinue}
                className={`w-full min-h-[54px] px-6 py-3.5 rounded-xl font-display text-sm sm:text-base font-extrabold tracking-wider uppercase flex items-center justify-center gap-2.5 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37] focus-visible:ring-offset-2 focus-visible:ring-offset-[#11141B] ${
                  canContinue
                    ? 'bg-gradient-to-r from-[#E8CA6B] via-[#D4AF37] to-[#B98E23] text-[#090B10] hover:brightness-110 active:scale-[0.99] shadow-[0_10px_28px_rgba(212,175,55,0.25)] cursor-pointer'
                    : 'bg-[#1C212C] text-[#52525B] border border-white/5 cursor-not-allowed'
                }`}
              >
                <span>CONTINUAR</span>
                <ArrowRight className="w-5 h-5 shrink-0" aria-hidden="true" />
              </button>

              {hasInProgressQuote && (
                <p className="mt-3 text-center text-xs text-[#22D3EE]/90">
                  Há um orçamento em preenchimento salvo neste aparelho. Ao continuar, os dados serão mantidos.
                </p>
              )}

              <div className="mt-4 pt-4 border-t border-white/10 flex justify-center">
                <button
                  type="button"
                  onClick={onOpenSignatureManagement}
                  className="min-h-[42px] px-4 py-2 rounded-xl border border-white/10 bg-[#161A23] text-xs font-semibold text-[#D4D4D8] hover:border-[#D4AF37]/50 hover:text-[#E7C86A] inline-flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <FileSignature className="w-4 h-4 text-[#22D3EE] shrink-0" />
                  <span>Gerenciamento de Assinaturas</span>
                </button>
              </div>
            </div>
          </section>

          {/* Corporate Footer (strictly without website URL) */}
          <footer className="px-6 py-4 sm:px-10 bg-[#0C0E13] border-t border-white/10 text-center space-y-1">
            <p className="text-[11px] font-semibold text-[#D4AF37] tracking-wide">
              {COMPANY_INFO.legalName}
            </p>
            <p className="text-[11px] text-[#A1A1AA]">
              {COMPANY_INFO.address} · CNPJ: {COMPANY_INFO.cnpj}
            </p>
            <p className="text-[11px] text-[#A1A1AA]">
              Telefone oficial: {COMPANY_INFO.storePhone} · E-mail: {COMPANY_INFO.email}
            </p>
          </footer>
        </main>
      </div>
    </div>
  );
};
