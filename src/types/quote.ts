export interface Salesperson {
  id: string;
  name: string;
  displayName: string;
  phone: string;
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
  funilaria: boolean;
  funilariaNote: string;
  pecas: string;
  /** Numeric value in BRL (e.g. 350.5) */
  valor: number;
  /** Raw editable string while typing so decimals/commas feel natural */
  valorInput: string;
}

export type FunilariaCategoryId =
  | 'portas'
  | 'tampa-traseira'
  | 'capo'
  | 'paralamas'
  | 'laterais';

export type FunilariaServiceType =
  | 'Recuperação'
  | 'Desamassamento'
  | 'Reparação'
  | 'Alinhamento'
  | 'Substituição';

export type FunilariaDamageLevel = '' | 'Leve' | 'Médio' | 'Grave';

export const FUNILARIA_SERVICE_TYPES: FunilariaServiceType[] = [
  'Recuperação',
  'Desamassamento',
  'Reparação',
  'Alinhamento',
  'Substituição',
];

export const FUNILARIA_DAMAGE_LEVELS: Exclude<FunilariaDamageLevel, ''>[] = [
  'Leve',
  'Médio',
  'Grave',
];

export interface FunilariaPartGroup {
  id: FunilariaCategoryId;
  label: string;
  parts: string[];
}

export const FUNILARIA_PART_GROUPS: FunilariaPartGroup[] = [
  {
    id: 'portas',
    label: 'PORTAS',
    parts: [
      'Porta dianteira esquerda',
      'Porta dianteira direita',
      'Porta traseira esquerda',
      'Porta traseira direita',
    ],
  },
  {
    id: 'tampa-traseira',
    label: 'TAMPA TRASEIRA',
    parts: ['Tampa do porta-malas'],
  },
  {
    id: 'capo',
    label: 'CAPÔ',
    parts: ['Capô dianteiro'],
  },
  {
    id: 'paralamas',
    label: 'PARALAMAS',
    parts: ['Paralama dianteiro esquerdo', 'Paralama dianteiro direito'],
  },
  {
    id: 'laterais',
    label: 'LATERAIS',
    parts: ['Lateral traseira esquerda', 'Lateral traseira direita'],
  },
];

export interface FunilariaItem {
  id: string;
  categoryId: FunilariaCategoryId;
  categoryLabel: string;
  partName: string;
  serviceTypes: FunilariaServiceType[];
  damageDescription?: string;
  damageLevel?: FunilariaDamageLevel;
  quantity: number;
  unitValue: number;
  unitValueInput: string;
  notes: string;
}

export type DiscountType = 'fixed' | 'percent';

export interface QuoteData {
  osNumber: string;
  salespersonId: string;
  salesperson: string;
  salespersonPhone: string;
  /** ISO date string YYYY-MM-DD */
  date: string;
  validityDays: number;
  clientName: string;
  clientPhone: string;
  clientWhatsapp: string;
  clientEmail: string;
  /** Combined vehicle label kept in sync with brand/model for backward compatibility */
  vehicle: string;
  vehicleBrand: string;
  vehicleModel: string;
  vehicleColor: string;
  plate: string;
  year: string;
  services: ServiceRow[];
  /** Legacy field preserved strictly for safe migration of previously saved quotes */
  funilariaItems?: FunilariaItem[];
  discountType: DiscountType;
  discountValue: number;
  discountInput: string;
  paymentMethod: string;
  paymentConditions: string;
  executionDeadline: string;
  observations: string;
  clientAdditionalInfo: string;
  techSignatureName: string;
  techSignatureImage: string;
  clientSignatureName: string;
  clientSignatureImage: string;
  finalizedAt?: string;
  whatsappSentConfirmed?: boolean;
}

export const COMPANY_INFO = {
  brandName: 'ARTE & BRILHO',
  signatureCompanyName: 'ARTE E BRILHO SERV. AUTO',
  systemSubtitle: 'SISTEMA INTERNO DE ORÇAMENTOS',
  legalName: 'ARTE & BRILHO SERVIÇOS AUTOMOTIVOS LTDA ME',
  address: 'Pç. Jaime Pereira Galo, 28 - Olímpico - São Caetano do Sul',
  cnpj: '10.722.159/0001-73',
  email: 'esteticaartebrilho@gmail.com',
  storePhone: '(11) 4227-1096',
  whatsappDisplay: '(11) 4227-1096',
  whatsappInternational: '551142271096',
  whatsappClientMessage: [
    'Olá! Tudo bem?',
    '',
    'A Arte Brilho preparou o orçamento solicitado para o seu veículo.',
    '',
    'Estamos encaminhando o documento com todos os serviços, valores e condições para sua conferência.',
    '',
    'Qualquer dúvida, estamos à disposição!',
    '',
    'Atenciosamente,',
    'Arte Brilho.',
  ].join('\n'),
} as const;

export const SALESPEOPLE: Salesperson[] = [
  {
    id: 'bruno-reis',
    name: 'BRUNO REIS',
    displayName: 'BRUNO REIS',
    phone: '(11) 94243-2247',
    role: 'Consultor Técnico',
  },
  {
    id: 'samuel-santos',
    name: 'SAMUEL SANTOS',
    displayName: 'SAMUEL SANTOS',
    phone: '(11) 98276-9449',
    role: 'Consultor Técnico',
  },
  {
    id: 'khayo-franciscati',
    name: 'KHAYO FRANCISCATI',
    displayName: 'KHAYO FRANCISCATI',
    phone: '',
    role: 'Consultor Técnico',
  },
];

export function resolveSalespersonInfo(nameOrId?: string): Salesperson | null {
  const normalized = (nameOrId || '').trim().toUpperCase();
  if (!normalized) return null;

  const exact = SALESPEOPLE.find(
    (p) =>
      p.id.toUpperCase() === normalized ||
      p.name.toUpperCase() === normalized ||
      p.displayName.toUpperCase() === normalized
  );
  if (exact) return exact;

  if (normalized.includes('BRUNO')) return SALESPEOPLE[0];
  if (normalized.includes('SAMUEL')) return SALESPEOPLE[1];
  if (normalized.includes('KHAYO') || normalized.includes('KHOYO')) return SALESPEOPLE[2];
  return null;
}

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
    funilaria: false,
    funilariaNote: '',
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
  const resolved = resolveSalespersonInfo(salesperson);
  return {
    osNumber: incrementOs ? getNextOsNumber() : peekCurrentOrInitialOsNumber(),
    salespersonId: resolved?.id || '',
    salesperson: resolved?.name || salesperson,
    salespersonPhone: resolved?.phone || '',
    date: getTodayIsoDate(),
    validityDays: 30,
    clientName: '',
    clientPhone: '',
    clientWhatsapp: '',
    clientEmail: '',
    vehicle: '',
    vehicleBrand: '',
    vehicleModel: '',
    vehicleColor: '',
    plate: '',
    year: '',
    services: createInitialServices(),
    funilariaItems: [],
    discountType: 'fixed',
    discountValue: 0,
    discountInput: '',
    paymentMethod: '',
    paymentConditions: '',
    executionDeadline: '',
    observations: '',
    clientAdditionalInfo: '',
    techSignatureName: '',
    techSignatureImage: '',
    clientSignatureName: '',
    clientSignatureImage: '',
    finalizedAt: '',
    whatsappSentConfirmed: false,
  };
}
