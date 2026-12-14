import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ClipboardCheck,
  FileSignature,
  PenTool,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  COMPANY_INFO,
  DiscountType,
  QuoteData,
  resolveSalespersonInfo,
  ServiceRow,
} from '../types/quote';
import { SalespersonSignatureRecord } from '../types/signatures';
import {
  addDaysToIsoDateBR,
  formatBRL,
  formatBRLNumberOnly,
  formatIsoDateToBR,
  normalizeBrazilPhone,
  parseCurrencyInput,
} from '../utils/formatters';
import {
  buildVehicleDisplayName,
  calculateQuoteTotals,
  isServiceRowActive,
} from '../utils/quoteCalculations';
import { getExclusiveSignatureForSalesperson } from '../utils/signatureRegistry';
import { BrandLogo } from './BrandLogo';
import { FunilariaSection } from './FunilariaSection';
import { SignaturePadModal } from './SignaturePadModal';
import { QuoteFlowStep, StepProgressBar } from './StepProgressBar';

interface QuoteSheetProps {
  quote: QuoteData;
  signatureRecords: SalespersonSignatureRecord[];
  onChange: (updater: (prev: QuoteData) => QuoteData) => void;
  onBackToSalesperson: () => void;
  onBackToClient: () => void;
  onFinalizeQuote: () => void;
  onNavigateStep: (step: QuoteFlowStep) => void;
  onResetQuote: () => void;
  onOpenSignatureManagement: () => void;
}

const PAYMENT_SUGGESTIONS = [
  'Pix',
  'Cartão de Crédito',
  'Cartão de Débito',
  'Dinheiro',
  'Transferência Bancária',
];

