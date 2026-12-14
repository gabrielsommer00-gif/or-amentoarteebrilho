import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Loader2,
  MessageCircle,
  RotateCcw,
  X,
} from 'lucide-react';
import { COMPANY_INFO, QuoteData, resolveSalespersonInfo } from '../types/quote';
import { SalespersonSignatureRecord } from '../types/signatures';
import {
  formatBRL,
  formatIsoDateToBR,
  getClientTargetWhatsapp,
  normalizeBrazilPhone,
} from '../utils/formatters';
import { GeneratedPdfResult, generateQuotePdf } from '../utils/pdfGenerator';
import { buildVehicleDisplayName, calculateQuoteTotals } from '../utils/quoteCalculations';
import { getExclusiveSignatureForSalesperson } from '../utils/signatureRegistry';
import { BrandLogo } from './BrandLogo';

interface FinalReviewScreenProps {
  quote: QuoteData;
  signatureRecords: SalespersonSignatureRecord[];
  onBackToQuote: () => void;
  onEditClient: () => void;
  onResetQuote: () => void;
}

interface DispatchNotice {
  type: 'success' | 'info' | 'warning' | 'error';
  title: string;
  detail: string;
  whatsappUrl?: string;
  downloadUrl?: string;
  downloadName?: string;
  needsClientPhone?: boolean;
}

