import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Download,
  ExternalLink,
  FileSignature,
  FileText,
  Loader2,
  MessageCircle,
  PenTool,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import { COMPANY_INFO, QuoteData, ServiceRow } from '../types/quote';
import { SalespersonSignatureRecord } from '../types/signatures';
import {
  addDaysToIsoDateBR,
  formatBRL,
  formatBRLNumberOnly,
  formatPhoneBR,
  formatPlateBR,
  parseCurrencyInput,
} from '../utils/formatters';
import { GeneratedPdfResult, generateQuotePdf } from '../utils/pdfGenerator';
import { getExclusiveSignatureForSalesperson } from '../utils/signatureRegistry';
import { BrandLogo } from './BrandLogo';
import { SignaturePadModal } from './SignaturePadModal';

interface QuoteSheetProps {
  quote: QuoteData;
  signatureRecords: SalespersonSignatureRecord[];
  onChange: (updater: (prev: QuoteData) => QuoteData) => void;
  onBackToSalesperson: () => void;
  onResetQuote: () => void;
  onOpenSignatureManagement: () => void;
}

interface ActionNotice {
  type: 'success' | 'info' | 'error';
  title: string;
  detail: string;
  whatsappUrl?: string;
  downloadUrl?: string;
  downloadName?: string;
}

