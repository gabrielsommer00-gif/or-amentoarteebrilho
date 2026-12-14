import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Car,
  CheckCircle2,
  Copy,
  RotateCcw,
  User,
} from 'lucide-react';
import { QuoteData, resolveSalespersonInfo } from '../types/quote';
import {
  formatPhoneBR,
  formatPlateBR,
  normalizeBrazilPhone,
} from '../utils/formatters';
import { BrandLogo } from './BrandLogo';
import { QuoteFlowStep, StepProgressBar } from './StepProgressBar';

interface ClientRegistrationScreenProps {
  quote: QuoteData;
  onChange: (updater: (prev: QuoteData) => QuoteData) => void;
  onBack: () => void;
  onContinue: () => void;
  onNavigateStep: (step: QuoteFlowStep) => void;
  onResetQuote: () => void;
}

export const ClientRegistrationScreen: React.FC<ClientRegistrationScreenProps> = ({
  quote,
  onChange,
  onBack,
  onContinue,
  onNavigateStep,
  onResetQuote,
}) => {
  const [validationError, setValidationError] = useState('');
  const [showResetConfirm, setShowResetConfirm] = useState(false);

  const salespersonInfo = useMemo(
    () => resolveSalespersonInfo(quote.salespersonId || quote.salesperson),
    [quote.salespersonId, quote.salesperson]
  );

  const phoneNorm = useMemo(
    () => normalizeBrazilPhone(quote.clientPhone),
    [quote.clientPhone]
  );
  const whatsappNorm = useMemo(
    () => normalizeBrazilPhone(quote.clientWhatsapp),
    [quote.clientWhatsapp]
  );

  const updateField = <K extends keyof QuoteData>(field: K, value: QuoteData[K]) => {
    setValidationError('');
    onChange((prev) => ({ ...prev, [field]: value }));
  };

  const handleVehiclePartChange = (
    field: 'vehicleBrand' | 'vehicleModel' | 'vehicleColor',
    value: string
  ) => {
    setValidationError('');
    onChange((prev) => {
      const nextBrand = field === 'vehicleBrand' ? value : prev.vehicleBrand;
      const nextModel = field === 'vehicleModel' ? value : prev.vehicleModel;
      const composed = [nextBrand.trim(), nextModel.trim()].filter(Boolean).join(' ');
      return {
        ...prev,
        [field]: value,
        vehicle: composed || prev.vehicle,
      };
    });
  };

  const handleCopyPhoneToWhatsapp = () => {
    if (!quote.clientPhone.trim()) return;
    updateField('clientWhatsapp', formatPhoneBR(quote.clientPhone));
  };

  const handleContinueClick = () => {
    if (!phoneNorm.isEmpty && !phoneNorm.isValid) {
      setValidationError(
        `Telefone inválido: ${phoneNorm.error || 'verifique o DDD e o número.'}`
      );
      return;
    }
    if (!whatsappNorm.isEmpty && !whatsappNorm.isValid) {
      setValidationError(
        `WhatsApp inválido: ${whatsappNorm.error || 'verifique o DDD e o número.'}`
      );
      return;
    }
    if (
      quote.clientEmail.trim() &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(quote.clientEmail.trim())
    ) {
      setValidationError('E-mail informado em formato inválido. Corrija ou deixe em branco.');
      return;
    }

    setValidationError('');
    onContinue();
  };

  return (
    <div className="min-h-screen bg-[#06070A] text-[#F4F4F5] pb-12">
      {/* Compact Sticky Top Bar */}
      <header className="sticky top-0 z-30 h-14 bg-[#0B0D12]/95 backdrop-blur-md border-b border-white/10 px-3 sm:px-6 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[44px] px-2.5 -ml-1 rounded-xl text-sm font-semibold text-[#E4E4E7] hover:bg-white/5 hover:text-[#E7C86A] flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4 text-[#D4AF37] shrink-0" />
          <span>Voltar</span>
        </button>

        <div className="flex items-center gap-2 min-w-0">
          <span className="text-xs font-mono-num text-[#22D3EE] whitespace-nowrap">
            O.S. #{quote.osNumber}
          </span>
          <span className="text-white/20 hidden sm:inline" aria-hidden="true">
            ·
          </span>
          <span className="text-xs font-semibold text-[#E7C86A] truncate hidden sm:inline">
            {salespersonInfo?.displayName || quote.salesperson}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setShowResetConfirm(true)}
          className="min-h-[44px] px-3 rounded-xl text-xs sm:text-sm font-semibold text-[#D4D4D8] hover:bg-white/5 hover:text-[#E7C86A] flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
        >
          <RotateCcw className="w-4 h-4 text-[#22D3EE]/80 shrink-0" />
          <span>Novo</span>
        </button>
      </header>

      <main className="max-w-3xl mx-auto px-3 sm:px-6 pt-4 sm:pt-6 space-y-4">
        <StepProgressBar
          currentStep="client"
          hasSalesperson={Boolean(quote.salesperson.trim())}
          onNavigate={onNavigateStep}
        />

        <article className="bg-[#11141B] border border-white/10 rounded-2xl shadow-[0_24px_60px_rgba(0,0,0,0.75)] overflow-hidden">
          {/* Header with Centered Logo & Salesperson Badge */}
          <section className="px-4 py-5 sm:px-8 sm:py-6 border-b border-white/10 bg-gradient-to-b from-[#171B24] to-[#11141B] flex flex-col items-center text-center">
            <BrandLogo variant="header" />
            <h1 className="font-display text-base sm:text-lg font-extrabold text-[#F4F4F5] mt-3">
              Tela 2 · Cadastro do Cliente e Veículo
            </h1>
            <p className="text-xs text-[#A1A1AA] mt-1">
              Consultor:{' '}
              <strong className="text-[#E7C86A]">
                {salespersonInfo?.name || quote.salesperson}
              </strong>
              {' · '}
              <span className="font-mono-num">
                {quote.salespersonPhone || salespersonInfo?.phone}
              </span>
            </p>
          </section>

          {/* DADOS DO CLIENTE */}
          <section className="p-4 sm:p-6 border-b border-white/10 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <User className="w-4 h-4 text-[#D4AF37]" aria-hidden="true" />
                <h2 className="font-display text-xs sm:text-sm font-bold uppercase tracking-[0.14em] text-[#E7C86A]">
                  Dados do Cliente
                </h2>
              </div>
              <span className="text-[11px] text-[#A1A1AA]">Campos opcionais não travam o avanço</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2 p-3 rounded-xl bg-[#161A23] border border-white/10 focus-within:border-[#D4AF37]/70 transition-colors">
                <label
                  htmlFor="reg-client-name"
                  className="block text-[11px] font-bold uppercase tracking-wider text-[#A1A1AA] mb-1"
                >
                  Nome completo
                </label>
                <input
                  id="reg-client-name"
                  type="text"
                  value={quote.clientName}
                  onChange={(e) => updateField('clientName', e.target.value)}
                  placeholder="Nome completo do cliente"
                  className="w-full min-h-[42px] text-sm sm:text-base font-medium text-[#F4F4F5] placeholder:text-[#52525B] bg-transparent border-0 p-0 focus:outline-none"
                />
              </div>

              <div className="p-3 rounded-xl bg-[#161A23] border border-white/10 focus-within:border-[#D4AF37]/70 transition-colors">
                <label
                  htmlFor="reg-client-phone"
                  className="block text-[11px] font-bold uppercase tracking-wider text-[#A1A1AA] mb-1"
                >
                  Telefone
                </label>
                <input
                  id="reg-client-phone"
                  type="tel"
                  inputMode="tel"
                  value={quote.clientPhone}
                  onChange={(e) => updateField('clientPhone', formatPhoneBR(e.target.value))}
                  placeholder="(11) 99999-9999"
                  className="w-full min-h-[42px] font-mono-num text-sm sm:text-base font-medium text-[#F4F4F5] placeholder:text-[#52525B] bg-transparent border-0 p-0 focus:outline-none"
                />
                {!phoneNorm.isEmpty && (
                  <p
                    className={`mt-1 text-[11px] ${
                      phoneNorm.isValid ? 'text-[#22D3EE]' : 'text-red-400'
                    }`}
                  >
                    {phoneNorm.isValid
                      ? `Normalizado: ${phoneNorm.internationalFormatted}`
                      : phoneNorm.error}
                  </p>
                )}
              </div>

              <div className="p-3 rounded-xl bg-[#161A23] border border-white/10 focus-within:border-[#D4AF37]/70 transition-colors">
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label
                    htmlFor="reg-client-whatsapp"
                    className="block text-[11px] font-bold uppercase tracking-wider text-[#A1A1AA]"
                  >
                    WhatsApp (para envio)
                  </label>
                  {quote.clientPhone.trim() && (
                    <button
                      type="button"
                      onClick={handleCopyPhoneToWhatsapp}
                      className="text-[11px] font-semibold text-[#22D3EE] hover:text-[#E7C86A] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Copy className="w-3 h-3" />
                      <span>Mesmo nº</span>
                    </button>
                  )}
                </div>
                <input
                  id="reg-client-whatsapp"
                  type="tel"
                  inputMode="tel"
                  value={quote.clientWhatsapp}
                  onChange={(e) => updateField('clientWhatsapp', formatPhoneBR(e.target.value))}
                  placeholder="(11) 99999-9999"
                  className="w-full min-h-[42px] font-mono-num text-sm sm:text-base font-medium text-[#F4F4F5] placeholder:text-[#52525B] bg-transparent border-0 p-0 focus:outline-none"
                />
                {!whatsappNorm.isEmpty && (
                  <p
                    className={`mt-1 text-[11px] flex items-center gap-1 ${
                      whatsappNorm.isValid ? 'text-[#22D3EE]' : 'text-red-400'
                    }`}
                  >
                    {whatsappNorm.isValid && <CheckCircle2 className="w-3 h-3 shrink-0" />}
                    <span>
                      {whatsappNorm.isValid
                        ? `Formato internacional: ${whatsappNorm.internationalDigits}`
                        : whatsappNorm.error}
                    </span>
                  </p>
                )}
              </div>

              <div className="sm:col-span-2 p-3 rounded-xl bg-[#161A23] border border-white/10 focus-within:border-[#D4AF37]/70 transition-colors">
                <label
                  htmlFor="reg-client-email"
                  className="block text-[11px] font-bold uppercase tracking-wider text-[#A1A1AA] mb-1"
                >
                  E-mail (quando disponível)
                </label>
                <input
                  id="reg-client-email"
                  type="email"
                  inputMode="email"
                  value={quote.clientEmail}
                  onChange={(e) => updateField('clientEmail', e.target.value)}
                  placeholder="cliente@email.com (opcional)"
                  className="w-full min-h-[42px] text-sm sm:text-base font-medium text-[#F4F4F5] placeholder:text-[#52525B] bg-transparent border-0 p-0 focus:outline-none"
                />
              </div>
            </div>
          </section>

          {/* DADOS DO VEÍCULO */}
          <section className="p-4 sm:p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Car className="w-4 h-4 text-[#D4AF37]" aria-hidden="true" />
              <h2 className="font-display text-xs sm:text-sm font-bold uppercase tracking-[0.14em] text-[#E7C86A]">
                Dados do Veículo
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3 rounded-xl bg-[#161A23] border border-white/10 focus-within:border-[#D4AF37]/70 transition-colors">
                <label
                  htmlFor="reg-vehicle-brand"
                  className="block text-[11px] font-bold uppercase tracking-wider text-[#A1A1AA] mb-1"
                >
                  Marca
                </label>
                <input
                  id="reg-vehicle-brand"
                  type="text"
                  value={quote.vehicleBrand}
                  onChange={(e) => handleVehiclePartChange('vehicleBrand', e.target.value)}
                  placeholder="Ex.: Toyota, Honda, VW..."
                  className="w-full min-h-[42px] text-sm sm:text-base font-medium text-[#F4F4F5] placeholder:text-[#52525B] bg-transparent border-0 p-0 focus:outline-none"
                />
              </div>

              <div className="p-3 rounded-xl bg-[#161A23] border border-white/10 focus-within:border-[#D4AF37]/70 transition-colors">
                <label
                  htmlFor="reg-vehicle-model"
                  className="block text-[11px] font-bold uppercase tracking-wider text-[#A1A1AA] mb-1"
                >
                  Modelo
                </label>
                <input
                  id="reg-vehicle-model"
                  type="text"
                  value={quote.vehicleModel || (!quote.vehicleBrand ? quote.vehicle : '')}
                  onChange={(e) => handleVehiclePartChange('vehicleModel', e.target.value)}
                  placeholder="Ex.: Corolla, Civic, Polo..."
                  className="w-full min-h-[42px] text-sm sm:text-base font-medium text-[#F4F4F5] placeholder:text-[#52525B] bg-transparent border-0 p-0 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 rounded-xl bg-[#161A23] border border-white/10 focus-within:border-[#D4AF37]/70 transition-colors">
                  <label
                    htmlFor="reg-vehicle-year"
                    className="block text-[11px] font-bold uppercase tracking-wider text-[#A1A1AA] mb-1"
                  >
                    Ano
                  </label>
                  <input
                    id="reg-vehicle-year"
                    type="text"
                    inputMode="numeric"
                    value={quote.year}
                    onChange={(e) =>
                      updateField('year', e.target.value.replace(/[^\d/]/g, '').slice(0, 9))
                    }
                    placeholder="2023"
                    className="w-full min-h-[42px] font-mono-num text-sm sm:text-base font-medium text-[#F4F4F5] placeholder:text-[#52525B] bg-transparent border-0 p-0 focus:outline-none"
                  />
                </div>

                <div className="p-3 rounded-xl bg-[#161A23] border border-white/10 focus-within:border-[#D4AF37]/70 transition-colors">
                  <label
                    htmlFor="reg-vehicle-plate"
                    className="block text-[11px] font-bold uppercase tracking-wider text-[#A1A1AA] mb-1"
                  >
                    Placa
                  </label>
                  <input
                    id="reg-vehicle-plate"
                    type="text"
                    value={quote.plate}
                    onChange={(e) => updateField('plate', formatPlateBR(e.target.value))}
                    placeholder="ABC-1D23"
                    maxLength={8}
                    className="w-full min-h-[42px] font-mono-num uppercase text-sm sm:text-base font-bold text-[#E7C86A] placeholder:text-[#52525B] bg-transparent border-0 p-0 focus:outline-none"
                  />
                </div>
              </div>

              <div className="p-3 rounded-xl bg-[#161A23] border border-white/10 focus-within:border-[#D4AF37]/70 transition-colors">
                <label
                  htmlFor="reg-vehicle-color"
                  className="block text-[11px] font-bold uppercase tracking-wider text-[#A1A1AA] mb-1"
                >
                  Cor
                </label>
                <input
                  id="reg-vehicle-color"
                  type="text"
                  value={quote.vehicleColor}
                  onChange={(e) => handleVehiclePartChange('vehicleColor', e.target.value)}
                  placeholder="Ex.: Prata, Preto, Branco..."
                  className="w-full min-h-[42px] text-sm sm:text-base font-medium text-[#F4F4F5] placeholder:text-[#52525B] bg-transparent border-0 p-0 focus:outline-none"
                />
              </div>
            </div>

            {validationError && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-red-950/50 border border-red-500/40 text-xs sm:text-sm text-red-200"
              >
                {validationError}
              </div>
            )}
          </section>

          {/* Navigation Footer: VOLTAR + CONTINUAR */}
          <footer className="p-4 sm:px-6 bg-[#0C0E13] border-t border-white/10 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <button
              type="button"
              onClick={onBack}
              className="min-h-[50px] px-5 py-3 rounded-xl border border-white/15 bg-[#161A23] text-sm font-bold uppercase tracking-wide text-[#E4E4E7] hover:border-[#D4AF37]/60 hover:text-[#E7C86A] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" />
              <span>VOLTAR</span>
            </button>

            <button
              type="button"
              onClick={handleContinueClick}
              className="min-h-[52px] px-7 py-3 rounded-xl bg-gradient-to-r from-[#E8CA6B] via-[#D4AF37] to-[#B98E23] text-[#090B10] font-display text-sm sm:text-base font-extrabold uppercase tracking-wider hover:brightness-110 active:scale-[0.99] inline-flex items-center justify-center gap-2 shadow-[0_10px_28px_rgba(212,175,55,0.22)] transition-all cursor-pointer"
            >
              <span>CONTINUAR PARA O ORÇAMENTO</span>
              <ArrowRight className="w-5 h-5 shrink-0" />
            </button>
          </footer>
        </article>
      </main>

      {showResetConfirm && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reset-client-modal-title"
        >
          <div className="w-full sm:max-w-md bg-[#11141B] rounded-t-2xl sm:rounded-2xl border border-white/15 shadow-2xl p-5 sm:p-6">
            <h3 id="reset-client-modal-title" className="font-display text-lg font-bold text-[#F4F4F5]">
              Iniciar novo orçamento?
            </h3>
            <p className="mt-2 text-sm text-[#A1A1AA]">
              Todos os dados preenchidos serão limpos para começar uma nova ficha com um novo número de O.S.
            </p>
            <div className="mt-5 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setShowResetConfirm(false)}
                className="min-h-[48px] px-4 py-2.5 rounded-xl border border-white/15 bg-[#161A23] text-sm font-semibold text-[#E4E4E7] hover:border-[#D4AF37]/50"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowResetConfirm(false);
                  onResetQuote();
                }}
                className="min-h-[48px] px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#E8CA6B] via-[#D4AF37] to-[#B98E23] text-[#090B10] text-sm font-extrabold hover:brightness-110"
              >
                Confirmar novo orçamento
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