export const FinalReviewScreen: React.FC<FinalReviewScreenProps> = ({
  quote,
  signatureRecords,
  onBackToQuote,
  onEditClient,
  onResetQuote,
}) => {
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [isSharingWhatsapp, setIsSharingWhatsapp] = useState(false);
  const [pdfPreview, setPdfPreview] = useState<GeneratedPdfResult | null>(null);
  const [notice, setNotice] = useState<DispatchNotice | null>(null);
  const [copiedMessage, setCopiedMessage] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);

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
  const vehicleDisplay = useMemo(() => buildVehicleDisplayName(quote), [quote]);
  const targetWhatsapp = useMemo(
    () => getClientTargetWhatsapp(quote.clientWhatsapp, quote.clientPhone),
    [quote.clientWhatsapp, quote.clientPhone]
  );

  const clientContactDisplay = useMemo(() => {
    const wa = normalizeBrazilPhone(quote.clientWhatsapp);
    if (!wa.isEmpty && wa.isValid) return wa.nationalFormatted;
    const ph = normalizeBrazilPhone(quote.clientPhone);
    if (!ph.isEmpty && ph.isValid) return ph.nationalFormatted;
    return quote.clientWhatsapp.trim() || quote.clientPhone.trim() || '-';
  }, [quote.clientWhatsapp, quote.clientPhone]);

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

  const handleCopyMessage = async () => {
    try {
      await navigator.clipboard.writeText(COMPANY_INFO.whatsappClientMessage);
      setCopiedMessage(true);
      setTimeout(() => setCopiedMessage(false), 2500);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleGeneratePdf = async () => {
    setIsGeneratingPdf(true);
    setNotice(null);
    try {
      const result = await generateQuotePdf(quote, { signatureRecords });
      triggerDownloadBlob(result.blob, result.fileName);
      setPdfPreview(result);
    } catch {
      setNotice({
        type: 'error',
        title: 'Não foi possível gerar o PDF',
        detail: 'Verifique os dados informados e tente novamente.',
      });
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  const handleSendWhatsApp = async () => {
    if (!quote.salesperson.trim()) {
      setNotice({
        type: 'error',
        title: 'Vendedor não identificado',
        detail: 'Selecione o vendedor responsável antes de enviar o orçamento.',
      });
      return;
    }

    if (totals.lineItems.length === 0) {
      setNotice({
        type: 'warning',
        title: 'Orçamento sem serviços',
        detail: 'Adicione ao menos um serviço antes de enviar o orçamento.',
      });
      return;
    }

    if (targetWhatsapp.isEmpty || !targetWhatsapp.isValid) {
      setNotice({
        type: 'warning',
        title: 'Telefone do cliente inválido ou não informado',
        detail: 'Informe um número com DDD nos dados do cliente para enviar pelo WhatsApp.',
        needsClientPhone: true,
      });
      return;
    }

    setIsSharingWhatsapp(true);
    setNotice(null);

    try {
      const result = await generateQuotePdf(quote, { signatureRecords });
      setPdfPreview(result);

      const pdfFile = new File([result.blob], result.fileName, {
        type: 'application/pdf',
      });
      const message = COMPANY_INFO.whatsappClientMessage;
      const waUrl = `https://wa.me/${targetWhatsapp.internationalDigits}?text=${encodeURIComponent(
        message
      )}`;
      const blobUrl = URL.createObjectURL(result.blob);

      const canNativeShareFile =
        typeof navigator !== 'undefined' &&
        typeof navigator.share === 'function' &&
        typeof navigator.canShare === 'function' &&
        navigator.canShare({ files: [pdfFile] });

      if (canNativeShareFile) {
        try {
          await navigator.share({
            files: [pdfFile],
            title: `Orçamento Arte & Brilho - ${quote.clientName.trim() || 'Cliente'}`,
            text: message,
          });
          return;
        } catch (err) {
          if (err instanceof DOMException && err.name === 'AbortError') {
            return;
          }
        }
      }

      setNotice({
        type: 'info',
        title: 'Enviar orçamento pelo WhatsApp',
        detail: `Baixe o PDF do orçamento e abra a conversa com ${
          quote.clientName.trim() || 'o cliente'
        } (${targetWhatsapp.internationalFormatted}).`,
        whatsappUrl: waUrl,
        downloadUrl: blobUrl,
        downloadName: result.fileName,
      });
    } catch {
      setNotice({
        type: 'error',
        title: 'Não foi possível preparar o envio',
        detail: 'Tente gerar o PDF novamente.',
      });
    } finally {
      setIsSharingWhatsapp(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#06070A] text-[#F4F4F5] pb-12">
      {/* Compact Sticky Top Bar */}
      <header className="sticky top-0 z-30 h-14 bg-[#0B0D12]/95 backdrop-blur-md border-b border-white/10 px-3 sm:px-6 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBackToQuote}
          className="min-h-[44px] px-2.5 -ml-1 rounded-xl text-sm font-semibold text-[#E4E4E7] hover:bg-white/5 hover:text-[#E7C86A] flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4 text-[#D4AF37] shrink-0" />
          <span>Editar Orçamento</span>
        </button>

        <span className="font-mono-num text-sm sm:text-base font-bold text-[#E7C86A] whitespace-nowrap">
          {formatBRL(totals.totalGeneral)}
        </span>

        <button
          type="button"
          onClick={() => setShowResetConfirm(true)}
          className="min-h-[44px] px-3 rounded-xl text-xs sm:text-sm font-semibold text-[#D4D4D8] hover:bg-white/5 hover:text-[#E7C86A] flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
        >
          <RotateCcw className="w-4 h-4 text-[#22D3EE]/80 shrink-0" />
          <span>Novo</span>
        </button>
      </header>

      <main className="max-w-4xl mx-auto px-3 sm:px-6 pt-4 sm:pt-6 space-y-4">
        <article className="bg-[#11141B] border border-white/10 rounded-2xl shadow-[0_24px_60px_rgba(0,0,0,0.75)] overflow-hidden">
          {/* Identificação e Logomarca da Empresa */}
          <section className="px-4 py-5 sm:px-8 sm:py-6 border-b border-white/10 bg-gradient-to-b from-[#171B24] to-[#11141B] flex flex-col items-center text-center">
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
              <span>Telefone: {COMPANY_INFO.storePhone}</span>
            </p>
          </section>

          {/* Faixa Comercial */}
          <div className="px-4 sm:px-6 py-2.5 bg-[#0C0E13] border-b border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-display font-bold uppercase tracking-[0.12em] text-[#E7C86A]">
              Orçamento Comercial
            </span>
            <span className="text-[#D4D4D8] font-mono-num">
              {formatIsoDateToBR(quote.date)} · Validade: {quote.validityDays || 30} dias
            </span>
          </div>

          <section className="p-4 sm:p-6 space-y-5">
            {/* Dados do Cliente e Veículo */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              <div className="p-4 rounded-xl bg-[#161A23] border border-white/10 space-y-1.5">
                <span className="block text-[11px] font-bold uppercase tracking-wider text-[#D4AF37]">
                  Dados do Cliente
                </span>
                <p className="text-sm sm:text-base font-bold text-white">
                  {quote.clientName.trim() || 'Não informado'}
                </p>
                <p className="font-mono-num text-xs text-[#D4D4D8]">
                  Telefone / WhatsApp: {clientContactDisplay}
                </p>
                {quote.clientEmail.trim() && (
                  <p className="text-xs text-[#A1A1AA]">{quote.clientEmail}</p>
                )}
              </div>

              <div className="p-4 rounded-xl bg-[#161A23] border border-white/10 space-y-1.5">
                <span className="block text-[11px] font-bold uppercase tracking-wider text-[#D4AF37]">
                  Dados do Veículo
                </span>
                <p className="text-sm sm:text-base font-bold text-white">
                  {vehicleDisplay || 'Não informado'}
                </p>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#D4D4D8]">
                  <span>
                    Ano: <strong className="font-mono-num">{quote.year.trim() || '-'}</strong>
                  </span>
                  <span>
                    Placa:{' '}
                    <strong className="font-mono-num uppercase text-[#E7C86A]">
                      {quote.plate.trim() || '-'}
                    </strong>
                  </span>
                </div>
              </div>
            </div>

            {/* Serviços Solicitados */}
            <div className="rounded-xl border border-white/10 bg-[#161A23] overflow-hidden">
              <div className="px-4 py-2.5 bg-[#0C0E13] border-b border-white/10 flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-[#D4AF37]">
                  Serviços Solicitados
                </span>
                <span className="text-xs font-mono-num text-[#A1A1AA]">
                  {totals.lineItems.length}{' '}
                  {totals.lineItems.length === 1 ? 'item' : 'itens'}
                </span>
              </div>
              <div className="divide-y divide-white/8">
                {totals.lineItems.map((item) => (
                  <div
                    key={item.id}
                    className="px-4 py-3 flex items-start justify-between gap-3 text-xs sm:text-sm"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <p className="font-bold text-[#F4F4F5]">{item.serviceName}</p>
                      <p className="text-xs text-[#A1A1AA]">
                        {item.partOrRegion !== '-' ? `Peça: ${item.partOrRegion} · ` : ''}
                        {item.workDescription}
                      </p>
                    </div>
                    <span className="font-mono-num font-bold text-[#E7C86A] shrink-0">
                      {formatBRL(item.totalValue)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Condições Comerciais, Observações e Totais */}
            <div className="grid grid-cols-1 md:grid-cols-[1.25fr_1fr] gap-3.5 items-stretch">
              <div className="p-4 rounded-xl bg-[#161A23] border border-white/10 space-y-2 text-xs sm:text-sm">
                <span className="block text-[11px] font-bold uppercase tracking-wider text-[#D4AF37]">
                  Condições e Observações
                </span>
                <p className="text-[#E4E4E7]">
                  <strong className="text-[#A1A1AA] font-semibold">Pagamento:</strong>{' '}
                  {[quote.paymentMethod.trim(), quote.paymentConditions.trim()]
                    .filter(Boolean)
                    .join(' · ') || 'A combinar'}
                </p>
                {quote.executionDeadline.trim() && (
                  <p className="text-[#E4E4E7]">
                    <strong className="text-[#A1A1AA] font-semibold">Prazo de execução:</strong>{' '}
                    {quote.executionDeadline.trim()}
                  </p>
                )}
                {quote.observations.trim() && (
                  <p className="text-[#D4D4D8] whitespace-pre-line">
                    <strong className="text-[#A1A1AA] font-semibold">Observações:</strong>{' '}
                    {quote.observations.trim()}
                  </p>
                )}
                {quote.clientAdditionalInfo.trim() && (
                  <p className="text-[#D4D4D8] whitespace-pre-line">
                    <strong className="text-[#A1A1AA] font-semibold">
                      Informações adicionais:
                    </strong>{' '}
                    {quote.clientAdditionalInfo.trim()}
                  </p>
                )}
              </div>

              <div className="p-4 rounded-xl bg-[#0C0E13] border border-[#D4AF37]/40 flex flex-col justify-between gap-2">
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs text-[#D4D4D8]">
                    <span>Subtotal</span>
                    <span className="font-mono-num">{formatBRL(totals.servicesSubtotal)}</span>
                  </div>
                  {totals.discountAmount > 0 && (
                    <div className="flex justify-between text-xs text-[#22D3EE]">
                      <span>Desconto</span>
                      <span className="font-mono-num font-bold">
                        - {formatBRL(totals.discountAmount)}
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between pt-2.5 border-t border-white/10">
                  <span className="font-display text-sm sm:text-base font-extrabold uppercase tracking-wider text-white">
                    Total Geral
                  </span>
                  <span className="font-mono-num text-xl sm:text-2xl font-extrabold text-[#E7C86A]">
                    {formatBRL(totals.totalGeneral)}
                  </span>
                </div>
              </div>
            </div>

            {/* Assinatura do Vendedor Responsável e Cliente */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
              <div className="p-4 rounded-xl bg-[#161A23] border border-white/10 flex flex-col justify-between gap-3">
                <div>
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-[#D4AF37] mb-2">
                    Responsável pelo Orçamento
                  </span>
                  {quote.techSignatureImage ? (
                    <div className="rounded-lg border border-white/15 bg-white px-3 py-2 flex items-center justify-center">
                      <img
                        src={quote.techSignatureImage}
                        alt="Assinatura do responsável"
                        className="h-12 object-contain"
                      />
                    </div>
                  ) : exclusiveSignature ? (
                    <div className="rounded-lg border border-[#D4AF37]/30 bg-[#FAF9F5] px-3 py-2 flex items-center justify-center">
                      <img
                        src={exclusiveSignature.digitalImageSrc}
                        alt={`Assinatura de ${exclusiveSignature.salespersonName}`}
                        referrerPolicy="no-referrer"
                        className="h-12 object-contain"
                      />
                    </div>
                  ) : quote.techSignatureName.trim() ? (
                    <p className="text-sm italic text-[#E4E4E7] py-2">
                      {quote.techSignatureName.trim()}
                    </p>
                  ) : null}
                </div>

                <div className="pt-2 border-t border-white/10">
                  <p className="font-display text-xs font-extrabold tracking-wider text-white uppercase">
                    {COMPANY_INFO.signatureCompanyName}
                  </p>
                  <p className="text-xs font-semibold text-[#E7C86A]">
                    {salespersonInfo?.name || quote.salesperson}
                    {resolvedSalespersonPhone ? ` · ${resolvedSalespersonPhone}` : ''}
                  </p>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-[#161A23] border border-white/10 flex flex-col justify-between gap-3">
                <div>
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-[#D4AF37] mb-2">
                    Assinatura do Cliente
                  </span>
                  {quote.clientSignatureImage ? (
                    <div className="rounded-lg border border-white/15 bg-white px-3 py-2 flex items-center justify-center">
                      <img
                        src={quote.clientSignatureImage}
                        alt="Assinatura do cliente"
                        className="h-12 object-contain"
                      />
                    </div>
                  ) : quote.clientSignatureName.trim() ? (
                    <p className="text-sm italic text-[#E4E4E7] py-2">
                      {quote.clientSignatureName.trim()}
                    </p>
                  ) : (
                    <div className="h-12" aria-hidden="true" />
                  )}
                </div>

                <div className="pt-2 border-t border-white/10">
                  <p className="text-xs font-semibold text-[#E4E4E7] uppercase">
                    {quote.clientSignatureName.trim() || quote.clientName.trim() || 'CLIENTE'}
                  </p>
                  <p className="text-[11px] text-[#A1A1AA]">
                    Validade: {quote.validityDays || 30} dias
                  </p>
                </div>
              </div>
            </div>

            {/* Avisos / Fallback de Compartilhamento */}
            {notice && (
              <div
                role="status"
                className={`p-4 rounded-xl border text-sm space-y-3 ${
                  notice.type === 'error'
                    ? 'bg-red-950/50 border-red-500/40 text-red-200'
                    : notice.type === 'warning'
                    ? 'bg-amber-950/40 border-amber-500/40 text-amber-100'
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

                <div className="flex flex-wrap gap-2">
                  {notice.needsClientPhone && (
                    <button
                      type="button"
                      onClick={onEditClient}
                      className="min-h-[42px] px-4 py-2 rounded-lg bg-[#D4AF37] text-[#090B10] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <span>Atualizar Dados do Cliente</span>
                    </button>
                  )}

                  {notice.downloadUrl && (
                    <a
                      href={notice.downloadUrl}
                      download={notice.downloadName || 'orcamento.pdf'}
                      className="min-h-[42px] px-3.5 py-2 rounded-lg border border-[#D4AF37]/50 bg-[#11141B] text-xs font-bold text-[#E7C86A] inline-flex items-center gap-1.5"
                    >
                      <Download className="w-4 h-4" />
                      <span>Baixar PDF</span>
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
                      <span>Abrir WhatsApp</span>
                    </a>
                  )}

                  {notice.whatsappUrl && (
                    <button
                      type="button"
                      onClick={handleCopyMessage}
                      className="min-h-[42px] px-3.5 py-2 rounded-lg border border-white/15 bg-[#0C0E13] text-xs font-semibold text-[#E4E4E7] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      {copiedMessage ? (
                        <>
                          <Check className="w-4 h-4 text-[#22D3EE]" />
                          <span>Mensagem copiada</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-4 h-4 text-[#A1A1AA]" />
                          <span>Copiar mensagem</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Ações Principais: Enviar pelo WhatsApp e Gerar PDF */}
            <div className="grid grid-cols-1 sm:grid-cols-[1.35fr_1fr] gap-3 pt-1">
              <button
                type="button"
                disabled={isGeneratingPdf || isSharingWhatsapp}
                onClick={handleSendWhatsApp}
                className="min-h-[58px] px-5 py-3.5 rounded-xl bg-gradient-to-r from-[#F0D680] via-[#D4AF37] to-[#C2972B] text-[#090B10] font-display text-sm sm:text-base font-extrabold uppercase tracking-wide hover:brightness-110 active:scale-[0.99] transition-all flex items-center justify-center gap-2.5 shadow-[0_10px_28px_rgba(212,175,55,0.28)] disabled:opacity-60 cursor-pointer"
              >
                {isSharingWhatsapp ? (
                  <Loader2 className="w-5 h-5 animate-spin shrink-0" />
                ) : (
                  <MessageCircle className="w-5 h-5 shrink-0" />
                )}
                <span>ENVIAR ORÇAMENTO PELO WHATSAPP</span>
              </button>

              <button
                type="button"
                disabled={isGeneratingPdf || isSharingWhatsapp}
                onClick={handleGeneratePdf}
                className="min-h-[58px] px-5 py-3.5 rounded-xl border border-[#D4AF37]/60 bg-[#161A23] text-[#E7C86A] font-display text-sm font-extrabold uppercase tracking-wide hover:bg-[#1C2230] active:scale-[0.99] transition-all flex items-center justify-center gap-2.5 disabled:opacity-60 cursor-pointer"
              >
                {isGeneratingPdf ? (
                  <Loader2 className="w-5 h-5 animate-spin shrink-0" />
                ) : (
                  <FileText className="w-5 h-5 shrink-0" />
                )}
                <span>GERAR / BAIXAR PDF</span>
              </button>
            </div>

            {pdfPreview && (
              <div className="p-3.5 rounded-xl bg-[#161A23] border border-white/10 flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs font-bold text-[#F4F4F5] truncate">
                  {pdfPreview.fileName}
                </p>
                <button
                  type="button"
                  onClick={() => triggerDownloadBlob(pdfPreview.blob, pdfPreview.fileName)}
                  className="min-h-[40px] px-3.5 py-2 rounded-lg border border-[#D4AF37]/60 bg-[#11141B] text-xs font-bold text-[#E7C86A] hover:bg-[#1B202C] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Baixar PDF</span>
                </button>
              </div>
            )}

            {/* Voltar para Edição */}
            <div className="pt-2 border-t border-white/10 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
              <button
                type="button"
                onClick={onBackToQuote}
                className="min-h-[46px] px-5 py-2.5 rounded-xl border border-white/15 bg-[#161A23] text-xs sm:text-sm font-bold uppercase tracking-wide text-[#E4E4E7] hover:border-[#D4AF37]/50 hover:text-[#E7C86A] inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4 shrink-0" />
                <span>Voltar e Editar Orçamento</span>
              </button>

              <span className="text-xs text-[#A1A1AA] text-center sm:text-right">
                {COMPANY_INFO.storePhone}
              </span>
            </div>
          </section>
        </article>
      </main>

      {showResetConfirm && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reset-review-modal-title"
        >
          <div className="w-full sm:max-w-md bg-[#11141B] rounded-t-2xl sm:rounded-2xl border border-white/15 shadow-2xl p-5 sm:p-6">
            <h3 id="reset-review-modal-title" className="font-display text-lg font-bold text-[#F4F4F5]">
              Iniciar novo orçamento?
            </h3>
            <p className="mt-2 text-sm text-[#A1A1AA]">
              Todos os dados deste orçamento serão limpos para começar uma nova ficha.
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