export const QuoteSheet: React.FC<QuoteSheetProps> = ({
  quote,
  signatureRecords,
  onChange,
  onBackToSalesperson,
  onResetQuote,
  onOpenSignatureManagement,
}) => {
  const [signatureTarget, setSignatureTarget] = useState<'tech' | 'client' | null>(null);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [isSendingWhatsapp, setIsSendingWhatsapp] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [pdfPreview, setPdfPreview] = useState<GeneratedPdfResult | null>(null);
  const [notice, setNotice] = useState<ActionNotice | null>(null);

  const exclusiveSignature = useMemo(
    () => getExclusiveSignatureForSalesperson(quote.salesperson, signatureRecords),
    [quote.salesperson, signatureRecords]
  );

  const totalAmount = useMemo(
    () => quote.services.reduce((sum, item) => sum + (Number(item.valor) || 0), 0),
    [quote.services]
  );

  const activeItemsCount = useMemo(
    () =>
      quote.services.filter(
        (s) =>
          s.martelinho ||
          s.pintura ||
          s.martelinhoNote.trim() !== '' ||
          s.pinturaNote.trim() !== '' ||
          s.pecas.trim() !== '' ||
          s.valor > 0
      ).length,
    [quote.services]
  );

  const validUntilBR = useMemo(
    () => addDaysToIsoDateBR(quote.date, quote.validityDays || 30),
    [quote.date, quote.validityDays]
  );

  const updateField = <K extends keyof QuoteData>(field: K, value: QuoteData[K]) => {
    onChange((prev) => ({ ...prev, [field]: value }));
  };

  const updateService = (id: string, patch: Partial<ServiceRow>) => {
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

  const triggerDownloadBlob = (blob: Blob, fileName: string) => {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 15000);
  };

  const handleGeneratePdf = async () => {
    setIsGeneratingPdf(true);
    setNotice(null);
    try {
      const result = await generateQuotePdf(quote, { signatureRecords });
      triggerDownloadBlob(result.blob, result.fileName);
      setPdfPreview(result);
      setNotice({
        type: 'success',
        title: 'Orçamento PDF gerado com sucesso',
        detail: `Arquivo "${result.fileName}" pronto para impressão em A4 ou compartilhamento.`,
      });
    } catch {
      setNotice({
        type: 'error',
        title: 'Não foi possível gerar o PDF',
        detail: 'Verifique os dados preenchidos e tente novamente.',
      });
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  const handleSendWhatsApp = async () => {
    setIsSendingWhatsapp(true);
    setNotice(null);
    try {
      const result = await generateQuotePdf(quote, { signatureRecords });
      const pdfFile = new File([result.blob], result.fileName, {
        type: 'application/pdf',
      });

      const message = COMPANY_INFO.whatsappDefaultMessage;
      const waUrl = `https://wa.me/${COMPANY_INFO.whatsappInternational}?text=${encodeURIComponent(
        message
      )}`;

      const canNativeShareFile =
        typeof navigator !== 'undefined' &&
        typeof navigator.share === 'function' &&
        typeof navigator.canShare === 'function' &&
        navigator.canShare({ files: [pdfFile] });

      if (canNativeShareFile) {
        try {
          await navigator.share({
            files: [pdfFile],
            title: `Orçamento Arte & Brilho - ${quote.clientName || 'Cliente'}`,
            text: message,
          });
          setNotice({
            type: 'success',
            title: 'Compartilhamento aberto',
            detail: `Selecione o WhatsApp e envie o documento para ${COMPANY_INFO.whatsappDisplay}.`,
            whatsappUrl: waUrl,
          });
          return;
        } catch (err) {
          if (err instanceof DOMException && err.name === 'AbortError') {
            setNotice({
              type: 'info',
              title: 'Compartilhamento cancelado',
              detail: `Você pode baixar o PDF ou abrir o WhatsApp da empresa (${COMPANY_INFO.whatsappDisplay}) abaixo.`,
              whatsappUrl: waUrl,
            });
            return;
          }
        }
      }

      triggerDownloadBlob(result.blob, result.fileName);
      const blobUrl = URL.createObjectURL(result.blob);

      setNotice({
        type: 'info',
        title: 'PDF gerado e baixado para envio no WhatsApp',
        detail: `O arquivo "${result.fileName}" foi salvo no aparelho. Toque em "Abrir WhatsApp ${COMPANY_INFO.whatsappDisplay}" abaixo e anexe o documento PDF na conversa.`,
        whatsappUrl: waUrl,
        downloadUrl: blobUrl,
        downloadName: result.fileName,
      });
    } catch {
      setNotice({
        type: 'error',
        title: 'Erro ao preparar envio pelo WhatsApp',
        detail: 'Tente gerar o PDF primeiro e encaminhá-lo manualmente pelo WhatsApp.',
      });
    } finally {
      setIsSendingWhatsapp(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#06070A] text-[#F4F4F5] pb-12">
      {/* Compact Sticky Top Utility Bar (<= 56px, well under 15% mobile cap) */}
      <header className="sticky top-0 z-30 h-14 bg-[#0B0D12]/95 backdrop-blur-md border-b border-white/10 px-3 sm:px-6 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBackToSalesperson}
          className="min-h-[44px] px-2.5 -ml-1 rounded-xl text-sm font-semibold text-[#E4E4E7] hover:bg-white/5 hover:text-[#E7C86A] flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
        >
          <ArrowLeft className="w-4 h-4 text-[#D4AF37] shrink-0" />
          <span>Vendedor</span>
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
            {formatBRL(totalAmount)}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setShowResetConfirm(true)}
          className="min-h-[44px] px-3 rounded-xl text-xs sm:text-sm font-semibold text-[#D4D4D8] hover:bg-white/5 hover:text-[#E7C86A] flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
        >
          <RotateCcw className="w-4 h-4 text-[#22D3EE]/80 shrink-0" />
          <span>Novo</span>
        </button>
      </header>

      {/* Main Premium Graphite Document Container */}
      <main className="max-w-5xl mx-auto px-2 sm:px-5 pt-3 sm:pt-6">
        <article className="bg-[#11141B] border border-white/10 rounded-2xl shadow-[0_24px_60px_rgba(0,0,0,0.75)] overflow-hidden">
          {/* ===============================================================
              1. CENTERED OFFICIAL LOGO HEADER & O.S. IDENTIFICATION
              =============================================================== */}
          <section className="bg-gradient-to-b from-[#171B24] to-[#11141B] border-b border-white/10 px-4 py-6 sm:px-8 sm:py-7">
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
                <span>Tel. / WhatsApp: {COMPANY_INFO.whatsappDisplay}</span>
              </p>
            </div>

            {/* Identification Bar: O.S. Number, Date, Validity, Salesperson */}
            <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 bg-[#0C0E13] border border-[#D4AF37]/25 rounded-xl p-3.5">
              <div>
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
                    className="w-full min-h-[40px] pl-6 pr-2.5 rounded-lg bg-[#161A23] border border-white/10 font-mono-num text-sm font-bold text-[#F4F4F5] focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="quote-date"
                  className="block text-[10px] font-bold uppercase tracking-wider text-[#A1A1AA] mb-1"
                >
                  Data de Emissão
                </label>
                <input
                  id="quote-date"
                  type="date"
                  value={quote.date}
                  onChange={(e) => updateField('date', e.target.value)}
                  className="w-full min-h-[40px] px-2.5 rounded-lg bg-[#161A23] border border-white/10 font-mono-num text-sm font-semibold text-[#F4F4F5] scheme-dark focus:outline-none focus:border-[#D4AF37]"
                />
              </div>

              <div className="flex flex-col justify-center px-1">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-[#A1A1AA] mb-1">
                  Validade do Orçamento
                </span>
                <span className="text-sm font-semibold text-[#F4F4F5]">
                  {quote.validityDays} dias{' '}
                  <span className="text-xs text-[#A1A1AA] font-normal">(até {validUntilBR})</span>
                </span>
              </div>

              <div className="flex items-center justify-between gap-2 px-1">
                <div className="min-w-0">
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-[#A1A1AA] mb-1">
                    Vendedor Responsável
                  </span>
                  <span className="text-sm font-bold text-[#E7C86A] truncate block">
                    {quote.salesperson}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onBackToSalesperson}
                  className="min-h-[36px] px-2.5 py-1 rounded-lg border border-white/15 bg-[#161A23] text-xs font-semibold text-[#E4E4E7] hover:border-[#D4AF37]/60 hover:text-[#E7C86A] whitespace-nowrap shrink-0 transition-colors"
                >
                  Trocar
                </button>
              </div>
            </div>
          </section>

          {/* ===============================================================
              2. CLIENT & VEHICLE DATA CARDS
              =============================================================== */}
          <section className="p-4 sm:p-6 border-b border-white/10 bg-[#11141B] space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-[1.6fr_1fr] gap-3">
              <div className="p-3 rounded-xl bg-[#161A23] border border-white/10 focus-within:border-[#D4AF37]/70 transition-colors">
                <label
                  htmlFor="client-name"
                  className="block text-[11px] font-bold uppercase tracking-wider text-[#A1A1AA] mb-1"
                >
                  Nome do cliente
                </label>
                <input
                  id="client-name"
                  type="text"
                  value={quote.clientName}
                  onChange={(e) => updateField('clientName', e.target.value)}
                  placeholder="Nome completo do cliente"
                  className="w-full min-h-[40px] text-sm sm:text-base font-medium text-[#F4F4F5] placeholder:text-[#52525B] bg-transparent border-0 p-0 focus:outline-none focus:ring-0"
                />
              </div>

              <div className="p-3 rounded-xl bg-[#161A23] border border-white/10 focus-within:border-[#D4AF37]/70 transition-colors">
                <label
                  htmlFor="client-phone"
                  className="block text-[11px] font-bold uppercase tracking-wider text-[#A1A1AA] mb-1"
                >
                  Telefone do cliente
                </label>
                <input
                  id="client-phone"
                  type="tel"
                  inputMode="tel"
                  value={quote.clientPhone}
                  onChange={(e) => updateField('clientPhone', formatPhoneBR(e.target.value))}
                  placeholder="(11) 99999-9999"
                  className="w-full min-h-[40px] font-mono-num text-sm sm:text-base font-medium text-[#F4F4F5] placeholder:text-[#52525B] bg-transparent border-0 p-0 focus:outline-none focus:ring-0"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-[2fr_1fr_0.8fr] gap-3">
              <div className="p-3 rounded-xl bg-[#161A23] border border-white/10 focus-within:border-[#D4AF37]/70 transition-colors">
                <label
                  htmlFor="vehicle-model"
                  className="block text-[11px] font-bold uppercase tracking-wider text-[#A1A1AA] mb-1"
                >
                  Veículo
                </label>
                <input
                  id="vehicle-model"
                  type="text"
                  value={quote.vehicle}
                  onChange={(e) => updateField('vehicle', e.target.value)}
                  placeholder="Marca / Modelo / Cor"
                  className="w-full min-h-[40px] text-sm sm:text-base font-medium text-[#F4F4F5] placeholder:text-[#52525B] bg-transparent border-0 p-0 focus:outline-none focus:ring-0"
                />
              </div>

              <div className="grid grid-cols-2 sm:contents gap-3">
                <div className="p-3 rounded-xl bg-[#161A23] border border-white/10 focus-within:border-[#D4AF37]/70 transition-colors">
                  <label
                    htmlFor="vehicle-plate"
                    className="block text-[11px] font-bold uppercase tracking-wider text-[#A1A1AA] mb-1"
                  >
                    Placa
                  </label>
                  <input
                    id="vehicle-plate"
                    type="text"
                    value={quote.plate}
                    onChange={(e) => updateField('plate', formatPlateBR(e.target.value))}
                    placeholder="ABC-1D23"
                    maxLength={8}
                    className="w-full min-h-[40px] font-mono-num uppercase text-sm sm:text-base font-bold text-[#E7C86A] placeholder:text-[#52525B] bg-transparent border-0 p-0 focus:outline-none focus:ring-0"
                  />
                </div>

                <div className="p-3 rounded-xl bg-[#161A23] border border-white/10 focus-within:border-[#D4AF37]/70 transition-colors">
                  <label
                    htmlFor="vehicle-year"
                    className="block text-[11px] font-bold uppercase tracking-wider text-[#A1A1AA] mb-1"
                  >
                    Ano
                  </label>
                  <input
                    id="vehicle-year"
                    type="text"
                    inputMode="numeric"
                    value={quote.year}
                    onChange={(e) =>
                      updateField('year', e.target.value.replace(/[^\d/]/g, '').slice(0, 9))
                    }
                    placeholder="2022"
                    className="w-full min-h-[40px] font-mono-num text-sm sm:text-base font-medium text-[#F4F4F5] placeholder:text-[#52525B] bg-transparent border-0 p-0 focus:outline-none focus:ring-0"
                  />
                </div>
              </div>
            </div>
          </section>

          {/* ===============================================================
              3. SERVICES TABLE (16 standard + custom rows)
              =============================================================== */}
          <section>
            <div className="px-4 sm:px-6 py-3.5 bg-[#0C0E13] border-b border-white/10 flex items-center justify-between gap-3">
              <h2 className="font-display text-xs sm:text-sm font-bold uppercase tracking-[0.14em] text-[#E7C86A]">
                Tabela de Serviços
              </h2>
              <span className="text-xs font-medium text-[#22D3EE]/90">
                {activeItemsCount === 1
                  ? '1 serviço preenchido'
                  : `${activeItemsCount} serviços preenchidos`}
              </span>
            </div>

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
                  {quote.services.map((row, idx) => {
                    const isFilled =
                      row.martelinho ||
                      row.pintura ||
                      row.martelinhoNote.trim() !== '' ||
                      row.pinturaNote.trim() !== '' ||
                      row.pecas.trim() !== '' ||
                      row.valor > 0;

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
                                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#71717A] hover:text-red-400 hover:bg-red-500/10 shrink-0"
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
              {quote.services.map((row, idx) => {
                const isFilled =
                  row.martelinho ||
                  row.pintura ||
                  row.martelinhoNote.trim() !== '' ||
                  row.pinturaNote.trim() !== '' ||
                  row.pecas.trim() !== '' ||
                  row.valor > 0;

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

                      {/* Valor input */}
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

                    {/* Controls row: Martelinho + Pintura */}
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
              4. AUTOMATIC TOTAL BAR (TOTAL R$)
              =============================================================== */}
          <section className="border-t border-b border-[#D4AF37]/40 bg-gradient-to-r from-[#161A23] via-[#1B1E28] to-[#161A23] px-4 py-4 sm:px-6 flex items-center justify-between gap-4">
            <div>
              <span className="font-display text-sm sm:text-base font-extrabold uppercase tracking-wider text-[#F4F4F5] block">
                TOTAL R$
              </span>
              <span className="text-xs text-[#A1A1AA]">
                Soma automática dos serviços preenchidos
              </span>
            </div>

            <div className="text-right">
              <span className="font-mono-num text-2xl sm:text-3xl font-extrabold text-[#E7C86A] tracking-tight">
                {formatBRL(totalAmount)}
              </span>
            </div>
          </section>

          {/* ===============================================================
              5. OBSERVATIONS & SIGNATURES (with Institutional Company Signature)
              =============================================================== */}
          <section className="p-4 sm:p-6 space-y-5 bg-[#11141B]">
            {/* Observations */}
            <div>
              <label
                htmlFor="quote-observations"
                className="block text-xs font-bold uppercase tracking-wider text-[#D4AF37] mb-1.5"
              >
                OBSERVAÇÕES
              </label>
              <textarea
                id="quote-observations"
                rows={3}
                value={quote.observations}
                onChange={(e) => updateField('observations', e.target.value)}
                placeholder="Condições de pagamento, prazo estimado de entrega, detalhes adicionais..."
                className="w-full p-3.5 text-sm text-[#F4F4F5] placeholder:text-[#52525B] bg-[#161A23] border border-white/10 rounded-xl focus:outline-none focus:border-[#D4AF37]"
              />
            </div>

            {/* Signatures Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              {/* ASS. TÉCNICO + ASSINATURA DA EMPRESA NA O.S. */}
              <div className="border border-white/10 rounded-xl p-4 bg-[#161A23] flex flex-col justify-between gap-3">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <label
                      htmlFor="tech-signature-name"
                      className="text-xs font-bold uppercase tracking-wider text-[#D4AF37]"
                    >
                      ASS. TÉCNICO
                    </label>
                    <button
                      type="button"
                      onClick={() => setSignatureTarget('tech')}
                      className="min-h-[36px] px-2.5 py-1 rounded-lg border border-white/15 bg-[#0C0E13] text-xs font-semibold text-[#E4E4E7] hover:border-[#D4AF37]/60 hover:text-[#E7C86A] flex items-center gap-1.5 whitespace-nowrap transition-colors"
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

                {/* Official Institutional Company Signature Block */}
                <div className="pt-2.5 border-t border-white/10">
                  <p className="font-display text-xs font-extrabold tracking-wider text-[#F4F4F5] uppercase">
                    {COMPANY_INFO.signatureCompanyName}
                  </p>
                  <p className="font-display text-[11px] font-semibold tracking-widest text-[#E7C86A] uppercase mt-0.5">
                    {quote.salesperson.toUpperCase()}
                  </p>
                </div>
              </div>

              {/* ASS. CLIENTE */}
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
                      className="min-h-[36px] px-2.5 py-1 rounded-lg border border-white/15 bg-[#0C0E13] text-xs font-semibold text-[#E4E4E7] hover:border-[#D4AF37]/60 hover:text-[#E7C86A] flex items-center gap-1.5 whitespace-nowrap transition-colors"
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
                    Aprovação do orçamento · Validade de {quote.validityDays} dias
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* ===============================================================
              6. FEEDBACK BANNER & METALLIC GOLD PRIMARY ACTION BUTTONS
              =============================================================== */}
          <section className="p-4 sm:p-6 bg-[#0C0E13] border-t border-white/10 space-y-4">
            {notice && (
              <div
                role="status"
                className={`p-4 rounded-xl border text-sm ${
                  notice.type === 'error'
                    ? 'bg-red-950/50 border-red-500/40 text-red-200'
                    : notice.type === 'success'
                    ? 'bg-[#131D1A] border-[#22D3EE]/40 text-[#E4E4E7]'
                    : 'bg-[#161A23] border-[#D4AF37]/45 text-[#F4F4F5]'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-bold text-[#E7C86A]">{notice.title}</p>
                    <p className="mt-1 text-xs sm:text-sm text-[#D4D4D8]">{notice.detail}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setNotice(null)}
                    aria-label="Fechar aviso"
                    className="p-1 rounded hover:bg-white/10 text-[#A1A1AA] shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {(notice.whatsappUrl || notice.downloadUrl) && (
                  <div className="mt-3 flex flex-wrap gap-2.5">
                    {notice.downloadUrl && (
                      <a
                        href={notice.downloadUrl}
                        download={notice.downloadName || 'orcamento.pdf'}
                        className="min-h-[42px] px-3.5 py-2 rounded-lg border border-[#D4AF37]/50 bg-[#11141B] text-xs font-bold text-[#E7C86A] inline-flex items-center gap-1.5"
                      >
                        <Download className="w-4 h-4" />
                        <span>Baixar PDF novamente</span>
                      </a>
                    )}
                    {notice.whatsappUrl && (
                      <a
                        href={notice.whatsappUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[42px] px-4 py-2 rounded-lg bg-gradient-to-r from-[#E8CA6B] via-[#D4AF37] to-[#B98E23] text-[#090B10] text-xs font-extrabold inline-flex items-center gap-1.5"
                      >
                        <ExternalLink className="w-4 h-4" />
                        <span>Abrir WhatsApp {COMPANY_INFO.whatsappDisplay}</span>
                      </a>
                    )}
                  </div>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* GERAR ORÇAMENTO PDF */}
              <button
                type="button"
                disabled={isGeneratingPdf || isSendingWhatsapp}
                onClick={handleGeneratePdf}
                className="min-h-[56px] px-5 py-3.5 rounded-xl bg-gradient-to-r from-[#E8CA6B] via-[#D4AF37] to-[#B98E23] text-[#090B10] font-display text-sm sm:text-base font-extrabold uppercase tracking-wide hover:brightness-110 active:scale-[0.99] transition-all flex items-center justify-center gap-2.5 shadow-[0_10px_28px_rgba(212,175,55,0.22)] disabled:opacity-60 cursor-pointer"
              >
                {isGeneratingPdf ? (
                  <Loader2 className="w-5 h-5 animate-spin shrink-0" />
                ) : (
                  <FileText className="w-5 h-5 shrink-0" />
                )}
                <span>GERAR ORÇAMENTO PDF</span>
              </button>

              {/* ENVIAR ORÇAMENTO PELO WHATSAPP */}
              <button
                type="button"
                disabled={isGeneratingPdf || isSendingWhatsapp}
                onClick={handleSendWhatsApp}
                className="min-h-[56px] px-5 py-3.5 rounded-xl bg-gradient-to-r from-[#F0D680] via-[#D4AF37] to-[#C2972B] text-[#090B10] font-display text-sm sm:text-base font-extrabold uppercase tracking-wide hover:brightness-110 active:scale-[0.99] transition-all flex items-center justify-center gap-2.5 shadow-[0_10px_28px_rgba(212,175,55,0.22)] disabled:opacity-60 cursor-pointer"
              >
                {isSendingWhatsapp ? (
                  <Loader2 className="w-5 h-5 animate-spin shrink-0" />
                ) : (
                  <MessageCircle className="w-5 h-5 shrink-0" />
                )}
                <span>ENVIAR ORÇAMENTO PELO WHATSAPP</span>
              </button>
            </div>

            {/* PDF Generated Quick Re-download */}
            {pdfPreview && (
              <div className="p-3.5 rounded-xl bg-[#161A23] border border-white/10 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#F4F4F5] truncate">
                    Último PDF gerado: {pdfPreview.fileName}
                  </p>
                  <p className="text-[11px] text-[#A1A1AA]">
                    Layout A4 com fundo branco pronto para impressão ou compartilhamento
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => triggerDownloadBlob(pdfPreview.blob, pdfPreview.fileName)}
                  className="min-h-[42px] px-4 py-2 rounded-lg border border-[#D4AF37]/60 bg-[#11141B] text-xs font-bold text-[#E7C86A] hover:bg-[#1B202C] inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Download className="w-4 h-4" />
                  <span>Baixar PDF</span>
                </button>
              </div>
            )}

            <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#A1A1AA]">
              <span>
                Destino WhatsApp da empresa:{' '}
                <strong className="text-[#E7C86A]">{COMPANY_INFO.whatsappDisplay}</strong>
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
                  setPdfPreview(null);
                  setNotice(null);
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
