import { FunilariaItem, QuoteData, ServiceRow } from '../types/quote';

export interface FinancialLineItem {
  id: string;
  source: 'service' | 'funilaria';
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
  funilariaItems: FunilariaItem[];
  lineItems: FinancialLineItem[];
  servicesSubtotal: number;
  funilariaSubtotal: number;
  grossSubtotal: number;
  discountAmount: number;
  totalGeneral: number;
}

export function isServiceRowActive(row: ServiceRow): boolean {
  return (
    row.martelinho ||
    row.pintura ||
    row.martelinhoNote.trim().length > 0 ||
    row.pinturaNote.trim().length > 0 ||
    row.pecas.trim().length > 0 ||
    row.valor > 0
  );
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
  const activeServices = (quote.services || []).filter(isServiceRowActive);
  const funilariaItems = Array.isArray(quote.funilariaItems) ? quote.funilariaItems : [];

  const lineItems: FinancialLineItem[] = [];

  activeServices.forEach((row) => {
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

    const val = Math.round((Number(row.valor) || 0) * 100) / 100;
    lineItems.push({
      id: row.id,
      source: 'service',
      category: 'Serviços / Estética',
      serviceName: row.name.trim() || 'Serviço personalizado',
      partOrRegion: row.pecas.trim() || '-',
      workDescription: jobs.length > 0 ? jobs.join(' + ') : 'Serviço geral',
      quantity: 1,
      unitValue: val,
      totalValue: val,
    });
  });

  funilariaItems.forEach((item) => {
    const qty = Math.max(1, Math.floor(Number(item.quantity) || 1));
    const unit = Math.round((Number(item.unitValue) || 0) * 100) / 100;
    const total = Math.round(unit * qty * 100) / 100;
    const servicesDesc =
      item.serviceTypes && item.serviceTypes.length > 0
        ? item.serviceTypes.join(' · ')
        : 'Funilaria';

    const extras: string[] = [servicesDesc];
    if (item.damageLevel) extras.push(`Avaria: ${item.damageLevel}`);
    if (item.damageDescription?.trim()) extras.push(item.damageDescription.trim());
    if (item.notes?.trim()) extras.push(`Obs.: ${item.notes.trim()}`);

    lineItems.push({
      id: item.id,
      source: 'funilaria',
      category: `Funilaria · ${item.categoryLabel}`,
      serviceName: `Funilaria — ${item.partName}`,
      partOrRegion: `${item.categoryLabel} · ${item.partName}`,
      workDescription: extras.join(' | '),
      quantity: qty,
      unitValue: unit,
      totalValue: total,
    });
  });

  const servicesSubtotal =
    Math.round(
      (quote.services || []).reduce((sum, s) => sum + (Number(s.valor) || 0), 0) * 100
    ) / 100;

  const funilariaSubtotal =
    Math.round(
      funilariaItems.reduce(
        (sum, item) =>
          sum +
          (Number(item.unitValue) || 0) * Math.max(1, Math.floor(Number(item.quantity) || 1)),
        0
      ) * 100
    ) / 100;

  const grossSubtotal = Math.round((servicesSubtotal + funilariaSubtotal) * 100) / 100;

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
    funilariaItems,
    lineItems,
    servicesSubtotal,
    funilariaSubtotal,
    grossSubtotal,
    discountAmount,
    totalGeneral,
  };
}
