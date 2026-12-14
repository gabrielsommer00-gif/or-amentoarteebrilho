import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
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
  addDaysToIsoDateBR,
  formatBRL,
  formatIsoDateToBR,
  getClientTargetWhatsapp,
} from '../utils/formatters';
import { GeneratedPdfResult, generateQuotePdf } from '../utils/pdfGenerator';
import { buildVehicleDisplayName, calculateQuoteTotals } from '../utils/quoteCalculations';
import { getExclusiveSignatureForSalesperson } from '../utils/signatureRegistry';
import { BrandLogo } from './BrandLogo';
import { QuoteFlowStep, StepProgressBar } from './StepProgressBar';

interface FinalReviewScreenProps {
  quote: QuoteData;
  signatureRecords: SalespersonSignatureRecord[];
  onChange: (updater: (prev: QuoteData) => QuoteData) => void;
  onBackToQuote: () => void;
  onEditClient: () => void;
  onNavigateStep: (step: QuoteFlowStep) => void;
  onResetQuote: () => void;
}

interface DispatchNotice {
  type: 'success' | 'info' | 'warning' | 'error';
  title: string;
  detail: string;
  whatsappUrl?: string;
  downloadUrl?: string;
  downloadName?: string;
  canConfirmManualSent?: boolean;
}

