export interface Salesperson {
  id: string;
  name: string;
  role: string;
}

export interface ServiceRow {
  id: string;
  order: number;
  name: string;
  isCustom: boolean;
  martelinho: boolean;
  martelinhoNote: string;
  pintura: boolean;
  pinturaNote: string;
  pecas: string;
  /** Numeric value in BRL (e.g. 350.5) */
  valor: number;
  /** Raw editable string while typing so decimals/commas feel natural */
  valorInput: string;
}

export interface QuoteData {
  osNumber: string;
  salesperson: string;
  /** ISO date string YYYY-MM-DD */
  date: string;
  validityDays: number;
  clientName: string;
  clientPhone: string;
  vehicle: string;
  plate: string;
  year: string;
  services: ServiceRow[];
  observations: string;
  techSignatureName: string;
  techSignatureImage: string;
  clientSignatureName: string;
  clientSignatureImage: string;
}

export const COMPANY_INFO = {
  brandName: 'ARTE & BRILHO',
  signatureCompanyName: 'ARTE E BRILHO SERV. AUTO',
  systemSubtitle: 'SISTEMA INTERNO DE ORÇAMENTOS',
  legalName: 'ARTE & BRILHO SERVIÇOS AUTOMOTIVOS LTDA ME',
  address: 'Pç. Jaime Pereira Galo, 28 - Olímpico - São Caetano do Sul',
  cnpj: '10.722.159/0001-73',
  email: 'esteticaartebrilho@gmail.com',
  whatsappDisplay: '(11) 4227-1096',
  whatsappInternational: '551142271096',
  whatsappDefaultMessage:
    'Olá! Segue o orçamento da Arte & Brilho para conferência e encaminhamento ao cliente.',
} as const;

export const SALESPEOPLE: Salesperson[] = [
  { id: 'carlos', name: 'Carlos Henrique', role: 'Consultor Técnico' },
  { id: 'rafael', name: 'Rafael Martins', role: 'Consultor Técnico' },
  { id: 'felipe', name: 'Felipe Andrade', role: 'Consultor Técnico' },
  { id: 'marcos', name: 'Marcos Vinícius', role: 'Consultor Técnico' },
  { id: 'eduardo', name: 'Eduardo Costa', role: 'Consultor Técnico' },
];

export const DEFAULT_SERVICE_NAMES: string[] = [
  'Capô',
  'Porta-malas',
  'Teto',
  'Para-lama dianteiro direito',
  'Porta dianteira direita',
  'Porta traseira direita',
  'Lateral direita',
  'Para-lama dianteiro esquerdo',
  'Porta dianteira esquerda',
  'Porta traseira esquerda',
  'Lateral esquerda',
  'Pintura para-choque dianteiro',
  'Pintura para-choque traseiro',
  'Polimento / Cristalização',
  'Higienização',
  'Vitrificação',
];

export function createInitialServices(): ServiceRow[] {
  return DEFAULT_SERVICE_NAMES.map((name, idx) => ({
    id: `svc-${idx + 1}`,
    order: idx + 1,
    name,
    isCustom: false,
    martelinho: false,
    martelinhoNote: '',
    pintura: false,
    pinturaNote: '',
    pecas: '',
    valor: 0,
    valorInput: '',
  }));
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getNextOsNumber(): string {
  const OS_SEQ_KEY = 'arte_brilho_os_seq_v1';
  try {
    const raw = localStorage.getItem(OS_SEQ_KEY);
    const prev = raw ? Number.parseInt(raw, 10) : 1000;
    const next = Number.isFinite(prev) && prev >= 1000 ? prev + 1 : 1001;
    localStorage.setItem(OS_SEQ_KEY, String(next));
    return String(next).padStart(4, '0');
  } catch {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    return `${hh}${mm}`;
  }
}

export function peekCurrentOrInitialOsNumber(): string {
  const OS_SEQ_KEY = 'arte_brilho_os_seq_v1';
  try {
    const raw = localStorage.getItem(OS_SEQ_KEY);
    if (raw) {
      const val = Number.parseInt(raw, 10);
      if (Number.isFinite(val) && val >= 1000) {
        return String(val).padStart(4, '0');
      }
    }
    localStorage.setItem(OS_SEQ_KEY, '1001');
    return '1001';
  } catch {
    return '1001';
  }
}

export function createInitialQuoteData(salesperson = '', incrementOs = false): QuoteData {
  return {
    osNumber: incrementOs ? getNextOsNumber() : peekCurrentOrInitialOsNumber(),
    salesperson,
    date: getTodayIsoDate(),
    validityDays: 30,
    clientName: '',
    clientPhone: '',
    vehicle: '',
    plate: '',
    year: '',
    services: createInitialServices(),
    observations: '',
    techSignatureName: '',
    techSignatureImage: '',
    clientSignatureName: '',
    clientSignatureImage: '',
  };
}
