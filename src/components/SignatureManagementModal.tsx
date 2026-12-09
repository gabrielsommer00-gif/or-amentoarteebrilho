import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  FileCheck2,
  Lock,
  RotateCcw,
  ShieldCheck,
  Unlock,
  Upload,
  X,
} from 'lucide-react';
import { OFFICIAL_SIGNATURE_RECORDS, SalespersonId, SalespersonSignatureRecord } from '../types/signatures';
import { formatIsoDateToBR } from '../utils/formatters';
import {
  findSignatureConflict,
  processUploadedSignatureFile,
} from '../utils/signatureRegistry';

interface SignatureManagementModalProps {
  records: SalespersonSignatureRecord[];
  activeQuoteSalesperson: string;
  activeQuoteOsNumber: string;
  onUpdateRecords: (next: SalespersonSignatureRecord[]) => void;
  onClose: () => void;
}

const ADMIN_AUTH_CODE = '1072';

export const SignatureManagementModal: React.FC<SignatureManagementModalProps> = ({
  records,
  activeQuoteSalesperson,
  activeQuoteOsNumber,
  onUpdateRecords,
  onClose,
}) => {
  const [isAdminAuthorized, setIsAdminAuthorized] = useState(false);
  const [showAuthPrompt, setShowAuthPrompt] = useState(false);
  const [authInput, setAuthInput] = useState('');
  const [authError, setAuthError] = useState('');

  const [linkedDocsTarget, setLinkedDocsTarget] = useState<SalespersonSignatureRecord | null>(null);
  const [pendingUpload, setPendingUpload] = useState<{
    record: SalespersonSignatureRecord;
    dataUrl: string;
    aspectRatio: number;
    fingerprint: string;
  } | null>(null);

  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const uploadTargetIdRef = useRef<SalespersonId | null>(null);

  const handleAuthorizeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (authInput.trim() === ADMIN_AUTH_CODE) {
      setIsAdminAuthorized(true);
      setShowAuthPrompt(false);
      setAuthInput('');
      setAuthError('');
      setFeedback({
        type: 'success',
        message: 'Edição administrativa autorizada para esta sessão.',
      });
    } else {
      setAuthError('Código de administrador inválido. Utilize os 4 primeiros dígitos do CNPJ (1072).');
    }
  };

  const handleToggleActive = (rec: SalespersonSignatureRecord) => {
    if (!isAdminAuthorized) {
      setShowAuthPrompt(true);
      return;
    }
    const next = records.map((item) =>
      item.id === rec.id
        ? {
            ...item,
            active: !item.active,
            updatedAt: new Date().toISOString().slice(0, 10),
          }
        : item
    );
    onUpdateRecords(next);
    setFeedback({
      type: 'success',
      message: `Cadastro de ${rec.salespersonName} marcado como ${!rec.active ? 'Ativo' : 'Inativo'}.`,
    });
  };

  const handleRequestReplace = (rec: SalespersonSignatureRecord) => {
    if (!isAdminAuthorized) {
      setShowAuthPrompt(true);
      return;
    }
    setFeedback(null);
    uploadTargetIdRef.current = rec.salespersonId;
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
      fileInputRef.current.click();
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const targetId = uploadTargetIdRef.current;
    if (!file || !targetId) return;

    const targetRecord = records.find((r) => r.salespersonId === targetId);
    if (!targetRecord) return;

    try {
      const processed = await processUploadedSignatureFile(file);

      // Strict exclusivity check: prevent reusing another salesperson's signature
      const conflict = findSignatureConflict(
        targetId,
        processed.fingerprint,
        processed.dataUrl,
        records
      );
      if (conflict) {
        setFeedback({
          type: 'error',
          message: `Bloqueado: esta assinatura já está vinculada exclusivamente a ${conflict.salespersonName}. Cada vendedor deve possuir sua própria assinatura.`,
        });
        return;
      }

      setPendingUpload({
        record: targetRecord,
        dataUrl: processed.dataUrl,
        aspectRatio: processed.aspectRatio,
        fingerprint: processed.fingerprint,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'Não foi possível processar a imagem de assinatura.',
      });
    }
  };

  const handleConfirmPendingUpload = () => {
    if (!pendingUpload || !isAdminAuthorized) return;

    const next = records.map((item) =>
      item.id === pendingUpload.record.id
        ? {
            ...item,
            digitalImageSrc: pendingUpload.dataUrl,
            aspectRatio: pendingUpload.aspectRatio,
            fingerprint: pendingUpload.fingerprint,
            updatedAt: new Date().toISOString().slice(0, 10),
          }
        : item
    );
    onUpdateRecords(next);
    setFeedback({
      type: 'success',
      message: `Assinatura oficial de ${pendingUpload.record.salespersonName} atualizada com sucesso.`,
    });
    setPendingUpload(null);
  };

  const handleRestoreOfficial = (rec: SalespersonSignatureRecord) => {
    if (!isAdminAuthorized) {
      setShowAuthPrompt(true);
      return;
    }
    const official = OFFICIAL_SIGNATURE_RECORDS.find((o) => o.id === rec.id);
    if (!official) return;

    const next = records.map((item) =>
      item.id === rec.id
        ? {
            ...item,
            digitalImageSrc: official.defaultDigitalImagePath,
            aspectRatio: official.aspectRatio,
            fingerprint: official.fingerprint,
            updatedAt: new Date().toISOString().slice(0, 10),
          }
        : item
    );
    onUpdateRecords(next);
    setFeedback({
      type: 'success',
      message: `Assinatura original de ${rec.salespersonName} restaurada.`,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/85 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sig-mgmt-title"
    >
      <div className="w-full sm:max-w-5xl max-h-[92vh] bg-[#11141B] border border-white/15 rounded-t-2xl sm:rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <header className="px-5 py-4 sm:px-7 border-b border-white/10 bg-[#151923] flex items-center justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <h2
              id="sig-mgmt-title"
              className="font-display text-base sm:text-lg font-extrabold tracking-wide text-[#E7C86A] uppercase"
            >
              GERENCIAMENTO DE ASSINATURAS
            </h2>
            <p className="text-xs text-[#A1A1AA] mt-0.5">
              Cadastros individuais e uso exclusivo por vendedor nas O.S. e documentos PDF
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar gerenciamento de assinaturas"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#A1A1AA] hover:bg-white/10 hover:text-white shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        {/* Scrollable Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-5 flex-1">
          {/* Admin Authorization Strip */}
          <div className="p-3.5 sm:p-4 rounded-xl bg-[#0C0E13] border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start sm:items-center gap-3">
              {isAdminAuthorized ? (
                <ShieldCheck className="w-5 h-5 text-[#22D3EE] shrink-0 mt-0.5 sm:mt-0" />
              ) : (
                <Lock className="w-5 h-5 text-[#D4AF37] shrink-0 mt-0.5 sm:mt-0" />
              )}
              <div>
                <p className="text-xs sm:text-sm font-bold text-[#F4F4F5]">
                  {isAdminAuthorized
                    ? 'Administrador Autorizado'
                    : 'Modo de Visualização Protegido'}
                </p>
                <p className="text-xs text-[#A1A1AA]">
                  {isAdminAuthorized
                    ? 'Substituições e alterações de status estão liberadas para esta sessão.'
                    : 'A substituição de assinaturas oficiais exige autorização administrativa.'}
                </p>
              </div>
            </div>

            {isAdminAuthorized ? (
              <button
                type="button"
                onClick={() => {
                  setIsAdminAuthorized(false);
                  setShowAuthPrompt(false);
                }}
                className="min-h-[40px] px-3.5 py-2 rounded-lg border border-white/15 bg-[#161A23] text-xs font-semibold text-[#D4D4D8] hover:border-[#D4AF37]/50 inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Bloquear Edição</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setShowAuthPrompt((prev) => !prev);
                  setAuthError('');
                }}
                className="min-h-[42px] px-4 py-2 rounded-lg bg-gradient-to-r from-[#E8CA6B] via-[#D4AF37] to-[#B98E23] text-[#090B10] text-xs font-extrabold uppercase tracking-wide hover:brightness-110 inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Unlock className="w-3.5 h-3.5" />
                <span>Autorizar Administrador</span>
              </button>
            )}
          </div>

          {/* Admin PIN Prompt */}
          {showAuthPrompt && !isAdminAuthorized && (
            <form
              onSubmit={handleAuthorizeSubmit}
              className="p-4 rounded-xl bg-[#161A23] border border-[#D4AF37]/40 space-y-3"
            >
              <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                <div className="flex-1">
                  <label
                    htmlFor="admin-auth-code"
                    className="block text-xs font-bold text-[#E7C86A] uppercase tracking-wider mb-1"
                  >
                    Autorização Administrativa
                  </label>
                  <p className="text-xs text-[#A1A1AA]">
                    Informe o código de autorização interno (4 primeiros dígitos do CNPJ: 1072) para liberar alterações.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    id="admin-auth-code"
                    type="password"
                    inputMode="numeric"
                    maxLength={8}
                    value={authInput}
                    onChange={(e) => setAuthInput(e.target.value)}
                    placeholder="Código (1072)"
                    className="w-36 min-h-[42px] px-3 rounded-lg bg-[#0C0E13] border border-white/15 font-mono-num text-sm text-white focus:outline-none focus:border-[#D4AF37]"
                  />
                  <button
                    type="submit"
                    className="min-h-[42px] px-4 py-2 rounded-lg bg-gradient-to-r from-[#E8CA6B] via-[#D4AF37] to-[#B98E23] text-[#090B10] text-xs font-extrabold uppercase cursor-pointer"
                  >
                    Confirmar
                  </button>
                </div>
              </div>
              {authError && <p className="text-xs text-red-400 font-medium">{authError}</p>}
            </form>
          )}

          {/* Feedback banner */}
          {feedback && (
            <div
              role="status"
              className={`p-3.5 rounded-xl border text-xs sm:text-sm flex items-start justify-between gap-3 ${
                feedback.type === 'error'
                  ? 'bg-red-950/50 border-red-500/40 text-red-200'
                  : 'bg-[#131D1A] border-[#22D3EE]/40 text-[#E4E4E7]'
              }`}
            >
              <div className="flex items-start gap-2.5">
                {feedback.type === 'error' ? (
                  <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                ) : (
                  <Check className="w-4 h-4 text-[#22D3EE] shrink-0 mt-0.5" />
                )}
                <span>{feedback.message}</span>
              </div>
              <button
                type="button"
                onClick={() => setFeedback(null)}
                className="text-[#A1A1AA] hover:text-white shrink-0"
                aria-label="Fechar mensagem"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Hidden file input for signature replacement */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={handleFileChange}
            className="hidden"
          />

          {/* Three Individual Salesperson Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {records.map((rec) => {
              const isCustomized = rec.digitalImageSrc !== rec.defaultDigitalImagePath;

              return (
                <article
                  key={rec.id}
                  className="bg-[#161A23] border border-white/10 rounded-xl p-4 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    {/* Card Header: Name + Status */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="font-display text-sm sm:text-base font-extrabold text-[#F4F4F5] truncate">
                          {rec.salespersonName}
                        </h3>
                        <p className="font-mono-num text-[11px] text-[#A1A1AA] mt-0.5">
                          ID: {rec.id}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleToggleActive(rec)}
                        title={
                          isAdminAuthorized
                            ? 'Alternar status ativo/inativo'
                            : 'Autorize como administrador para alterar status'
                        }
                        className={`text-xs font-bold tracking-wide uppercase whitespace-nowrap px-2 py-1 rounded-md border transition-colors ${
                          rec.active
                            ? 'text-[#22D3EE] border-[#22D3EE]/35 bg-[#0C0E13]'
                            : 'text-[#A1A1AA] border-white/15 bg-[#0C0E13]'
                        }`}
                      >
                        {rec.active ? 'Ativo' : 'Inativo'}
                      </button>
                    </div>

                    {/* Signature Preview (Crisp ivory pad preserving original blue ink & transparency) */}
                    <div className="rounded-xl bg-[#FAF9F5] border border-[#D4AF37]/35 p-3 h-28 flex items-center justify-center relative overflow-hidden">
                      <img
                        src={rec.digitalImageSrc}
                        alt={`Assinatura oficial de ${rec.salespersonName}`}
                        referrerPolicy="no-referrer"
                        className={`max-h-20 max-w-full object-contain transition-opacity ${
                          rec.active ? 'opacity-100' : 'opacity-40'
                        }`}
                      />
                      {!rec.active && (
                        <span className="absolute bottom-1.5 right-2 text-[10px] font-bold uppercase text-red-700">
                          Inativa
                        </span>
                      )}
                    </div>

                    {/* Metadata (clean unboxed text with typographic separators) */}
                    <div className="text-[11px] text-[#A1A1AA] space-y-1">
                      <p>
                        Cadastro: <span className="text-[#E4E4E7]">{formatIsoDateToBR(rec.registeredAt)}</span>
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        Atualização: <span className="text-[#E4E4E7]">{formatIsoDateToBR(rec.updatedAt)}</span>
                      </p>
                      <p className="truncate">
                        Arquivo digital:{' '}
                        <span className="text-[#D4AF37]">
                          {isCustomized ? 'Personalizado (Admin)' : 'Original tratado (PNG)'}
                        </span>
                      </p>
                    </div>
                  </div>

                  {/* Card Actions */}
                  <div className="space-y-2 pt-2 border-t border-white/10">
                    <button
                      type="button"
                      onClick={() => handleRequestReplace(rec)}
                      className="w-full min-h-[44px] px-3 py-2 rounded-lg bg-gradient-to-r from-[#E8CA6B] via-[#D4AF37] to-[#B98E23] text-[#090B10] text-xs font-extrabold uppercase tracking-wide hover:brightness-110 flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5 shrink-0" />
                      <span>Substituir assinatura</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setLinkedDocsTarget(rec)}
                      className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-white/15 bg-[#0C0E13] text-xs font-semibold text-[#E4E4E7] hover:border-[#D4AF37]/50 hover:text-[#E7C86A] flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <FileCheck2 className="w-3.5 h-3.5 text-[#22D3EE] shrink-0" />
                      <span>Visualizar documentos vinculados</span>
                    </button>

                    {isCustomized && isAdminAuthorized && (
                      <button
                        type="button"
                        onClick={() => handleRestoreOfficial(rec)}
                        className="w-full min-h-[38px] px-3 py-1.5 rounded-lg text-[11px] font-semibold text-[#A1A1AA] hover:text-white hover:bg-white/5 flex items-center justify-center gap-1.5"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Restaurar assinatura original</span>
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </div>

        {/* Sub-modal: Pending Replacement Confirmation */}
        {pendingUpload && (
          <div className="fixed inset-0 z-60 bg-black/80 flex items-center justify-center p-4">
            <div className="w-full max-w-md bg-[#11141B] border border-[#D4AF37]/50 rounded-2xl p-5 space-y-4 shadow-2xl">
              <h3 className="font-display text-base font-bold text-[#E7C86A]">
                Confirmar substituição de assinatura
              </h3>
              <p className="text-xs text-[#D4D4D8]">
                A imagem abaixo substituirá a assinatura digital de{' '}
                <strong className="text-white">{pendingUpload.record.salespersonName}</strong>{' '}
                (ID {pendingUpload.record.id}). A assinatura original permanece preservada no arquivo de referência.
              </p>
              <div className="rounded-xl bg-[#FAF9F5] border border-[#D4AF37]/40 p-3 h-28 flex items-center justify-center">
                <img
                  src={pendingUpload.dataUrl}
                  alt="Pré-visualização da nova assinatura"
                  className="max-h-20 max-w-full object-contain"
                />
              </div>
              <div className="flex items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setPendingUpload(null)}
                  className="min-h-[44px] px-4 py-2 rounded-lg border border-white/15 bg-[#161A23] text-xs font-semibold text-[#E4E4E7]"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleConfirmPendingUpload}
                  className="min-h-[44px] px-5 py-2 rounded-lg bg-gradient-to-r from-[#E8CA6B] via-[#D4AF37] to-[#B98E23] text-[#090B10] text-xs font-extrabold uppercase"
                >
                  Confirmar substituição
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Sub-modal: Linked Documents Viewer */}
        {linkedDocsTarget && (
          <div className="fixed inset-0 z-60 bg-black/80 flex items-center justify-center p-4">
            <div className="w-full max-w-md bg-[#11141B] border border-white/15 rounded-2xl p-5 space-y-4 shadow-2xl">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-display text-base font-bold text-[#F4F4F5]">
                    Documentos Vinculados
                  </h3>
                  <p className="text-xs text-[#E7C86A] font-semibold mt-0.5">
                    {linkedDocsTarget.salespersonName} · {linkedDocsTarget.id}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setLinkedDocsTarget(null)}
                  className="p-1.5 rounded-lg text-[#A1A1AA] hover:text-white hover:bg-white/10"
                  aria-label="Fechar lista de documentos"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="rounded-xl bg-[#FAF9F5] border border-[#D4AF37]/30 p-2.5 h-20 flex items-center justify-center">
                <img
                  src={linkedDocsTarget.digitalImageSrc}
                  alt={`Assinatura de ${linkedDocsTarget.salespersonName}`}
                  className="max-h-14 max-w-full object-contain"
                />
              </div>

              <div className="space-y-2 text-xs">
                <p className="font-bold uppercase tracking-wider text-[#A1A1AA] text-[11px]">
                  Processos comerciais autorizados
                </p>
                <ul className="space-y-1.5">
                  {linkedDocsTarget.linkedDocuments.map((docName) => (
                    <li
                      key={docName}
                      className="p-2.5 rounded-lg bg-[#161A23] border border-white/10 text-[#E4E4E7] flex items-center justify-between gap-2"
                    >
                      <span>{docName}</span>
                      <span className="text-[11px] font-semibold text-[#22D3EE]">
                        {linkedDocsTarget.active ? 'Exclusivo' : 'Pausado'}
                      </span>
                    </li>
                  ))}
                </ul>

                <div className="p-2.5 rounded-lg bg-[#0C0E13] border border-white/10 text-[#A1A1AA]">
                  {activeQuoteSalesperson.trim().toUpperCase() ===
                  linkedDocsTarget.salespersonName.toUpperCase() ? (
                    <p className="text-[#E7C86A] font-semibold">
                      Vinculada neste momento à O.S. Nº {activeQuoteOsNumber || '0001'} em preenchimento.
                    </p>
                  ) : (
                    <p>
                      A O.S. atual ({activeQuoteOsNumber || '0001'}) pertence a outro vendedor; esta assinatura não será inserida nela.
                    </p>
                  )}
                </div>

                <p className="text-[11px] text-[#71717A] break-all">
                  Referência original: {linkedDocsTarget.originalImagePath}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setLinkedDocsTarget(null)}
                className="w-full min-h-[44px] px-4 py-2 rounded-lg bg-gradient-to-r from-[#E8CA6B] via-[#D4AF37] to-[#B98E23] text-[#090B10] text-xs font-extrabold uppercase"
              >
                Fechar
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