export const FinalReviewScreen: React.FC<FinalReviewScreenProps> = ({
  quote,
  signatureRecords,
  onChange,
  onBackToQuote,
  onEditClient,
  onNavigateStep,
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

  const validUntilBR = useMemo(
    () => addDaysToIsoDateBR(quote.date, quote.validityDays || 30),
    [quote.date, quote.validityDays]
  );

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
      setNotice({
        type: 'success',
        title: 'Orçamento PDF gerado com sucesso',
        detail: `O arquivo "${result.fileName}" foi gerado em A4 com todas as seções, assinatura e telefones atualizados.`,
      });
    } catch {
      setNotice({
        type: 'error',
        title: 'Erro ao gerar o PDF',
        detail: 'Verifique os dados do orçamento e tente novamente.',
      });
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  const handleSendWhatsApp = async () => {
    // 1. Validate quote & target phone
    if (!quote.salesperson.trim()) {
      setNotice({
        type: 'error',
        title: 'Vendedor não identificado',
        detail: 'Volte à Tela 1 e selecione o vendedor responsável antes de compartilhar.',
      });
      return;
    }

    if (totals.lineItems.length === 0) {
      setNotice({
        type: 'warning',
        title: 'Orçamento sem itens preenchidos',
        detail: 'Volte à Tela 3 para lançar os serviços ou peças antes de enviar ao cliente.',
      });
      return;
    }

    if (targetWhatsapp.isEmpty || !targetWhatsapp.isValid) {
      setNotice({
        type: 'warning',
        title: 'WhatsApp / Telefone do cliente ausente ou inválido',
        detail:
          'Cadastre um número de WhatsApp ou telefone brasileiro válido com DDD na Tela 2 para preparar o envio ao cliente.',
      });
      return;
    }

    setIsSharingWhatsapp(true);
    setNotice(null);

    try {
      // 2. Generate latest PDF
      const result = await generateQuotePdf(quote, { signatureRecords });
      setPdfPreview(result);

      // 3. Prepare File & exact message
      const pdfFile = new File([result.blob], result.fileName, {
        type: 'application/pdf',
      });
      const message = COMPANY_INFO.whatsappClientMessage;
      const waUrl = `https://wa.me/${targetWhatsapp.internationalDigits}?text=${encodeURIComponent(
        message
      )}`;
      const blobUrl = URL.createObjectURL(result.blob);

      // 4. Prefer native Web Share API with file attachment (Android / iOS / supported browsers)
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

          setNotice({
            type: 'info',
            title: 'Compartilhamento nativo aberto com o PDF anexado',
            detail: `Selecione o WhatsApp e encaminhe para ${
              quote.clientName.trim() || 'o cliente'
            } (${targetWhatsapp.internationalFormatted}). Confirme abaixo somente após concluir o envio no WhatsApp.`,
            whatsappUrl: waUrl,
            downloadUrl: blobUrl,
            downloadName: result.fileName,
            canConfirmManualSent: true,
          });
          return;
        } catch (err) {
          if (err instanceof DOMException && err.name === 'AbortError') {
            // Preserve quote intact; do NOT mark as sent
            setNotice({
              type: 'warning',
              title: 'Compartilhamento cancelado',
              detail:
                'O envio foi cancelado antes da conclusão. Todos os dados do orçamento permanecem salvos neste aparelho.',
              whatsappUrl: waUrl,
              downloadUrl: blobUrl,
              downloadName: result.fileName,
            });
            return;
          }
        }
      }

      // 5. Fallback when Web Share API with files is unsupported on this device/browser
      setNotice({
        type: 'info',
        title: 'Compartilhamento direto de arquivo indisponível neste navegador',
        detail: `Este navegador não suporta anexar PDF diretamente via Web Share API. Baixe o documento pronto abaixo e abra a conversa com ${
          quote.clientName.trim() || 'o cliente'
        } (${targetWhatsapp.internationalFormatted}) com a mensagem automática já preenchida.`,
        whatsappUrl: waUrl,
        downloadUrl: blobUrl,
        downloadName: result.fileName,
        canConfirmManualSent: true,
      });
    } catch {
      setNotice({
        type: 'error',
        title: 'Não foi possível preparar o documento para o WhatsApp',
        detail: 'Tente gerar o PDF novamente ou revise os dados preenchidos.',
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

        <div className="flex items-center gap-2 min-w-0">
          <span className="text-xs font-mono-num text-[#22D3EE] whitespace-nowrap">
            O.S. #{quote.osNumber}
          </span>
          <span className="text-white/20 hidden sm:inline" aria-hidden="true">
            ·
          </span>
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

      <main className="max-w-4xl mx-auto px-3 sm:px-6 pt-4 sm:pt-6 space-y-4">
        <StepProgressBar
          currentStep="review"
          hasSalesperson={Boolean(quote.salesperson.trim())}
          onNavigate={onNavigateStep}
        />

        <article className="bg-[#11141B] border border-white/10 rounded-2xl shadow-[0_24px_60px_rgba(0,0,0,0.75)] overflow-hidden">
          {/* Header */}
          <section className="px-4 py-5 sm:px-8 sm:py-6 border-b border-white/10 bg-gradient-to-b from-[#171B24] to-[#11141B] flex flex-col items-center text-center">
            <BrandLogo variant="header" />
            <h1 className="font-display text-base sm:text-lg font-extrabold text-[#E7C86A] mt-3 uppercase tracking-wide">
              Etapa Final · Conferência, PDF e WhatsApp
            </h1>
            <p className="text-xs text-[#A1A1AA] mt-1">
              O.S. #{quote.osNumber} · Emitido em {formatIsoDateToBR(quote.date)} · Válido até{' '}
              {validUntilBR}
            </p>
            {quote.whatsappSentConfirmed && (
              <p className="mt-2 text-xs font-bold text-[#22D3EE] inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Envio pelo WhatsApp confirmado pelo vendedor</span>
              </p>
            )}
          </section>

          {/* Conference Grid */}
          <section className="p-4 sm:p-6 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {/* Client & Target WhatsApp */}
              <div className="p-4 rounded-xl bg-[#161A23] border border-white/10 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#D4AF37]">
                    Cliente e Destino WhatsApp
                  </span>
                  <button
                    type="button"
                    onClick={onEditClient}
                    className="text-xs font-semibold text-[#22D3EE] hover:underline cursor-pointer"
                  >
                    Editar
                  </button>
                </div>
                <p className="text-sm sm:text-base font-bold text-white">
                  {quote.clientName.trim() || 'Cliente não informado'}
                </p>
                {!targetWhatsapp.isEmpty && targetWhatsapp.isValid ? (
                  <p className="font-mono-num text-xs font-bold text-[#22D3EE]">
                    WhatsApp destino: {targetWhatsapp.internationalFormatted}
                  </p>
                ) : (
                  <p className="text-xs text-amber-300 flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span>Cadastre um número com DDD para enviar ao cliente.</span>
                  </p>
                )}
                {quote.clientEmail.trim() && (
                  <p className="text-xs text-[#A1A1AA]">{quote.clientEmail}</p>
                )}
                <p className="text-xs text-[#D4D4D8] pt-1 border-t border-white/10">
                  Veículo: <strong>{vehicleDisplay || '-'}</strong>
                  {quote.year ? ` · ${quote.year}` : ''}
                  {quote.plate ? ` · Placa ${quote.plate}` : ''}
                </p>
              </div>

              {/* Salesperson + Signature */}
              <div className="p-4 rounded-xl bg-[#161A23] border border-white/10 space-y-2">
                <span className="block text-[11px] font-bold uppercase tracking-wider text-[#D4AF37]">
                  Vendedor e Assinatura Vinculada
                </span>
                <div>
                  <p className="text-sm font-bold text-white">
                    {salespersonInfo?.name || quote.salesperson}
                  </p>
                  <p className="font-mono-num text-xs font-semibold text-[#E7C86A]">
                    Tel. vendedor: {resolvedSalespersonPhone}
                  </p>
                  <p className="font-mono-num text-[11px] text-[#A1A1AA]">
                    Tel. oficial loja: {COMPANY_INFO.storePhone}
                  </p>
                </div>
                {exclusiveSignature && !quote.techSignatureImage && (
                  <div className="rounded-lg border border-[#D4AF37]/30 bg-[#FAF9F5] px-3 py-1.5 flex items-center justify-between gap-2">
                    <img
                      src={exclusiveSignature.digitalImageSrc}
                      alt={`Assinatura de ${exclusiveSignature.salespersonName}`}
                      referrerPolicy="no-referrer"
                      className="h-9 object-contain"
                    />
                    <span className="text-[10px] font-semibold text-[#52525B]">
                      {exclusiveSignature.id}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Itemized Conference Table */}
            <div className="rounded-xl border border-white/10 bg-[#161A23] overflow-hidden">
              <div className="px-4 py-2.5 bg-[#0C0E13] border-b border-white/10 flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-[#D4AF37]">
                  Itens do Orçamento ({totals.lineItems.length})
                </span>
                <button
                  type="button"
                  onClick={onBackToQuote}
                  className="text-xs font-semibold text-[#22D3EE] hover:underline cursor-pointer"
                >
                  Alterar itens
                </button>
              </div>
              <div className="divide-y divide-white/8">
                {totals.lineItems.map((item) => (
                  <div
                    key={item.id}
                    className="px-4 py-2.5 flex items-start justify-between gap-3 text-xs sm:text-sm"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-[#F4F4F5]">{item.serviceName}</p>
                      <p className="text-xs text-[#A1A1AA]">
                        {item.partOrRegion !== '-' ? `${item.partOrRegion} · ` : ''}
                        {item.workDescription} · Qtd {item.quantity} × {formatBRL(item.unitValue)}
                      </p>
                    </div>
                    <span className="font-mono-num font-bold text-[#E7C86A] shrink-0">
                      {formatBRL(item.totalValue)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Financial Totals Banner */}
            <div className="p-4 rounded-xl bg-[#0C0E13] border border-[#D4AF37]/40 space-y-1.5">
              <div className="flex justify-between text-xs text-[#D4D4D8]">
                <span>Subtotal Serviços</span>
                <span className="font-mono-num">{formatBRL(totals.servicesSubtotal)}</span>
              </div>
              {totals.funilariaSubtotal > 0 && (
                <div className="flex justify-between text-xs text-[#D4D4D8]">
                  <span>Subtotal Funilaria</span>
                  <span className="font-mono-num">{formatBRL(totals.funilariaSubtotal)}</span>
                </div>
              )}
              {totals.discountAmount > 0 && (
                <div className="flex justify-between text-xs text-[#22D3EE]">
                  <span>Desconto</span>
                  <span className="font-mono-num font-bold">
                    - {formatBRL(totals.discountAmount)}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between pt-2 border-t border-white/10">
                <span className="font-display text-sm sm:text-base font-extrabold uppercase tracking-wider text-white">
                  Total Geral
                </span>
                <span className="font-mono-num text-xl sm:text-2xl font-extrabold text-[#E7C86A]">
                  {formatBRL(totals.totalGeneral)}
                </span>
              </div>
            </div>

            {/* Notice / Fallback Area */}
            {notice && (
              <div
                role="status"
                className={`p-4 rounded-xl border text-sm space-y-3 ${
                  notice.type === 'error'
                    ? 'bg-red-950/50 border-red-500/40 text-red-200'
                    : notice.type === 'warning'
                    ? 'bg-amber-950/40 border-amber-500/40 text-amber-100'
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

                <div className="flex flex-wrap gap-2">
                  {notice.type === 'warning' && (targetWhatsapp.isEmpty || !targetWhatsapp.isValid) && (
                    <button
                      type="button"
                      onClick={onEditClient}
                      className="min-h-[42px] px-4 py-2 rounded-lg bg-[#D4AF37] text-[#090B10] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <span>Ir para Cadastro do Cliente</span>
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
                      <span>Abrir WhatsApp do Cliente</span>
                    </a>
                  )}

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

                  {notice.canConfirmManualSent && !quote.whatsappSentConfirmed && (
                    <button
                      type="button"
                      onClick={() =>
                        onChange((prev) => ({ ...prev, whatsappSentConfirmed: true }))
                      }
                      className="min-h-[42px] px-4 py-2 rounded-lg border border-[#22D3EE]/50 bg-[#131D1A] text-xs font-bold text-[#22D3EE] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Confirmar que enviei pelo WhatsApp</span>
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Primary Dispatch CTAs */}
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
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#F4F4F5] truncate">
                    Documento pronto: {pdfPreview.fileName}
                  </p>
                  <p className="text-[11px] text-[#A1A1AA]">
                    Layout A4 com assinatura exclusiva e telefones oficiais
                  </p>
                </div>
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

            {/* Back to edit */}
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
                Telefone oficial da loja:{' '}
                <strong className="text-[#E7C86A]">{COMPANY_INFO.storePhone}</strong>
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
              Todos os dados deste orçamento serão limpos para começar uma nova O.S. sequencial.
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
