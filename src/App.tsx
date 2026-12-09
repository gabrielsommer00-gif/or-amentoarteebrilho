import { useEffect, useMemo, useState } from 'react';
import { QuoteSheet } from './components/QuoteSheet';
import { SalespersonScreen } from './components/SalespersonScreen';
import { SignatureManagementModal } from './components/SignatureManagementModal';
import {
  createInitialQuoteData,
  getTodayIsoDate,
  peekCurrentOrInitialOsNumber,
  QuoteData,
  SALESPEOPLE,
} from './types/quote';
import { SalespersonSignatureRecord } from './types/signatures';
import { loadSignatureRecords, saveSignatureRecords } from './utils/signatureRegistry';

const STORAGE_KEY = 'arte_brilho_orcamento_v1';
const STEP_STORAGE_KEY = 'arte_brilho_step_v1';

type AppStep = 'salesperson' | 'quote';

function loadSavedQuote(): QuoteData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialQuoteData('');
    const parsed = JSON.parse(raw) as Partial<QuoteData>;
    const normalizedSalesperson =
      parsed.salesperson === 'KHOYO FRANCISCATI' ? 'KHAYO FRANCISCATI' : parsed.salesperson;
    const isValidSalesperson = SALESPEOPLE.some((p) => p.name === normalizedSalesperson);
    const salesperson = isValidSalesperson ? normalizedSalesperson || '' : '';
    const base = createInitialQuoteData(salesperson);
    return {
      ...base,
      ...parsed,
      salesperson,
      osNumber: parsed.osNumber || peekCurrentOrInitialOsNumber(),
      date: parsed.date || getTodayIsoDate(),
      validityDays: parsed.validityDays || 30,
      services:
        Array.isArray(parsed.services) && parsed.services.length > 0
          ? parsed.services
          : base.services,
    };
  } catch {
    return createInitialQuoteData('');
  }
}

function loadSavedStep(initialQuote: QuoteData): AppStep {
  try {
    const savedStep = localStorage.getItem(STEP_STORAGE_KEY);
    if (savedStep === 'quote' && initialQuote.salesperson) {
      return 'quote';
    }
  } catch {
    // Ignore storage error
  }
  return 'salesperson';
}

export default function App() {
  const [quote, setQuote] = useState<QuoteData>(() => loadSavedQuote());
  const [step, setStep] = useState<AppStep>(() => loadSavedStep(loadSavedQuote()));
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
      quote.vehicle.trim() ||
      quote.plate.trim() ||
      quote.observations.trim()
    ) {
      return true;
    }
    return quote.services.some(
      (s) =>
        s.martelinho ||
        s.pintura ||
        s.pecas.trim() !== '' ||
        s.valor > 0 ||
        s.isCustom
    );
  }, [quote]);

  const handleSelectSalesperson = (name: string) => {
    setQuote((prev) => ({
      ...prev,
      salesperson: name,
    }));
  };

  const handleContinue = () => {
    if (!quote.salesperson.trim()) return;
    setStep('quote');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBackToSalesperson = () => {
    setStep('salesperson');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleResetQuote = () => {
    const currentSalesperson = quote.salesperson;
    setQuote(createInitialQuoteData(currentSalesperson, true));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <>
      {step === 'salesperson' ? (
        <SalespersonScreen
          selectedSalesperson={quote.salesperson}
          hasInProgressQuote={hasInProgressQuote}
          onSelect={handleSelectSalesperson}
          onContinue={handleContinue}
          onOpenSignatureManagement={() => setShowSignatureManagement(true)}
        />
      ) : (
        <QuoteSheet
          quote={quote}
          signatureRecords={signatureRecords}
          onChange={setQuote}
          onBackToSalesperson={handleBackToSalesperson}
          onResetQuote={handleResetQuote}
          onOpenSignatureManagement={() => setShowSignatureManagement(true)}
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