export const QuoteSheet: React.FC<QuoteSheetProps> = ({
  quote,
  signatureRecords,
  onChange,
  onBackToSalesperson,
  onBackToClient,
  onFinalizeQuote,
  onNavigateStep,
  onResetQuote,
  onOpenSignatureManagement,
}) => {
  const [signatureTarget, setSignatureTarget] = useState<'tech' | 'client' | null>(null);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [serviceSearch, setServiceSearch] = useState('');
  const [serviceFilterMode, setServiceFilterMode] = useState<'all' | 'active'>('all');
  const [finalizeWarning, setFinalizeWarning] = useState('');

  const salespersonInfo = useMemo(
    () => resolveSalespersonInfo(quote.salespersonId || quote.salesperson),
    [quote.salespersonId, quote.salesperson]
  );

  const resolvedSalespersonPhone =
    quote.salespersonPhone || salespersonInfo?.phone || COMPANY_INFO.storePhone;

  const exclusiveSignature = useMemo(
    () => getExclusiveSignatureForSalesperson(quote.salesperson, signatureRecords),
    [quote.salesperson, signatureRecords]
  );

  const totals = useMemo(() => calculateQuoteTotals(quote), [quote]);

  const filteredServices = useMemo(() => {
    const q = serviceSearch.trim().toLowerCase();
    return quote.services.filter((row) => {
      if (serviceFilterMode === 'active' && !isServiceRowActive(row)) {
        return false;
      }
      if (!q) return true;
      return (
        row.name.toLowerCase().includes(q) ||
        row.pecas.toLowerCase().includes(q) ||
        row.martelinhoNote.toLowerCase().includes(q) ||
        row.pinturaNote.toLowerCase().includes(q)
      );
    });
  }, [quote.services, serviceSearch, serviceFilterMode]);

  const validUntilBR = useMemo(
    () => addDaysToIsoDateBR(quote.date, quote.validityDays || 30),
    [quote.date, quote.validityDays]
  );

  const vehicleDisplay = useMemo(() => buildVehicleDisplayName(quote), [quote]);

  const clientPhoneDisplay = useMemo(() => {
    const wa = normalizeBrazilPhone(quote.clientWhatsapp);
    if (!wa.isEmpty && wa.isValid) return wa.nationalFormatted;
    const ph = normalizeBrazilPhone(quote.clientPhone);
    if (!ph.isEmpty && ph.isValid) return ph.nationalFormatted;
    return quote.clientWhatsapp || quote.clientPhone || '-';
  }, [quote.clientWhatsapp, quote.clientPhone]);

  const updateField = <K extends keyof QuoteData>(field: K, value: QuoteData[K]) => {
    setFinalizeWarning('');
    onChange((prev) => ({ ...prev, [field]: value }));
  };

  const updateService = (id: string, patch: Partial<ServiceRow>) => {
    setFinalizeWarning('');
    onChange((prev) => ({
      ...prev,
      services: prev.services.map((row) => (row.id === id ? { ...row, ...patch } : row)),
    }));
  };

  const handleValorChange = (id: string, rawInput: string) => {
    const sanitized = rawInput.replace(/[^\d.,]/g, '');
    const numeric = parseCurrencyInput(sanitized);
    updateService(id, {
      valorInput: sanitized,
      valor: numeric,
    });
  };

  const handleValorBlur = (row: ServiceRow) => {
    if (row.valor > 0) {
      updateService(row.id, {
        valorInput: formatBRLNumberOnly(row.valor),
      });
    } else {
      updateService(row.id, {
        valorInput: '',
        valor: 0,
      });
    }
  };

  const handleDiscountInputChange = (raw: string) => {
    const sanitized = raw.replace(/[^\d.,]/g, '');
    const numeric = parseCurrencyInput(sanitized);
    onChange((prev) => ({
      ...prev,
      discountInput: sanitized,
      discountValue: prev.discountType === 'percent' ? Math.min(100, numeric) : numeric,
    }));
  };

  const handleDiscountBlur = () => {
    if (quote.discountValue > 0) {
      updateField('discountInput', formatBRLNumberOnly(quote.discountValue));
    } else {
      onChange((prev) => ({ ...prev, discountInput: '', discountValue: 0 }));
    }
  };

  const handleDiscountTypeChange = (nextType: DiscountType) => {
    onChange((prev) => {
      const clampedVal =
        nextType === 'percent' ? Math.min(100, prev.discountValue) : prev.discountValue;
      return {
        ...prev,
        discountType: nextType,
        discountValue: clampedVal,
        discountInput: clampedVal > 0 ? formatBRLNumberOnly(clampedVal) : '',
      };
    });
  };

  const handleAddCustomService = () => {
    onChange((prev) => {
      const nextOrder = prev.services.length + 1;
      const newRow: ServiceRow = {
        id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        order: nextOrder,
        name: '',
        isCustom: true,
        martelinho: false,
        martelinhoNote: '',
        pintura: false,
        pinturaNote: '',
        pecas: '',
        valor: 0,
        valorInput: '',
      };
      return {
        ...prev,
        services: [...prev.services, newRow],
      };
    });
  };

  const handleRemoveCustomService = (id: string) => {
    onChange((prev) => ({
      ...prev,
      services: prev.services
        .filter((row) => row.id !== id)
        .map((row, idx) => ({ ...row, order: idx + 1 })),
    }));
  };

  const handleFinalizeClick = () => {
    if (!quote.salesperson.trim()) {
      setFinalizeWarning('Selecione o vendedor responsável na Etapa 1 antes de finalizar.');
      return;
    }
    if (totals.lineItems.length === 0) {
      setFinalizeWarning(
        'Adicione ou preencha ao menos um serviço ou peça de funilaria antes de finalizar o orçamento.'
      );
      return;
    }
    setFinalizeWarning('');
    updateField('finalizedAt', new Date().toISOString());
    onFinalizeQuote();
  };

  return (
    <div className="min-h-screen bg-[#06070A] text-[#F4F4F5] pb-12">
      {/* Compact Sticky Top Utility Bar (<= 56px) */}
      <header className="sticky top-0 z-30 h-14 bg-[#0B0D12]/95 backdrop-blur-md border-b border-white/10 px-3 sm:px-6 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBackToClient}
          className="min-h-[44px] px-2.5 -ml-1 rounded-xl text-sm font-semibold text-[#E4E4E7] hover:bg-white/5 hover:text-[#E7C86A] flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4 text-[#D4AF37] shrink-0" />
          <span>Voltar</span>
        </button>

        <div className="flex items-center gap-2 min-w-0">
          <span className="text-[11px] font-mono-num text-[#22D3EE] hidden sm:inline whitespace-nowrap">
            O.S. #{quote.osNumber}
          </span>
          <span className="text-white/20 hidden sm:inline" aria-hidden="true">
            ·
          </span>
          <span className="text-xs text-[#A1A1AA] hidden sm:inline whitespace-nowrap">Total:</span>
          <span className="font-mono-num text-sm sm:text-base font-bold text-[#E7C86A] whitespace-nowrap">
            {formatBRL(totals.totalGeneral)}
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

      <main className="max-w-5xl mx-auto px-2 sm:px-5 pt-3 sm:pt-5 space-y-4">
        <StepProgressBar
          currentStep="quote"
          hasSalesperson={Boolean(quote.salesperson.trim())}
          onNavigate={onNavigateStep}
        />

        <article className="bg-[#11141B] border border-white/10 rounded-2xl shadow-[0_24px_60px_rgba(0,0,0,0.75)] overflow-hidden">
          {/* Corporate Header */}
          <section className="bg-gradient-to-b from-[#171B24] to-[#11141B] border-b border-white/10 px-4 py-5 sm:px-8 sm:py-6">
            <div className="flex flex-col items-center text-center">
              <BrandLogo variant="header" />

              <div
                className="w-36 h-px mt-4 mb-3 bg-gradient-to-r from-transparent via-[#22D3EE]/55 to-transparent"
                aria-hidden="true"
              />

              <p className="text-xs sm:text-sm font-bold tracking-wide text-[#E7C86A]">
                {COMPANY_INFO.legalName}
              </p>
              <p className="mt-1 text-[11px] sm:text-xs text-[#A1A1AA]">
                Endereço: {COMPANY_INFO.address}
              </p>
              <p className="mt-0.5 text-[11px] sm:text-xs text-[#A1A1AA] flex flex-wrap items-center justify-center gap-x-2.5 gap-y-0.5">
                <span>CNPJ: {COMPANY_INFO.cnpj}</span>
                <span aria-hidden="true">·</span>
                <span>E-mail: {COMPANY_INFO.email}</span>
                <span aria-hidden="true">·</span>
                <span>Tel. Oficial: {COMPANY_INFO.storePhone}</span>
              </p>
            </div>
          </section>

          {/* ===============================================================
              SEÇÃO A — IDENTIFICAÇÃO DO ORÇAMENTO
              =============================================================== */}
          <section className="p-4 sm:p-6 border-b border-white/10 bg-[#0F1218] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-xs sm:text-sm font-bold uppercase tracking-[0.14em] text-[#E7C86A]">
                Seção A · Identificação do Orçamento
              </h2>
              <span className="text-[11px] text-[#A1A1AA]">
                Tela 3 · Orçamento Completo
              </span>
            </div>

            {/* Editable O.S. Number & Date + Quick Seller/Client Summary */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="p-3 rounded-xl bg-[#161A23] border border-[#D4AF37]/25">
                <label
                  htmlFor="os-number"
                  className="block text-[10px] font-bold uppercase tracking-wider text-[#22D3EE] mb-1"
                >
                  Número da O.S.
                </label>
                <div className="relative flex items-center">
                  <span className="absolute left-2.5 font-mono-num text-xs font-bold text-[#D4AF37]">
                    #
                  </span>
                  <input
                    id="os-number"
                    type="text"
                    value={quote.osNumber}
                    onChange={(e) =>
                      updateField(
                        'osNumber',
                        e.target.value.toUpperCase().replace(/[^A-Z0-9-/]/g, '').slice(0, 14)
                      )
                    }
                    className="w-full min-h-[38px] pl-6 pr-2.5 rounded-lg bg-[#0C0E13] border border-white/10 font-mono-num text-sm font-bold text-[#F4F4F5] focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>
              </div>

              <div className="p-3 rounded-xl bg-[#161A23] border border-white/10">
                <label
                  htmlFor="quote-date"
                  className="block text-[10px] font-bold uppercase tracking-wider text-[#A1A1AA] mb-1"
                >
                  Data do Orçamento
                </label>
                <input
                  id="quote-date"
                  type="date"
                  value={quote.date}
                  onChange={(e) => updateField('date', e.target.value)}
                  className="w-full min-h-[38px] px-2.5 rounded-lg bg-[#0C0E13] border border-white/10 font-mono-num text-sm font-semibold text-[#F4F4F5] scheme-dark focus:outline-none focus:border-[#D4AF37]"
                />
              </div>

              <div className="p-3 rounded-xl bg-[#161A23] border border-white/10 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-[#A1A1AA] mb-0.5">
                    Vendedor Responsável
                  </span>
                  <span className="text-sm font-bold text-[#E7C86A] truncate block">
                    {salespersonInfo?.name || quote.salesperson}
                  </span>
                  <span className="font-mono-num text-[11px] text-[#A1A1AA] block">
                    {resolvedSalespersonPhone}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onBackToSalesperson}
                  className="min-h-[36px] px-2.5 py-1 rounded-lg border border-white/15 bg-[#0C0E13] text-xs font-semibold text-[#E4E4E7] hover:border-[#D4AF37]/60 hover:text-[#E7C86A] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Trocar
                </button>
              </div>

              <div className="p-3 rounded-xl bg-[#161A23] border border-white/10 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-[#A1A1AA] mb-0.5">
                    Validade
                  </span>
                  <span className="text-sm font-bold text-[#F4F4F5] block">
                    {quote.validityDays || 30} dias
                  </span>
                  <span className="text-[11px] text-[#A1A1AA] block">
                    Até {validUntilBR}
                  </span>
                </div>
              </div>
            </div>

            {/* Client & Vehicle Identification Strip */}
            <div className="p-3.5 rounded-xl bg-[#161A23] border border-white/10 flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 flex-1">
                <div>
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-[#A1A1AA]">
                    Cliente
                  </span>
                  <span className="text-sm font-bold text-white block truncate">
                    {quote.clientName.trim() || 'Não informado'}
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-[#A1A1AA]">
                    Telefone / WhatsApp
                  </span>
                  <span className="font-mono-num text-sm font-semibold text-[#E4E4E7] block truncate">
                    {clientPhoneDisplay}
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-[#A1A1AA]">
                    Veículo
                  </span>
                  <span className="text-sm font-semibold text-[#E4E4E7] block truncate">
                    {vehicleDisplay || 'Não informado'}
                    {quote.year ? ` (${quote.year})` : ''}
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-[#A1A1AA]">
                    Placa
                  </span>
                  <span className="font-mono-num text-sm font-bold text-[#E7C86A] block uppercase">
                    {quote.plate.trim() || '-'}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={onBackToClient}
                className="min-h-[40px] px-3.5 py-2 rounded-lg border border-white/15 bg-[#0C0E13] text-xs font-semibold text-[#E4E4E7] hover:border-[#D4AF37]/60 hover:text-[#E7C86A] whitespace-nowrap shrink-0 cursor-pointer"
              >
                Editar Cliente / Veículo
              </button>
            </div>
          </section>

          {/* ===============================================================
              SEÇÃO B — SELEÇÃO DE SERVIÇOS (All 16+ existing services preserved)
              =============================================================== */}
          <section>
            <div className="px-4 sm:px-6 py-3.5 bg-[#0C0E13] border-b border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-xs sm:text-sm font-bold uppercase tracking-[0.14em] text-[#E7C86A]">
                  Seção B · Seleção de Serviços
                </h2>
                <span className="text-xs font-medium text-[#22D3EE]/90">
                  {totals.activeServices.length === 1
                    ? '1 serviço preenchido'
                    : `${totals.activeServices.length} serviços preenchidos`}
                  {' · '}
                  Subtotal {formatBRL(totals.servicesSubtotal)}
                </span>
              </div>

              {/* Filter & Search controls to quickly locate any service */}
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 sm:w-52">
                  <Search className="w-3.5 h-3.5 text-[#71717A] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={serviceSearch}
                    onChange={(e) => setServiceSearch(e.target.value)}
                    placeholder="Localizar serviço..."
                    aria-label="Localizar serviço"
                    className="w-full min-h-[38px] pl-8 pr-2.5 rounded-lg bg-[#161A23] border border-white/10 text-xs text-[#F4F4F5] placeholder:text-[#71717A] focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>

                <div className="flex items-center p-0.5 rounded-lg bg-[#161A23] border border-white/10">
                  <button
                    type="button"
                    onClick={() => setServiceFilterMode('all')}
                    className={`min-h-[34px] px-2.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                      serviceFilterMode === 'all'
                        ? 'bg-[#D4AF37] text-[#090B10]'
                        : 'text-[#A1A1AA] hover:text-white'
                    }`}
                  >
                    Todos ({quote.services.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setServiceFilterMode('active')}
                    className={`min-h-[34px] px-2.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                      serviceFilterMode === 'active'
                        ? 'bg-[#D4AF37] text-[#090B10]'
                        : 'text-[#A1A1AA] hover:text-white'
                    }`}
                  >
                    Selecionados ({totals.activeServices.length})
                  </button>
                </div>
              </div>
            </div>

            {filteredServices.length === 0 ? (
              <div className="p-6 text-center text-sm text-[#A1A1AA] bg-[#11141B]">
                Nenhum serviço corresponde ao filtro atual.{' '}
                <button
                  type="button"
                  onClick={() => {
                    setServiceSearch('');
                    setServiceFilterMode('all');
                  }}
                  className="text-[#E7C86A] font-semibold underline cursor-pointer"
                >
                  Mostrar todos os serviços
                </button>
              </div>
            ) : (
              <>
                {/* DESKTOP TABLE VIEW (md and up) */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full border-collapse text-left">
                    <thead>
                      <tr className="bg-[#161A23] border-b border-white/10 text-[11px] font-bold uppercase tracking-wider text-[#D4AF37]">
                        <th className="py-3 px-4 border-r border-white/10 w-[30%]">
                          Serviço / Item
                        </th>
                        <th className="py-3 px-2 border-r border-white/10 text-center w-[15%]">
                          Martelinho
                        </th>
                        <th className="py-3 px-2 border-r border-white/10 text-center w-[15%]">
                          Pintura
                        </th>
                        <th className="py-3 px-3 border-r border-white/10 w-[24%]">Peças</th>
                        <th className="py-3 px-4 text-right w-[16%]">Valor (R$)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredServices.map((row) => {
                        const isFilled = isServiceRowActive(row);
                        const idx = quote.services.findIndex((s) => s.id === row.id);

                        return (
                          <tr
                            key={row.id}
                            className={`border-b border-white/8 transition-colors ${
                              isFilled ? 'bg-[#171C26]' : 'bg-[#11141B] hover:bg-[#151922]'
                            }`}
                          >
                            {/* Service Name */}
                            <td className="py-2.5 px-4 border-r border-white/8 align-middle">
                              {row.isCustom ? (
                                <div className="flex items-center gap-1.5">
                                  <span className="font-mono-num text-xs text-[#22D3EE]/80 shrink-0">
                                    {String(idx + 1).padStart(2, '0')}.
                                  </span>
                                  <input
                                    type="text"
                                    value={row.name}
                                    onChange={(e) => updateService(row.id, { name: e.target.value })}
                                    placeholder="Descreva o serviço..."
                                    className="w-full min-h-[36px] px-2.5 text-sm font-medium text-[#F4F4F5] placeholder:text-[#52525B] bg-[#0C0E13] border border-white/15 rounded-lg focus:outline-none focus:border-[#D4AF37]"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveCustomService(row.id)}
                                    title="Remover linha"
                                    aria-label="Remover serviço personalizado"
                                    className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#71717A] hover:text-red-400 hover:bg-red-500/10 shrink-0 cursor-pointer"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </div>
                              ) : (
                                <div className="flex items-baseline gap-2">
                                  <span
                                    className={`font-mono-num text-xs shrink-0 ${
                                      isFilled ? 'text-[#22D3EE]' : 'text-[#71717A]'
                                    }`}
                                  >
                                    {String(idx + 1).padStart(2, '0')}.
                                  </span>
                                  <span
                                    className={`text-sm ${
                                      isFilled ? 'font-bold text-white' : 'font-medium text-[#D4D4D8]'
                                    }`}
                                  >
                                    {row.name}
                                  </span>
                                </div>
                              )}
                            </td>

                            {/* Martelinho */}
                            <td className="py-2 px-2 border-r border-white/8 align-middle">
                              <div className="flex flex-col items-center gap-1.5">
                                <button
                                  type="button"
                                  role="checkbox"
                                  aria-checked={row.martelinho}
                                  aria-label={`Martelinho - ${row.name || 'Serviço personalizado'}`}
                                  onClick={() =>
                                    updateService(row.id, { martelinho: !row.martelinho })
                                  }
                                  className={`w-9 h-9 rounded-lg border flex items-center justify-center transition-all cursor-pointer ${
                                    row.martelinho
                                      ? 'bg-gradient-to-br from-[#E8CA6B] to-[#C2972B] border-[#E8CA6B] text-[#090B10] shadow-[0_0_14px_rgba(212,175,55,0.28)]'
                                      : 'bg-[#0C0E13] border-white/20 text-transparent hover:border-[#D4AF37]/60'
                                  }`}
                                >
                                  <Check className="w-4 h-4 stroke-[2.75]" />
                                </button>
                                {(row.martelinho || row.martelinhoNote) && (
                                  <input
                                    type="text"
                                    value={row.martelinhoNote}
                                    onChange={(e) =>
                                      updateService(row.id, { martelinhoNote: e.target.value })
                                    }
                                    placeholder="Detalhe..."
                                    className="w-full text-[11px] text-center px-1.5 py-0.5 bg-[#0C0E13] border border-white/15 rounded text-[#E4E4E7] placeholder:text-[#52525B] focus:outline-none focus:border-[#D4AF37]"
                                  />
                                )}
                              </div>
                            </td>

                            {/* Pintura */}
                            <td className="py-2 px-2 border-r border-white/8 align-middle">
                              <div className="flex flex-col items-center gap-1.5">
                                <button
                                  type="button"
                                  role="checkbox"
                                  aria-checked={row.pintura}
                                  aria-label={`Pintura - ${row.name || 'Serviço personalizado'}`}
                                  onClick={() => updateService(row.id, { pintura: !row.pintura })}
                                  className={`w-9 h-9 rounded-lg border flex items-center justify-center transition-all cursor-pointer ${
                                    row.pintura
                                      ? 'bg-gradient-to-br from-[#E8CA6B] to-[#C2972B] border-[#E8CA6B] text-[#090B10] shadow-[0_0_14px_rgba(212,175,55,0.28)]'
                                      : 'bg-[#0C0E13] border-white/20 text-transparent hover:border-[#D4AF37]/60'
                                  }`}
                                >
                                  <Check className="w-4 h-4 stroke-[2.75]" />
                                </button>
                                {(row.pintura || row.pinturaNote) && (
                                  <input
                                    type="text"
                                    value={row.pinturaNote}
                                    onChange={(e) =>
                                      updateService(row.id, { pinturaNote: e.target.value })
                                    }
                                    placeholder="Detalhe..."
                                    className="w-full text-[11px] text-center px-1.5 py-0.5 bg-[#0C0E13] border border-white/15 rounded text-[#E4E4E7] placeholder:text-[#52525B] focus:outline-none focus:border-[#D4AF37]"
                                  />
                                )}
                              </div>
                            </td>

                            {/* Peças */}
                            <td className="py-2 px-2.5 border-r border-white/8 align-middle">
                              <input
                                type="text"
                                value={row.pecas}
                                onChange={(e) => updateService(row.id, { pecas: e.target.value })}
                                placeholder="Identificar peça..."
                                className="w-full min-h-[36px] px-2.5 text-sm text-[#F4F4F5] placeholder:text-[#52525B] bg-[#0C0E13] border border-white/10 rounded-lg focus:outline-none focus:border-[#D4AF37]"
                              />
                            </td>

                            {/* Valor R$ */}
                            <td className="py-2 px-3 align-middle">
                              <div className="relative flex items-center">
                                <span className="absolute left-2.5 text-xs font-semibold text-[#D4AF37] pointer-events-none">
                                  R$
                                </span>
                                <input
                                  type="text"
                                  inputMode="decimal"
                                  value={row.valorInput}
                                  onChange={(e) => handleValorChange(row.id, e.target.value)}
                                  onBlur={() => handleValorBlur(row)}
                                  placeholder="0,00"
                                  aria-label={`Valor em reais para ${row.name || 'serviço'}`}
                                  className="w-full min-h-[38px] pl-8 pr-2.5 text-right font-mono-num text-sm font-bold text-[#F4F4F5] placeholder:text-[#52525B] bg-[#0C0E13] border border-white/15 rounded-lg focus:outline-none focus:border-[#D4AF37]"
                                />
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* MOBILE TOUCH CARDS VIEW (< md) */}
                <div className="md:hidden divide-y divide-white/10">
                  {filteredServices.map((row) => {
                    const isFilled = isServiceRowActive(row);
                    const idx = quote.services.findIndex((s) => s.id === row.id);

                    return (
                      <div
                        key={row.id}
                        className={`p-3.5 transition-colors ${
                          isFilled ? 'bg-[#171C26]' : 'bg-[#11141B]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2.5">
                          <div className="flex-1 min-w-0">
                            {row.isCustom ? (
                              <div className="flex items-center gap-1.5">
                                <span className="font-mono-num text-xs font-semibold text-[#22D3EE]">
                                  {String(idx + 1).padStart(2, '0')}.
                                </span>
                                <input
                                  type="text"
                                  value={row.name}
                                  onChange={(e) => updateService(row.id, { name: e.target.value })}
                                  placeholder="Nome do serviço..."
                                  className="w-full min-h-[42px] px-2.5 text-sm font-semibold text-[#F4F4F5] placeholder:text-[#52525B] bg-[#0C0E13] border border-white/15 rounded-lg focus:outline-none focus:border-[#D4AF37]"
                                />
                                <button
                                  type="button"
                                  onClick={() => handleRemoveCustomService(row.id)}
                                  aria-label="Remover serviço personalizado"
                                  className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-lg text-[#71717A] hover:text-red-400 hover:bg-red-500/10 shrink-0"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            ) : (
                              <div className="pt-1.5 flex items-baseline gap-1.5">
                                <span
                                  className={`font-mono-num text-xs font-semibold shrink-0 ${
                                    isFilled ? 'text-[#22D3EE]' : 'text-[#71717A]'
                                  }`}
                                >
                                  {String(idx + 1).padStart(2, '0')}.
                                </span>
                                <span
                                  className={`text-sm leading-snug ${
                                    isFilled ? 'font-bold text-white' : 'font-semibold text-[#E4E4E7]'
                                  }`}
                                >
                                  {row.name}
                                </span>
                              </div>
                            )}
                          </div>

                          <div className="w-32 shrink-0">
                            <div className="relative flex items-center">
                              <span className="absolute left-2.5 text-xs font-bold text-[#D4AF37] pointer-events-none">
                                R$
                              </span>
                              <input
                                type="text"
                                inputMode="decimal"
                                value={row.valorInput}
                                onChange={(e) => handleValorChange(row.id, e.target.value)}
                                onBlur={() => handleValorBlur(row)}
                                placeholder="0,00"
                                aria-label={`Valor em reais para ${row.name || 'serviço'}`}
                                className="w-full min-h-[44px] pl-8 pr-2.5 text-right font-mono-num text-sm font-bold text-[#F4F4F5] placeholder:text-[#52525B] bg-[#0C0E13] border border-white/15 rounded-lg focus:outline-none focus:border-[#D4AF37]"
                              />
                            </div>
                          </div>
                        </div>

                        <div className="mt-2.5 grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            role="checkbox"
                            aria-checked={row.martelinho}
                            onClick={() => updateService(row.id, { martelinho: !row.martelinho })}
                            className={`min-h-[44px] px-3 rounded-lg border text-xs font-bold flex items-center justify-between gap-2 transition-all ${
                              row.martelinho
                                ? 'bg-gradient-to-r from-[#E8CA6B] to-[#C2972B] border-[#E8CA6B] text-[#090B10]'
                                : 'bg-[#0C0E13] border-white/15 text-[#D4D4D8]'
                            }`}
                          >
                            <span>Martelinho</span>
                            <span
                              className={`w-4 h-4 rounded-xs border flex items-center justify-center ${
                                row.martelinho
                                  ? 'bg-[#090B10] border-[#090B10] text-[#E8CA6B]'
                                  : 'border-white/30'
                              }`}
                            >
                              {row.martelinho && <Check className="w-3 h-3 stroke-[3]" />}
                            </span>
                          </button>

                          <button
                            type="button"
                            role="checkbox"
                            aria-checked={row.pintura}
                            onClick={() => updateService(row.id, { pintura: !row.pintura })}
                            className={`min-h-[44px] px-3 rounded-lg border text-xs font-bold flex items-center justify-between gap-2 transition-all ${
                              row.pintura
                                ? 'bg-gradient-to-r from-[#E8CA6B] to-[#C2972B] border-[#E8CA6B] text-[#090B10]'
                                : 'bg-[#0C0E13] border-white/15 text-[#D4D4D8]'
                            }`}
                          >
                            <span>Pintura</span>
                            <span
                              className={`w-4 h-4 rounded-xs border flex items-center justify-center ${
                                row.pintura
                                  ? 'bg-[#090B10] border-[#090B10] text-[#E8CA6B]'
                                  : 'border-white/30'
                              }`}
                            >
                              {row.pintura && <Check className="w-3 h-3 stroke-[3]" />}
                            </span>
                          </button>
                        </div>

                        {(row.martelinho || row.pintura || row.martelinhoNote || row.pinturaNote) && (
                          <div className="mt-2 grid grid-cols-2 gap-2">
                            <div>
                              {(row.martelinho || row.martelinhoNote) && (
                                <input
                                  type="text"
                                  value={row.martelinhoNote}
                                  onChange={(e) =>
                                    updateService(row.id, { martelinhoNote: e.target.value })
                                  }
                                  placeholder="Detalhe martelinho..."
                                  className="w-full min-h-[38px] px-2.5 text-xs bg-[#0C0E13] border border-white/15 rounded-lg text-[#F4F4F5] placeholder:text-[#52525B] focus:outline-none focus:border-[#D4AF37]"
                                />
                              )}
                            </div>
                            <div>
                              {(row.pintura || row.pinturaNote) && (
                                <input
                                  type="text"
                                  value={row.pinturaNote}
                                  onChange={(e) =>
                                    updateService(row.id, { pinturaNote: e.target.value })
                                  }
                                  placeholder="Detalhe pintura..."
                                  className="w-full min-h-[38px] px-2.5 text-xs bg-[#0C0E13] border border-white/15 rounded-lg text-[#F4F4F5] placeholder:text-[#52525B] focus:outline-none focus:border-[#D4AF37]"
                                />
                              )}
                            </div>
                          </div>
                        )}

                        <div className="mt-2">
                          <input
                            type="text"
                            value={row.pecas}
                            onChange={(e) => updateService(row.id, { pecas: e.target.value })}
                            placeholder="Peças (identificar peça / substituição)..."
                            className="w-full min-h-[42px] px-3 text-sm bg-[#0C0E13] border border-white/10 rounded-lg text-[#F4F4F5] placeholder:text-[#52525B] focus:outline-none focus:border-[#D4AF37]"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}

            {/* Add Custom Service Row Button */}
            <div className="p-3.5 sm:px-6 bg-[#0C0E13] border-t border-white/10">
              <button
                type="button"
                onClick={handleAddCustomService}
                className="w-full sm:w-auto min-h-[46px] px-4 py-2.5 rounded-xl border border-dashed border-[#D4AF37]/50 bg-[#161A23] text-sm font-bold text-[#E7C86A] hover:bg-[#1B202C] hover:border-[#D4AF37] flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4 shrink-0" />
                <span>Adicionar serviço personalizado</span>
              </button>
            </div>
          </section>

          {/* ===============================================================
              SEÇÃO C — FUNILARIA (5 exclusive categories & 10 parts)
              =============================================================== */}
          <FunilariaSection
            items={quote.funilariaItems || []}
            onChange={(nextItems) => {
              setFinalizeWarning('');
              updateField('funilariaItems', nextItems);
            }}
          />

          {/* ===============================================================
              SEÇÃO D — COMPOSIÇÃO DOS PREÇOS
              =============================================================== */}
          <section className="border-t border-white/10 bg-[#0F131A]">
            <div className="px-4 sm:px-6 py-3.5 bg-[#0C0E13] border-b border-white/10 flex items-center justify-between gap-2">
              <h2 className="font-display text-xs sm:text-sm font-bold uppercase tracking-[0.14em] text-[#E7C86A]">
                Seção D · Composição dos Preços
              </h2>
              <span className="text-xs text-[#A1A1AA]">
                {totals.lineItems.length}{' '}
                {totals.lineItems.length === 1 ? 'item lançado' : 'itens lançados'}
              </span>
            </div>

            <div className="p-4 sm:p-6 space-y-4">
              {totals.lineItems.length === 0 ? (
                <div className="p-4 rounded-xl bg-[#161A23] border border-white/10 text-xs sm:text-sm text-[#A1A1AA] text-center">
                  Nenhum serviço ou peça de funilaria preenchido até o momento. Preencha os valores nas seções acima.
                </div>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-white/10 bg-[#161A23]">
                  <table className="w-full border-collapse text-left text-xs sm:text-sm">
                    <thead>
                      <tr className="bg-[#0C0E13] border-b border-white/10 text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-[#D4AF37]">
                        <th className="py-2.5 px-3">Serviço</th>
                        <th className="py-2.5 px-3 hidden sm:table-cell">Peça / Região</th>
                        <th className="py-2.5 px-3 hidden md:table-cell">Descrição do Trabalho</th>
                        <th className="py-2.5 px-2 text-center">Qtd</th>
                        <th className="py-2.5 px-3 text-right">Unitário</th>
                        <th className="py-2.5 px-3 text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/8">
                      {totals.lineItems.map((item) => (
                        <tr key={item.id}>
                          <td className="py-2.5 px-3">
                            <span className="font-bold text-[#F4F4F5] block">
                              {item.serviceName}
                            </span>
                            <span className="text-[11px] text-[#A1A1AA] sm:hidden block">
                              {item.partOrRegion !== '-' ? `${item.partOrRegion} · ` : ''}
                              {item.workDescription}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-[#D4D4D8] hidden sm:table-cell">
                            {item.partOrRegion}
                          </td>
                          <td className="py-2.5 px-3 text-[#A1A1AA] hidden md:table-cell">
                            {item.workDescription}
                          </td>
                          <td className="py-2.5 px-2 text-center font-mono-num text-[#E4E4E7]">
                            {item.quantity}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono-num text-[#D4D4D8] whitespace-nowrap">
                            {formatBRL(item.unitValue)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono-num font-bold text-[#E7C86A] whitespace-nowrap">
                            {formatBRL(item.totalValue)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Subtotals & Discount Input */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
                {/* Discount Control */}
                <div className="p-4 rounded-xl bg-[#161A23] border border-white/10 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="quote-discount-input"
                      className="text-xs font-bold uppercase tracking-wider text-[#D4AF37]"
                    >
                      Desconto (opcional)
                    </label>
                    <div className="flex items-center p-0.5 rounded-lg bg-[#0C0E13] border border-white/10">
                      <button
                        type="button"
                        onClick={() => handleDiscountTypeChange('fixed')}
                        className={`min-h-[30px] px-2.5 rounded-md text-xs font-bold transition-colors cursor-pointer ${
                          quote.discountType === 'fixed'
                            ? 'bg-[#D4AF37] text-[#090B10]'
                            : 'text-[#A1A1AA] hover:text-white'
                        }`}
                      >
                        R$
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDiscountTypeChange('percent')}
                        className={`min-h-[30px] px-2.5 rounded-md text-xs font-bold transition-colors cursor-pointer ${
                          quote.discountType === 'percent'
                            ? 'bg-[#D4AF37] text-[#090B10]'
                            : 'text-[#A1A1AA] hover:text-white'
                        }`}
                      >
                        %
                      </button>
                    </div>
                  </div>

                  <div className="relative flex items-center">
                    <span className="absolute left-3 text-xs font-bold text-[#D4AF37] pointer-events-none">
                      {quote.discountType === 'percent' ? '%' : 'R$'}
                    </span>
                    <input
                      id="quote-discount-input"
                      type="text"
                      inputMode="decimal"
                      value={quote.discountInput}
                      onChange={(e) => handleDiscountInputChange(e.target.value)}
                      onBlur={handleDiscountBlur}
                      placeholder="0,00"
                      className="w-full min-h-[42px] pl-9 pr-3 text-right font-mono-num text-sm font-bold text-[#F4F4F5] placeholder:text-[#52525B] bg-[#0C0E13] border border-white/15 rounded-lg focus:outline-none focus:border-[#D4AF37]"
                    />
                  </div>
                  <p className="text-[11px] text-[#A1A1AA]">
                    Desconto aplicado:{' '}
                    <span className="font-mono-num font-bold text-[#22D3EE]">
                      {formatBRL(totals.discountAmount)}
                    </span>
                  </p>
                </div>

                {/* Category Subtotals & Grand Total */}
                <div className="p-4 rounded-xl bg-[#161A23] border border-[#D4AF37]/40 space-y-2">
                  <div className="flex items-center justify-between text-xs sm:text-sm text-[#D4D4D8]">
                    <span>Subtotal Serviços</span>
                    <span className="font-mono-num font-semibold">
                      {formatBRL(totals.servicesSubtotal)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs sm:text-sm text-[#D4D4D8]">
                    <span>Subtotal Funilaria</span>
                    <span className="font-mono-num font-semibold">
                      {formatBRL(totals.funilariaSubtotal)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs sm:text-sm text-[#A1A1AA] pt-1 border-t border-white/10">
                    <span>Subtotal Bruto</span>
                    <span className="font-mono-num font-semibold">
                      {formatBRL(totals.grossSubtotal)}
                    </span>
                  </div>
                  {totals.discountAmount > 0 && (
                    <div className="flex items-center justify-between text-xs sm:text-sm text-[#22D3EE]">
                      <span>Desconto</span>
                      <span className="font-mono-num font-bold">
                        - {formatBRL(totals.discountAmount)}
                      </span>
                    </div>
                  )}
                  <div className="flex items-center justify-between pt-2 border-t border-[#D4AF37]/40">
                    <span className="font-display text-sm sm:text-base font-extrabold uppercase tracking-wider text-white">
                      Total Geral
                    </span>
                    <span className="font-mono-num text-xl sm:text-2xl font-extrabold text-[#E7C86A]">
                      {formatBRL(totals.totalGeneral)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* ===============================================================
              SEÇÃO E — CONDIÇÕES DO ORÇAMENTO & ASSINATURAS
              =============================================================== */}
          <section className="p-4 sm:p-6 border-t border-white/10 bg-[#11141B] space-y-5">
            <div>
              <h2 className="font-display text-xs sm:text-sm font-bold uppercase tracking-[0.14em] text-[#E7C86A]">
                Seção E · Condições do Orçamento
              </h2>
              <p className="text-xs text-[#A1A1AA] mt-0.5">
                Informe forma de pagamento, prazos e observações conforme combinado com o cliente.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {/* Forma de pagamento */}
              <div className="p-3 rounded-xl bg-[#161A23] border border-white/10 space-y-2">
                <label
                  htmlFor="payment-method"
                  className="block text-[11px] font-bold uppercase tracking-wider text-[#D4AF37]"
                >
                  Forma de pagamento
                </label>
                <input
                  id="payment-method"
                  type="text"
                  value={quote.paymentMethod}
                  onChange={(e) => updateField('paymentMethod', e.target.value)}
                  placeholder="Ex.: Pix, Cartão, Dinheiro..."
                  className="w-full min-h-[40px] px-3 text-sm text-[#F4F4F5] placeholder:text-[#52525B] bg-[#0C0E13] border border-white/10 rounded-lg focus:outline-none focus:border-[#D4AF37]"
                />
                <div className="flex flex-wrap gap-1.5">
                  {PAYMENT_SUGGESTIONS.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => updateField('paymentMethod', opt)}
                      className={`min-h-[30px] px-2.5 py-1 rounded-md border text-[11px] font-semibold transition-colors cursor-pointer ${
                        quote.paymentMethod === opt
                          ? 'bg-[#1E2534] border-[#D4AF37] text-[#E7C86A]'
                          : 'bg-[#0C0E13] border-white/10 text-[#A1A1AA] hover:text-white'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>

              {/* Condições de pagamento */}
              <div className="p-3 rounded-xl bg-[#161A23] border border-white/10 space-y-2">
                <label
                  htmlFor="payment-conditions"
                  className="block text-[11px] font-bold uppercase tracking-wider text-[#D4AF37]"
                >
                  Condições de pagamento
                </label>
                <input
                  id="payment-conditions"
                  type="text"
                  value={quote.paymentConditions}
                  onChange={(e) => updateField('paymentConditions', e.target.value)}
                  placeholder="Ex.: 50% entrada + 50% na entrega, 3x sem juros..."
                  className="w-full min-h-[40px] px-3 text-sm text-[#F4F4F5] placeholder:text-[#52525B] bg-[#0C0E13] border border-white/10 rounded-lg focus:outline-none focus:border-[#D4AF37]"
                />
              </div>

              {/* Prazo estimado de execução */}
              <div className="p-3 rounded-xl bg-[#161A23] border border-white/10 space-y-2">
                <label
                  htmlFor="execution-deadline"
                  className="block text-[11px] font-bold uppercase tracking-wider text-[#D4AF37]"
                >
                  Prazo estimado de execução
                </label>
                <input
                  id="execution-deadline"
                  type="text"
                  value={quote.executionDeadline}
                  onChange={(e) => updateField('executionDeadline', e.target.value)}
                  placeholder="Ex.: 3 dias úteis após aprovação..."
                  className="w-full min-h-[40px] px-3 text-sm text-[#F4F4F5] placeholder:text-[#52525B] bg-[#0C0E13] border border-white/10 rounded-lg focus:outline-none focus:border-[#D4AF37]"
                />
              </div>

              {/* Validade do orçamento */}
              <div className="p-3 rounded-xl bg-[#161A23] border border-white/10 space-y-2">
                <label
                  htmlFor="validity-days"
                  className="block text-[11px] font-bold uppercase tracking-wider text-[#D4AF37]"
                >
                  Validade do orçamento (dias)
                </label>
                <div className="flex items-center gap-3">
                  <input
                    id="validity-days"
                    type="number"
                    min={1}
                    max={365}
                    value={quote.validityDays}
                    onChange={(e) =>
                      updateField(
                        'validityDays',
                        Math.max(1, Math.min(365, Number.parseInt(e.target.value, 10) || 30))
                      )
                    }
                    className="w-24 min-h-[40px] px-3 font-mono-num text-sm font-bold text-[#F4F4F5] bg-[#0C0E13] border border-white/10 rounded-lg focus:outline-none focus:border-[#D4AF37]"
                  />
                  <span className="text-xs text-[#A1A1AA]">
                    Válido até <strong className="text-[#E4E4E7]">{validUntilBR}</strong>
                  </span>
                </div>
              </div>
            </div>

            {/* Observações gerais */}
            <div>
              <label
                htmlFor="quote-observations"
                className="block text-xs font-bold uppercase tracking-wider text-[#D4AF37] mb-1.5"
              >
                Observações gerais
              </label>
              <textarea
                id="quote-observations"
                rows={3}
                value={quote.observations}
                onChange={(e) => updateField('observations', e.target.value)}
                placeholder="Detalhes técnicos, peças fornecidas, particularidades da vistoria..."
                className="w-full p-3.5 text-sm text-[#F4F4F5] placeholder:text-[#52525B] bg-[#161A23] border border-white/10 rounded-xl focus:outline-none focus:border-[#D4AF37]"
              />
            </div>

            {/* Informações adicionais ao cliente */}
            <div>
              <label
                htmlFor="client-additional-info"
                className="block text-xs font-bold uppercase tracking-wider text-[#D4AF37] mb-1.5"
              >
                Informações adicionais ao cliente
              </label>
              <textarea
                id="client-additional-info"
                rows={2}
                value={quote.clientAdditionalInfo}
                onChange={(e) => updateField('clientAdditionalInfo', e.target.value)}
                placeholder="Orientações de agendamento, retirada ou garantia..."
                className="w-full p-3 text-sm text-[#F4F4F5] placeholder:text-[#52525B] bg-[#161A23] border border-white/10 rounded-xl focus:outline-none focus:border-[#D4AF37]"
              />
            </div>

            {/* Signatures Grid (Preserving Exclusive Salesperson Signature + Phone) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <div className="border border-white/10 rounded-xl p-4 bg-[#161A23] flex flex-col justify-between gap-3">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <label
                      htmlFor="tech-signature-name"
                      className="text-xs font-bold uppercase tracking-wider text-[#D4AF37]"
                    >
                      ASS. TÉCNICO / VENDEDOR
                    </label>
                    <button
                      type="button"
                      onClick={() => setSignatureTarget('tech')}
                      className="min-h-[36px] px-2.5 py-1 rounded-lg border border-white/15 bg-[#0C0E13] text-xs font-semibold text-[#E4E4E7] hover:border-[#D4AF37]/60 hover:text-[#E7C86A] flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer"
                    >
                      <PenTool className="w-3.5 h-3.5 text-[#22D3EE]" />
                      <span>{quote.techSignatureImage ? 'Refazer assinatura' : 'Assinar na tela'}</span>
                    </button>
                  </div>

                  {quote.techSignatureImage ? (
                    <div className="mb-2.5 relative border border-white/15 bg-white rounded-lg p-1.5 flex items-center justify-center">
                      <img
                        src={quote.techSignatureImage}
                        alt="Assinatura do técnico"
                        className="h-16 object-contain"
                      />
                      <button
                        type="button"
                        onClick={() => updateField('techSignatureImage', '')}
                        aria-label="Remover assinatura desenhada do técnico"
                        className="absolute top-1 right-1 p-1 rounded bg-white/90 text-[#52525B] hover:text-red-700"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : exclusiveSignature ? (
                    <div className="mb-2.5 rounded-lg border border-[#D4AF37]/30 bg-[#FAF9F5] p-2 flex flex-col items-center justify-center">
                      <img
                        src={exclusiveSignature.digitalImageSrc}
                        alt={`Assinatura exclusiva de ${exclusiveSignature.salespersonName}`}
                        referrerPolicy="no-referrer"
                        className="h-14 max-w-full object-contain"
                      />
                      <span className="mt-1 text-[10px] font-semibold text-[#52525B]">
                        Assinatura exclusiva vinculada · {exclusiveSignature.id}
                      </span>
                    </div>
                  ) : (
                    <div className="mb-2.5 rounded-lg border border-white/10 bg-[#0C0E13] px-3 py-2 text-[11px] text-[#A1A1AA]">
                      Assinatura automática do vendedor inativa no gerenciamento.
                    </div>
                  )}

                  <input
                    id="tech-signature-name"
                    type="text"
                    value={quote.techSignatureName}
                    onChange={(e) => updateField('techSignatureName', e.target.value)}
                    placeholder="Nome / identificação do técnico (opcional)"
                    className="w-full min-h-[42px] px-3 text-sm text-[#F4F4F5] placeholder:text-[#52525B] bg-[#0C0E13] border border-white/10 rounded-lg focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>

                <div className="pt-2.5 border-t border-white/10">
                  <p className="font-display text-xs font-extrabold tracking-wider text-[#F4F4F5] uppercase">
                    {COMPANY_INFO.signatureCompanyName}
                  </p>
                  <p className="font-display text-[11px] font-semibold tracking-widest text-[#E7C86A] uppercase mt-0.5">
                    {(salespersonInfo?.name || quote.salesperson).toUpperCase()}
                    {' · '}
                    <span className="font-mono-num">{resolvedSalespersonPhone}</span>
                  </p>
                </div>
              </div>

              <div className="border border-white/10 rounded-xl p-4 bg-[#161A23] flex flex-col justify-between gap-3">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <label
                      htmlFor="client-signature-name"
                      className="text-xs font-bold uppercase tracking-wider text-[#D4AF37]"
                    >
                      ASS. CLIENTE
                    </label>
                    <button
                      type="button"
                      onClick={() => setSignatureTarget('client')}
                      className="min-h-[36px] px-2.5 py-1 rounded-lg border border-white/15 bg-[#0C0E13] text-xs font-semibold text-[#E4E4E7] hover:border-[#D4AF37]/60 hover:text-[#E7C86A] flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer"
                    >
                      <PenTool className="w-3.5 h-3.5 text-[#22D3EE]" />
                      <span>
                        {quote.clientSignatureImage ? 'Refazer assinatura' : 'Assinar na tela'}
                      </span>
                    </button>
                  </div>

                  {quote.clientSignatureImage && (
                    <div className="mb-2.5 relative border border-white/15 bg-white rounded-lg p-1.5 flex items-center justify-center">
                      <img
                        src={quote.clientSignatureImage}
                        alt="Assinatura do cliente"
                        className="h-16 object-contain"
                      />
                      <button
                        type="button"
                        onClick={() => updateField('clientSignatureImage', '')}
                        aria-label="Remover assinatura desenhada do cliente"
                        className="absolute top-1 right-1 p-1 rounded bg-white/90 text-[#52525B] hover:text-red-700"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  <input
                    id="client-signature-name"
                    type="text"
                    value={quote.clientSignatureName}
                    onChange={(e) => updateField('clientSignatureName', e.target.value)}
                    placeholder="Nome / identificação do cliente"
                    className="w-full min-h-[42px] px-3 text-sm text-[#F4F4F5] placeholder:text-[#52525B] bg-[#0C0E13] border border-white/10 rounded-lg focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>
                <div className="pt-2.5 border-t border-white/10">
                  <p className="text-[11px] text-[#A1A1AA]">
                    Aprovação do orçamento · Validade de {quote.validityDays || 30} dias
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* ===============================================================
              SEÇÃO F — RESUMO FINAL
              =============================================================== */}
          <section className="p-4 sm:p-6 border-t border-[#D4AF37]/35 bg-[#0C0E13] space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ClipboardCheck className="w-4 h-4 text-[#D4AF37]" aria-hidden="true" />
                <h2 className="font-display text-xs sm:text-sm font-bold uppercase tracking-[0.14em] text-[#E7C86A]">
                  Seção F · Resumo Final
                </h2>
              </div>
              <span className="font-mono-num text-xs text-[#22D3EE]">
                O.S. #{quote.osNumber} · {formatIsoDateToBR(quote.date)}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs sm:text-sm">
              {/* DADOS DO CLIENTE */}
              <div className="p-3.5 rounded-xl bg-[#161A23] border border-white/10 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#D4AF37]">
                    Dados do Cliente
                  </span>
                  <button
                    type="button"
                    onClick={onBackToClient}
                    className="text-[11px] font-semibold text-[#22D3EE] hover:underline cursor-pointer"
                  >
                    Editar
                  </button>
                </div>
                <p className="font-bold text-white">{quote.clientName.trim() || 'Não informado'}</p>
                <p className="text-[#D4D4D8] font-mono-num">{clientPhoneDisplay}</p>
                <p className="text-[#A1A1AA]">
                  {vehicleDisplay || 'Veículo não informado'}
                  {quote.plate ? ` · Placa ${quote.plate}` : ''}
                </p>
              </div>

              {/* VENDEDOR */}
              <div className="p-3.5 rounded-xl bg-[#161A23] border border-white/10 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#D4AF37]">
                    Vendedor Responsável
                  </span>
                  <button
                    type="button"
                    onClick={onBackToSalesperson}
                    className="text-[11px] font-semibold text-[#22D3EE] hover:underline cursor-pointer"
                  >
                    Trocar
                  </button>
                </div>
                <p className="font-bold text-white">
                  {salespersonInfo?.name || quote.salesperson}
                </p>
                <p className="text-[#E7C86A] font-mono-num">{resolvedSalespersonPhone}</p>
                <p className="text-[#A1A1AA]">
                  ID: {salespersonInfo?.id || quote.salespersonId || '-'}
                </p>
              </div>

              {/* SERVIÇOS */}
              <div className="p-3.5 rounded-xl bg-[#161A23] border border-white/10 space-y-1.5">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-[#D4AF37]">
                  Serviços ({totals.activeServices.length})
                </span>
                {totals.activeServices.length === 0 ? (
                  <p className="text-xs text-[#71717A]">Nenhum serviço selecionado.</p>
                ) : (
                  <ul className="space-y-1 text-xs">
                    {totals.activeServices.map((s) => (
                      <li key={s.id} className="flex items-center justify-between gap-2">
                        <span className="text-[#E4E4E7] truncate">
                          {s.name.trim() || 'Serviço personalizado'}
                        </span>
                        <span className="font-mono-num font-bold text-[#E7C86A] shrink-0">
                          {formatBRL(s.valor)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* FUNILARIA */}
              <div className="p-3.5 rounded-xl bg-[#161A23] border border-white/10 space-y-1.5">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-[#D4AF37]">
                  Funilaria ({totals.funilariaItems.length})
                </span>
                {totals.funilariaItems.length === 0 ? (
                  <p className="text-xs text-[#71717A]">Nenhuma peça de funilaria adicionada.</p>
                ) : (
                  <ul className="space-y-1 text-xs">
                    {totals.funilariaItems.map((f) => (
                      <li key={f.id} className="flex items-center justify-between gap-2">
                        <span className="text-[#E4E4E7] truncate">
                          {f.partName} ({f.serviceTypes.join(', ')})
                        </span>
                        <span className="font-mono-num font-bold text-[#E7C86A] shrink-0">
                          {formatBRL(f.unitValue * Math.max(1, f.quantity))}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* VALORES */}
              <div className="p-3.5 rounded-xl bg-[#161A23] border border-white/10 space-y-1">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-[#D4AF37]">
                  Valores
                </span>
                <p className="text-xs text-[#D4D4D8] flex justify-between">
                  <span>Subtotal bruto:</span>
                  <span className="font-mono-num">{formatBRL(totals.grossSubtotal)}</span>
                </p>
                <p className="text-xs text-[#22D3EE] flex justify-between">
                  <span>Desconto:</span>
                  <span className="font-mono-num">{formatBRL(totals.discountAmount)}</span>
                </p>
                <p className="text-sm font-extrabold text-[#E7C86A] flex justify-between pt-1 border-t border-white/10">
                  <span>Total Final:</span>
                  <span className="font-mono-num">{formatBRL(totals.totalGeneral)}</span>
                </p>
              </div>

              {/* CONDIÇÕES */}
              <div className="p-3.5 rounded-xl bg-[#161A23] border border-white/10 space-y-1 text-xs">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-[#D4AF37]">
                  Condições
                </span>
                <p className="text-[#E4E4E7]">
                  Pagamento: {quote.paymentMethod || 'A combinar'}
                  {quote.paymentConditions ? ` · ${quote.paymentConditions}` : ''}
                </p>
                <p className="text-[#D4D4D8]">
                  Prazo: {quote.executionDeadline || 'A combinar'} · Validade:{' '}
                  {quote.validityDays || 30} dias
                </p>
                {quote.observations.trim() && (
                  <p className="text-[#A1A1AA] line-clamp-2">Obs.: {quote.observations}</p>
                )}
              </div>
            </div>

            {finalizeWarning && (
              <div
                role="alert"
                className="p-3.5 rounded-xl bg-red-950/50 border border-red-500/40 text-xs sm:text-sm text-red-200"
              >
                {finalizeWarning}
              </div>
            )}

            {/* Primary Navigation + Finalize CTA */}
            <div className="pt-2 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-3">
              <button
                type="button"
                onClick={onBackToClient}
                className="min-h-[52px] px-5 py-3 rounded-xl border border-white/15 bg-[#161A23] text-sm font-bold uppercase tracking-wide text-[#E4E4E7] hover:border-[#D4AF37]/60 hover:text-[#E7C86A] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4 shrink-0" />
                <span>VOLTAR</span>
              </button>

              <button
                type="button"
                onClick={handleFinalizeClick}
                className="min-h-[56px] px-7 py-3.5 rounded-xl bg-gradient-to-r from-[#E8CA6B] via-[#D4AF37] to-[#B98E23] text-[#090B10] font-display text-sm sm:text-base font-extrabold uppercase tracking-wider hover:brightness-110 active:scale-[0.99] inline-flex items-center justify-center gap-2.5 shadow-[0_10px_28px_rgba(212,175,55,0.25)] transition-all cursor-pointer"
              >
                <span>FINALIZAR ORÇAMENTO</span>
                <ArrowRight className="w-5 h-5 shrink-0" />
              </button>
            </div>

            <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#A1A1AA]">
              <span>
                Telefone oficial da loja:{' '}
                <strong className="text-[#E7C86A]">{COMPANY_INFO.storePhone}</strong>
              </span>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={onOpenSignatureManagement}
                  className="min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-semibold text-[#D4D4D8] hover:text-[#E7C86A] hover:bg-white/5 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <FileSignature className="w-3.5 h-3.5 text-[#22D3EE]" />
                  <span>Gerenciamento de Assinaturas</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowResetConfirm(true)}
                  className="min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-semibold text-[#D4D4D8] hover:text-[#E7C86A] hover:bg-white/5 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-[#22D3EE]/80" />
                  <span>Iniciar novo orçamento</span>
                </button>
              </div>
            </div>
          </section>
        </article>
      </main>

      {/* Signature Drawing Modal */}
      {signatureTarget && (
        <SignaturePadModal
          title={signatureTarget === 'tech' ? 'Assinatura do Técnico' : 'Assinatura do Cliente'}
          initialImage={
            signatureTarget === 'tech' ? quote.techSignatureImage : quote.clientSignatureImage
          }
          onClose={() => setSignatureTarget(null)}
          onSave={(dataUrl) => {
            if (signatureTarget === 'tech') {
              updateField('techSignatureImage', dataUrl);
            } else {
              updateField('clientSignatureImage', dataUrl);
            }
          }}
        />
      )}

      {/* Safe Inline New Quote Confirmation Modal */}
      {showResetConfirm && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reset-modal-title"
        >
          <div className="w-full sm:max-w-md bg-[#11141B] rounded-t-2xl sm:rounded-2xl border border-white/15 shadow-2xl p-5 sm:p-6">
            <h3 id="reset-modal-title" className="font-display text-lg font-bold text-[#F4F4F5]">
              Iniciar novo orçamento?
            </h3>
            <p className="mt-2 text-sm text-[#A1A1AA]">
              Todos os dados do cliente, veículo, serviços preenchidos e assinaturas atuais serão limpos para começar uma nova ficha com um novo número de O.S.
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
