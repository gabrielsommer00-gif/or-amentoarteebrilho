import { useEffect, useMemo, useState } from 'react';
import { ClientRegistrationScreen } from './components/ClientRegistrationScreen';
import { FinalReviewScreen } from './components/FinalReviewScreen';
import { QuoteSheet } from './components/QuoteSheet';
import { SalespersonScreen } from './components/SalespersonScreen';
import { SignatureManagementModal } from './components/SignatureManagementModal';
import { QuoteFlowStep } from './components/StepProgressBar';
import {
  createInitialQuoteData,
  getTodayIsoDate,
  peekCurrentOrInitialOsNumber,
  QuoteData,
  resolveSalespersonInfo,
} from './types/quote';
import { SalespersonSignatureRecord } from './types/signatures';
import { migrateLegacyFunilariaToServices } from './utils/quoteCalculations';
import { loadSignatureRecords, saveSignatureRecords } from './utils/signatureRegistry';

const STORAGE_KEY = 'arte_brilho_orcamento_v1';
const STEP_STORAGE_KEY = 'arte_brilho_step_v1';

function loadSavedQuote(): QuoteData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialQuoteData('');
    const parsed = JSON.parse(raw) as Partial<QuoteData>;

    const resolved = resolveSalespersonInfo(parsed.salespersonId || parsed.salesperson);
    const salesperson = resolved ? resolved.name : '';
    const isValid = Boolean(resolved);

    const base = createInitialQuoteData(isValid ? salesperson : '');
    const legacyVehicle = typeof parsed.vehicle === 'string' ? parsed.vehicle : '';

    return {
      ...base,
      ...parsed,
      salespersonId: resolved?.id || parsed.salespersonId || '',
      salesperson: isValid ? salesperson : '',
      salespersonPhone: resolved?.phone || parsed.salespersonPhone || '',
      osNumber: parsed.osNumber || peekCurrentOrInitialOsNumber(),
      date: parsed.date || getTodayIsoDate(),
      validityDays: parsed.validityDays || 30,
      clientWhatsapp: parsed.clientWhatsapp ?? '',
      clientEmail: parsed.clientEmail ?? '',
      vehicleBrand: parsed.vehicleBrand ?? '',
      vehicleModel: parsed.vehicleModel ?? (parsed.vehicleBrand ? '' : legacyVehicle),
      vehicleColor: parsed.vehicleColor ?? '',
      discountType: parsed.discountType === 'percent' ? 'percent' : 'fixed',
      discountValue: Number(parsed.discountValue) || 0,
      discountInput: parsed.discountInput ?? '',
      paymentMethod: parsed.paymentMethod ?? '',
      paymentConditions: parsed.paymentConditions ?? '',
      executionDeadline: parsed.executionDeadline ?? '',
      clientAdditionalInfo: parsed.clientAdditionalInfo ?? '',
      services:
        Array.isArray(parsed.services) && parsed.services.length > 0
          ? migrateLegacyFunilariaToServices(parsed.services, parsed.funilariaItems)
          : migrateLegacyFunilariaToServices(base.services, parsed.funilariaItems),
      funilariaItems: [],
    };
  } catch {
    return createInitialQuoteData('');
  }
}

function loadSavedStep(initialQuote: QuoteData): QuoteFlowStep {
  try {
    const savedStep = localStorage.getItem(STEP_STORAGE_KEY);
    if (
      (savedStep === 'client' || savedStep === 'quote' || savedStep === 'review') &&
      initialQuote.salesperson.trim()
    ) {
      return savedStep;
    }
  } catch {
    // Ignore storage error
  }
  return 'salesperson';
}

export default function App() {
  const [quote, setQuote] = useState<QuoteData>(() => loadSavedQuote());
  const [step, setStep] = useState<QuoteFlowStep>(() => loadSavedStep(loadSavedQuote()));
  const [signatureRecords, setSignatureRecords] = useState<SalespersonSignatureRecord[]>(() =>
    loadSignatureRecords()
  );
  const [showSignatureManagement, setShowSignatureManagement] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(quote));
    } catch {
      // Ignore storage quota errors
    }
  }, [quote]);

  useEffect(() => {
    try {
      localStorage.setItem(STEP_STORAGE_KEY, step);
    } catch {
      // Ignore storage quota errors
    }
  }, [step]);

  useEffect(() => {
    saveSignatureRecords(signatureRecords);
  }, [signatureRecords]);

  const hasInProgressQuote = useMemo(() => {
    if (
      quote.clientName.trim() ||
      quote.clientPhone.trim() ||
      quote.clientWhatsapp.trim() ||
      quote.clientEmail.trim() ||
      quote.vehicle.trim() ||
      quote.vehicleBrand.trim() ||
      quote.vehicleModel.trim() ||
      quote.plate.trim() ||
      quote.observations.trim()
    ) {
      return true;
    }
    return quote.services.some(
      (s) =>
        s.martelinho ||
        s.pintura ||
        s.funilaria ||
        s.martelinhoNote.trim() !== '' ||
        s.pinturaNote.trim() !== '' ||
        s.funilariaNote.trim() !== '' ||
        s.pecas.trim() !== '' ||
        s.valor > 0 ||
        s.isCustom
    );
  }, [quote]);

  const navigateTo = (target: QuoteFlowStep) => {
    if (target !== 'salesperson' && !quote.salesperson.trim()) {
      return;
    }
    setStep(target);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectSalesperson = (salespersonId: string, name: string, phone: string) => {
    setQuote((prev) => ({
      ...prev,
      salespersonId,
      salesperson: name,
      salespersonPhone: phone,
    }));
  };

  const handleResetQuote = () => {
    const currentSalesperson = quote.salesperson;
    setQuote(createInitialQuoteData(currentSalesperson, true));
    setStep('salesperson');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <>
      {step === 'salesperson' && (
        <SalespersonScreen
          selectedSalesperson={quote.salesperson}
          signatureRecords={signatureRecords}
          hasInProgressQuote={hasInProgressQuote}
          onSelect={handleSelectSalesperson}
          onContinue={() => navigateTo('client')}
          onNavigateStep={navigateTo}
          onOpenSignatureManagement={() => setShowSignatureManagement(true)}
        />
      )}

      {step === 'client' && (
        <ClientRegistrationScreen
          quote={quote}
          onChange={setQuote}
          onBack={() => navigateTo('salesperson')}
          onContinue={() => navigateTo('quote')}
          onNavigateStep={navigateTo}
          onResetQuote={handleResetQuote}
        />
      )}

      {step === 'quote' && (
        <QuoteSheet
          quote={quote}
          signatureRecords={signatureRecords}
          onChange={setQuote}
          onBackToSalesperson={() => navigateTo('salesperson')}
          onBackToClient={() => navigateTo('client')}
          onFinalizeQuote={() => navigateTo('review')}
          onNavigateStep={navigateTo}
          onResetQuote={handleResetQuote}
          onOpenSignatureManagement={() => setShowSignatureManagement(true)}
        />
      )}

      {step === 'review' && (
        <FinalReviewScreen
          quote={quote}
          signatureRecords={signatureRecords}
          onBackToQuote={() => navigateTo('quote')}
          onEditClient={() => navigateTo('client')}
          onResetQuote={handleResetQuote}
        />
      )}

      {showSignatureManagement && (
        <SignatureManagementModal
          records={signatureRecords}
          activeQuoteSalesperson={quote.salesperson}
          activeQuoteOsNumber={quote.osNumber}
          onUpdateRecords={setSignatureRecords}
          onClose={() => setShowSignatureManagement(false)}
        />
      )}
    </>
  );
}
