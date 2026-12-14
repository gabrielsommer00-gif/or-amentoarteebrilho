export function formatBRL(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safe);
}

export function formatBRLNumberOnly(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safe);
}

/**
 * Parses flexible Brazilian or standard currency input strings:
 * "350", "350,50", "1.250,00", "350.50" -> number
 */
export function parseCurrencyInput(raw: string): number {
  if (!raw) return 0;
  const cleaned = raw.replace(/[^\d.,]/g, '').trim();
  if (!cleaned) return 0;

  const hasComma = cleaned.includes(',');
  const hasDot = cleaned.includes('.');

  let normalized = cleaned;
  if (hasComma && hasDot) {
    // e.g. 1.250,50 -> remove dots, replace comma with dot
    normalized = cleaned.replace(/\./g, '').replace(',', '.');
  } else if (hasComma) {
    // e.g. 350,50 -> replace comma with dot
    normalized = cleaned.replace(',', '.');
  } else if (hasDot) {
    // Check if dot is used as thousand separator (e.g. 1.250) or decimal (350.50)
    const parts = cleaned.split('.');
    if (parts.length === 2 && parts[1].length === 3) {
      normalized = parts.join('');
    } else if (parts.length > 2) {
      normalized = parts.join('');
    }
  }

  const parsed = Number.parseFloat(normalized);
  if (!Number.isFinite(parsed) || parsed < 0) return 0;
  return Math.round(parsed * 100) / 100;
}

export function formatPhoneBR(raw: string): string {
  let digits = raw.replace(/\D/g, '');
  if (digits.startsWith('55') && digits.length >= 12) {
    digits = digits.slice(2);
  }
  digits = digits.slice(0, 11);
  if (digits.length === 0) return '';
  if (digits.length <= 2) return `(${digits}`;
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

export interface NormalizedBrazilPhone {
  isEmpty: boolean;
  isValid: boolean;
  nationalDigits: string;
  internationalDigits: string;
  nationalFormatted: string;
  internationalFormatted: string;
  error?: string;
}

/**
 * Validates and normalizes Brazilian telephone/WhatsApp numbers to include
 * country code 55 (e.g. "(11) 98276-9449" -> "5511982769449").
 */
export function normalizeBrazilPhone(raw: string): NormalizedBrazilPhone {
  const stripped = (raw || '').replace(/\D/g, '');
  if (!stripped) {
    return {
      isEmpty: true,
      isValid: true,
      nationalDigits: '',
      internationalDigits: '',
      nationalFormatted: '',
      internationalFormatted: '',
    };
  }

  let national = stripped;
  if (national.startsWith('55') && (national.length === 12 || national.length === 13)) {
    national = national.slice(2);
  }
  if (national.startsWith('0') && national.length >= 11) {
    national = national.slice(1);
  }

  if (national.length < 10 || national.length > 11) {
    return {
      isEmpty: false,
      isValid: false,
      nationalDigits: national,
      internationalDigits: '',
      nationalFormatted: formatPhoneBR(national),
      internationalFormatted: '',
      error: 'Informe DDD + número com 10 ou 11 dígitos (ex.: (11) 99999-9999).',
    };
  }

  const ddd = Number.parseInt(national.slice(0, 2), 10);
  if (!Number.isFinite(ddd) || ddd < 11 || ddd > 99) {
    return {
      isEmpty: false,
      isValid: false,
      nationalDigits: national,
      internationalDigits: '',
      nationalFormatted: formatPhoneBR(national),
      internationalFormatted: '',
      error: 'DDD brasileiro inválido.',
    };
  }

  const nationalFormatted = formatPhoneBR(national);
  const internationalDigits = `55${national}`;
  const internationalFormatted = `+55 ${nationalFormatted}`;

  return {
    isEmpty: false,
    isValid: true,
    nationalDigits: national,
    internationalDigits,
    nationalFormatted,
    internationalFormatted,
  };
}

export function getClientTargetWhatsapp(
  clientWhatsapp?: string,
  clientPhone?: string
): NormalizedBrazilPhone {
  const wa = normalizeBrazilPhone(clientWhatsapp || '');
  if (!wa.isEmpty && wa.isValid) return wa;
  const phone = normalizeBrazilPhone(clientPhone || '');
  if (!phone.isEmpty && phone.isValid) return phone;
  return !wa.isEmpty ? wa : phone;
}

export function formatPlateBR(raw: string): string {
  const clean = raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 7);
  if (clean.length <= 3) return clean;
  return `${clean.slice(0, 3)}-${clean.slice(3)}`;
}

export function formatIsoDateToBR(isoDate: string): string {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) {
    const now = new Date();
    return now.toLocaleDateString('pt-BR');
  }
  const [y, m, d] = isoDate.split('-');
  return `${d}/${m}/${y}`;
}

export function addDaysToIsoDateBR(isoDate: string, days: number): string {
  let base: Date;
  if (isoDate && /^\d{4}-\d{2}-\d{2}$/.test(isoDate)) {
    const [y, m, d] = isoDate.split('-').map(Number);
    base = new Date(y, m - 1, d);
  } else {
    base = new Date();
  }
  base.setDate(base.getDate() + days);
  const dd = String(base.getDate()).padStart(2, '0');
  const mm = String(base.getMonth() + 1).padStart(2, '0');
  const yyyy = base.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

export function buildPdfFileName(clientName: string, vehicle: string, isoDate: string): string {
  const slugify = (str: string) =>
    str
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 28);

  const clientPart = slugify(clientName) || 'Cliente';
  const vehiclePart = slugify(vehicle);
  const datePart = (isoDate || '').replace(/-/g, '') || 'Hoje';

  return vehiclePart
    ? `Orcamento_ArteBrilho_${clientPart}_${vehiclePart}_${datePart}.pdf`
    : `Orcamento_ArteBrilho_${clientPart}_${datePart}.pdf`;
}
