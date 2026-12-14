import { FunilariaItem, QuoteData, ServiceRow } from '../types/quote';
import { formatBRLNumberOnly } from './formatters';

export interface FinancialLineItem {
  id: string;
  source: 'service';
  category: string;
  serviceName: string;
  partOrRegion: string;
  workDescription: string;
  quantity: number;
  unitValue: number;
  totalValue: number;
}

export interface QuoteTotalsBreakdown {
  activeServices: ServiceRow[];
  lineItems: FinancialLineItem[];
  servicesSubtotal: number;
  grossSubtotal: number;
  discountAmount: number;
  totalGeneral: number;
}

const LEGACY_PART_TO_SERVICE_NAME: Record<string, string> = {
  'Capô dianteiro': 'Capô',
  'Tampa do porta-malas': 'Porta-malas',
  'Paralama dianteiro direito': 'Para-lama dianteiro direito',
  'Paralama dianteiro esquerdo': 'Para-lama dianteiro esquerdo',
  'Porta dianteira direita': 'Porta dianteira direita',
  'Porta dianteira esquerda': 'Porta dianteira esquerda',
  'Porta traseira direita': 'Porta traseira direita',
  'Porta traseira esquerda': 'Porta traseira esquerda',
  'Lateral traseira direita': 'Lateral direita',
  'Lateral traseira esquerda': 'Lateral esquerda',
};

export function isServiceRowActive(row: ServiceRow): boolean {
  return (
    row.martelinho ||
    row.pintura ||
    row.funilaria ||
    row.martelinhoNote.trim().length > 0 ||
    row.pinturaNote.trim().length > 0 ||
    row.funilariaNote.trim().length > 0 ||
    row.pecas.trim().length > 0 ||
    row.valor > 0
  );
}

/**
 * Normalizes any legacy `services` entries (missing `funilaria` fields) and safely
 * migrates any legacy `funilariaItems` into unified ServiceRow entries without duplicating values.
 */
export function migrateLegacyFunilariaToServices(
  rawServices: Partial<ServiceRow>[],
  legacyFunilariaItems?: FunilariaItem[]
): ServiceRow[] {
  const rows: ServiceRow[] = rawServices.map((s, idx) => ({
    id: s.id || `svc-${idx + 1}`,
    order: typeof s.order === 'number' ? s.order : idx + 1,
    name: s.name || '',
    isCustom: Boolean(s.isCustom),
    martelinho: Boolean(s.martelinho),
    martelinhoNote: typeof s.martelinhoNote === 'string' ? s.martelinhoNote : '',
    pintura: Boolean(s.pintura),
    pinturaNote: typeof s.pinturaNote === 'string' ? s.pinturaNote : '',
    funilaria: Boolean(s.funilaria),
    funilariaNote: typeof s.funilariaNote === 'string' ? s.funilariaNote : '',
    pecas: typeof s.pecas === 'string' ? s.pecas : '',
    valor: Number(s.valor) || 0,
    valorInput: typeof s.valorInput === 'string' ? s.valorInput : '',
  }));

  if (!Array.isArray(legacyFunilariaItems) || legacyFunilariaItems.length === 0) {
    return rows;
  }

  legacyFunilariaItems.forEach((item) => {
    const qty = Math.max(1, Math.floor(Number(item.quantity) || 1));
    const unit = Number(item.unitValue) || 0;
    const itemTotal = Math.round(unit * qty * 100) / 100;

    const noteParts: string[] = [];
    if (item.serviceTypes && item.serviceTypes.length > 0) {
      noteParts.push(item.serviceTypes.join(', '));
    }
    if (item.damageLevel) noteParts.push(`Avaria: ${item.damageLevel}`);
    if (item.damageDescription?.trim()) noteParts.push(item.damageDescription.trim());
    if (item.notes?.trim()) noteParts.push(item.notes.trim());
    const funilariaNote = noteParts.join(' · ');

    const mappedName = LEGACY_PART_TO_SERVICE_NAME[item.partName] || item.partName;
    const matchIdx = rows.findIndex(
      (r) => !r.isCustom && r.name.toLowerCase() === mappedName.toLowerCase()
    );

    if (matchIdx >= 0 && !rows[matchIdx].funilaria && rows[matchIdx].valor === 0) {
      rows[matchIdx] = {
        ...rows[matchIdx],
        funilaria: true,
        funilariaNote,
        pecas:
          qty > 1
            ? [rows[matchIdx].pecas, `Qtd: ${qty}`].filter(Boolean).join(' · ')
            : rows[matchIdx].pecas,
        valor: itemTotal,
        valorInput: itemTotal > 0 ? formatBRLNumberOnly(itemTotal) : '',
      };
    } else {
      rows.push({
        id: `custom-fun-${item.id}`,
        order: rows.length + 1,
        name: item.partName,
        isCustom: true,
        martelinho: false,
        martelinhoNote: '',
        pintura: false,
        pinturaNote: '',
        funilaria: true,
        funilariaNote,
        pecas: qty > 1 ? `Qtd: ${qty}` : '',
        valor: itemTotal,
        valorInput: itemTotal > 0 ? formatBRLNumberOnly(itemTotal) : '',
      });
    }
  });

  return rows;
}

export function getUnifiedServiceRows(quote: QuoteData): ServiceRow[] {
  return migrateLegacyFunilariaToServices(quote.services || [], quote.funilariaItems);
}

export function buildVehicleDisplayName(quote: Partial<QuoteData>): string {
  const brand = (quote.vehicleBrand || '').trim();
  const model = (quote.vehicleModel || '').trim();
  const color = (quote.vehicleColor || '').trim();
  const composed = [brand, model].filter(Boolean).join(' ');
  const base = composed || (quote.vehicle || '').trim();
  if (!base) return '';
  if (color && !base.toLowerCase().includes(color.toLowerCase())) {
    return `${base} · ${color}`;
  }
  return base;
}

export function calculateQuoteTotals(quote: QuoteData): QuoteTotalsBreakdown {
  const unifiedRows = getUnifiedServiceRows(quote);
  const activeServices = unifiedRows.filter(isServiceRowActive);

  const lineItems: FinancialLineItem[] = activeServices.map((row) => {
    const jobs: string[] = [];
    if (row.martelinho || row.martelinhoNote.trim()) {
      jobs.push(
        row.martelinhoNote.trim()
          ? `Martelinho (${row.martelinhoNote.trim()})`
          : 'Martelinho'
      );
    }
    if (row.pintura || row.pinturaNote.trim()) {
      jobs.push(
        row.pinturaNote.trim() ? `Pintura (${row.pinturaNote.trim()})` : 'Pintura'
      );
    }
    if (row.funilaria || row.funilariaNote.trim()) {
      jobs.push(
        row.funilariaNote.trim() ? `Funilaria (${row.funilariaNote.trim()})` : 'Funilaria'
      );
    }

    const val = Math.round((Number(row.valor) || 0) * 100) / 100;
    return {
      id: row.id,
      source: 'service',
      category: 'Serviços / Peças',
      serviceName: row.name.trim() || 'Serviço personalizado',
      partOrRegion: row.pecas.trim() || '-',
      workDescription: jobs.length > 0 ? jobs.join(' + ') : 'Serviço geral',
      quantity: 1,
      unitValue: val,
      totalValue: val,
    };
  });

  const servicesSubtotal =
    Math.round(unifiedRows.reduce((sum, s) => sum + (Number(s.valor) || 0), 0) * 100) / 100;

  const grossSubtotal = servicesSubtotal;

  const rawDiscount = Math.max(0, Number(quote.discountValue) || 0);
  let discountAmount = 0;
  if (quote.discountType === 'percent') {
    const clampedPct = Math.min(100, rawDiscount);
    discountAmount = Math.round(((grossSubtotal * clampedPct) / 100) * 100) / 100;
  } else {
    discountAmount = Math.min(grossSubtotal, Math.round(rawDiscount * 100) / 100);
  }

  const totalGeneral = Math.max(
    0,
    Math.round((grossSubtotal - discountAmount) * 100) / 100
  );

  return {
    activeServices,
    lineItems,
    servicesSubtotal,
    grossSubtotal,
    discountAmount,
    totalGeneral,
  };
}
