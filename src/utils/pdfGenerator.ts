import { jsPDF } from 'jspdf';
import { renderBrandLogoPngDataUrl } from '../components/BrandLogo';
import { COMPANY_INFO, QuoteData, ServiceRow } from '../types/quote';
import { SalespersonSignatureRecord } from '../types/signatures';
import {
  addDaysToIsoDateBR,
  buildPdfFileName,
  formatBRL,
  formatIsoDateToBR,
} from './formatters';
import {
  getExclusiveSignatureForSalesperson,
  loadSignaturePngForPdf,
} from './signatureRegistry';

export interface GeneratedPdfResult {
  blob: Blob;
  fileName: string;
  dataUri: string;
}

const PAGE_W = 210;
const PAGE_H = 297;
const MARGIN = 10;
const CONTENT_W = PAGE_W - MARGIN * 2; // 190mm
const FOOTER_Y = PAGE_H - 11; // 286mm
const MAX_Y = PAGE_H - 18; // 279mm safe content limit

// Brand palette (matches reference screenshot & Arte & Brilho identity)
const COLOR_CHARCOAL: [number, number, number] = [20, 24, 32]; // #141820
const COLOR_GOLD: [number, number, number] = [212, 175, 55]; // #D4AF37
const COLOR_GOLD_LIGHT: [number, number, number] = [229, 193, 88]; // #E5C158
const COLOR_GOLD_CREAM: [number, number, number] = [250, 246, 232]; // #FAF6E8
const COLOR_IVORY_ROW: [number, number, number] = [250, 249, 245]; // #FAF9F5
const COLOR_STRIP_BG: [number, number, number] = [244, 244, 246]; // #F4F4F6
const COLOR_INK: [number, number, number] = [17, 17, 17]; // #111111
const COLOR_TEXT_MUTED: [number, number, number] = [82, 82, 91]; // #52525B
const COLOR_TEXT_LIGHT: [number, number, number] = [212, 212, 216]; // #D4D4D8
const COLOR_BORDER: [number, number, number] = [212, 212, 216]; // #D4D4D8
const COLOR_BORDER_DARK: [number, number, number] = [63, 63, 70]; // #3F3F46

function isRowActive(row: ServiceRow): boolean {
  return (
    row.martelinho ||
    row.pintura ||
    row.martelinhoNote.trim().length > 0 ||
    row.pinturaNote.trim().length > 0 ||
    row.pecas.trim().length > 0 ||
    row.valor > 0
  );
}

export interface GeneratePdfOptions {
  preloadedLogo?: { dataUrl: string; aspectRatio: number };
  preloadedSignature?: { dataUrl: string; aspectRatio: number } | null;
  signatureRecords?: SalespersonSignatureRecord[];
}

export async function generateQuotePdf(
  quote: QuoteData,
  optionsOrLogo?: GeneratePdfOptions | { dataUrl: string; aspectRatio: number }
): Promise<GeneratedPdfResult> {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const isLegacyLogo =
    optionsOrLogo && 'dataUrl' in optionsOrLogo && 'aspectRatio' in optionsOrLogo;
  const options: GeneratePdfOptions = isLegacyLogo
    ? { preloadedLogo: optionsOrLogo }
    : (optionsOrLogo as GeneratePdfOptions) || {};

  const { dataUrl: logoPng, aspectRatio } =
    options.preloadedLogo ?? (await renderBrandLogoPngDataUrl());

  const exclusiveRecord = getExclusiveSignatureForSalesperson(
    quote.salesperson,
    options.signatureRecords
  );
  const salespersonSigPng =
    options.preloadedSignature !== undefined
      ? options.preloadedSignature
      : await loadSignaturePngForPdf(exclusiveRecord);

  const formattedDate = formatIsoDateToBR(quote.date);
  const validityDays = quote.validityDays || 30;
  const validUntil = addDaysToIsoDateBR(quote.date, validityDays);
  const salespersonUpper = (quote.salesperson || '-').toUpperCase();

  // Table columns matching reference screenshot layout (total = 190mm)
  const colW = {
    martelinho: 24,
    pintura: 24,
    service: 110,
    valor: 32,
  };

  const colX = {
    martelinho: MARGIN,
    pintura: MARGIN + colW.martelinho,
    service: MARGIN + colW.martelinho + colW.pintura,
    valor: MARGIN + colW.martelinho + colW.pintura + colW.service,
  };

  let y = MARGIN;

  // =========================================================================
  // 1. PREMIUM DARK CHARCOAL & METALLIC GOLD HEADER BANNER
  // =========================================================================
  const headerH = 26;
  doc.setFillColor(...COLOR_CHARCOAL);
  doc.setDrawColor(...COLOR_GOLD);
  doc.setLineWidth(0.75);
  doc.roundedRect(MARGIN, y, CONTENT_W, headerH, 2, 2, 'FD');

  // Official Logo on the left inside the dark banner
  const logoSlotX = MARGIN + 4;
  const logoH = 18.5;
  const logoW = Math.min(42, logoH * (aspectRatio || 1.77));
  const logoY = y + (headerH - logoH) / 2;

  if (logoPng) {
    doc.addImage(logoPng, 'PNG', logoSlotX, logoY, logoW, logoH);
  } else {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(...COLOR_GOLD_LIGHT);
    doc.text(COMPANY_INFO.brandName, logoSlotX + 2, y + 14);
  }

  // Corporate Details on the right inside the dark banner
  const infoX = logoSlotX + logoW + 6;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.2);
  doc.setTextColor(...COLOR_GOLD_LIGHT);
  doc.text(COMPANY_INFO.legalName, infoX, y + 6.8);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.8);
  doc.setTextColor(255, 255, 255);
  doc.text('Martelinho de Ouro  ·  Estética e Funilaria Automotiva', infoX, y + 11.2);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.8);
  doc.setTextColor(...COLOR_TEXT_LIGHT);
  doc.text(`Endereço: ${COMPANY_INFO.address}`, infoX, y + 15.6);
  doc.text(
    `CNPJ: ${COMPANY_INFO.cnpj}   |   E-mail: ${COMPANY_INFO.email}`,
    infoX,
    y + 19.2
  );
  doc.text(
    `Telefone / WhatsApp: ${COMPANY_INFO.whatsappDisplay}   |   Vendedor: ${salespersonUpper}`,
    infoX,
    y + 22.8
  );

  y += headerH + 2.5;

  // =========================================================================
  // 2. DOCUMENT IDENTIFICATION STRIP
  // =========================================================================
  const stripH = 7.2;
  doc.setFillColor(...COLOR_STRIP_BG);
  doc.setDrawColor(...COLOR_BORDER);
  doc.setLineWidth(0.28);
  doc.roundedRect(MARGIN, y, CONTENT_W, stripH, 1, 1, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.4);
  doc.setTextColor(...COLOR_INK);
  doc.text(`ORÇAMENTO COMERCIAL Nº O.S. ${quote.osNumber || '0001'}`, MARGIN + 3, y + 4.8);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.2);
  doc.setTextColor(...COLOR_TEXT_MUTED);
  doc.text(
    `Vendedor: ${salespersonUpper}   |   Validade: ${validityDays} dias (até ${validUntil})`,
    PAGE_W - MARGIN - 3,
    y + 4.8,
    { align: 'right' }
  );

  y += stripH + 2;

  // =========================================================================
  // 3. CLIENT & VEHICLE DATA GRID (3 columns x 2 rows)
  // =========================================================================
  const gridRowH = 9.2;
  const c1W = 92; // CLIENTE / VEÍCULO
  const c2W = 56; // TELEFONE / PLACA
  const c3W = CONTENT_W - c1W - c2W; // DATA / ANO (42mm)

  doc.setDrawColor(...COLOR_BORDER);
  doc.setLineWidth(0.25);

  // Row 1: CLIENTE | TELEFONE / WHATSAPP | DATA DO ORÇAMENTO
  doc.setFillColor(255, 255, 255);
  doc.rect(MARGIN, y, CONTENT_W, gridRowH * 2, 'FD');
  doc.line(MARGIN, y + gridRowH, MARGIN + CONTENT_W, y + gridRowH);
  doc.line(MARGIN + c1W, y, MARGIN + c1W, y + gridRowH * 2);
  doc.line(MARGIN + c1W + c2W, y, MARGIN + c1W + c2W, y + gridRowH * 2);

  // Labels Row 1
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.2);
  doc.setTextColor(...COLOR_TEXT_MUTED);
  doc.text('CLIENTE', MARGIN + 2.5, y + 3.3);
  doc.text('TELEFONE / WHATSAPP', MARGIN + c1W + 2.5, y + 3.3);
  doc.text('DATA DO ORÇAMENTO', MARGIN + c1W + c2W + 2.5, y + 3.3);

  // Values Row 1
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(...COLOR_INK);
  doc.text((quote.clientName.trim() || '-').slice(0, 48), MARGIN + 2.5, y + 7.4);
  doc.text((quote.clientPhone.trim() || '-').slice(0, 26), MARGIN + c1W + 2.5, y + 7.4);
  doc.text(formattedDate, MARGIN + c1W + c2W + 2.5, y + 7.4);

  // Labels Row 2
  const r2Y = y + gridRowH;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.2);
  doc.setTextColor(...COLOR_TEXT_MUTED);
  doc.text('VEÍCULO', MARGIN + 2.5, r2Y + 3.3);
  doc.text('PLACA', MARGIN + c1W + 2.5, r2Y + 3.3);
  doc.text('ANO', MARGIN + c1W + c2W + 2.5, r2Y + 3.3);

  // Values Row 2
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(...COLOR_INK);
  doc.text((quote.vehicle.trim() || '-').slice(0, 48), MARGIN + 2.5, r2Y + 7.4);
  doc.text((quote.plate.trim() || '-').toUpperCase().slice(0, 14), MARGIN + c1W + 2.5, r2Y + 7.4);
  doc.text((quote.year.trim() || '-').slice(0, 12), MARGIN + c1W + c2W + 2.5, r2Y + 7.4);

  y += gridRowH * 2 + 3;

  // =========================================================================
  // 4. SOPHISTICATED SERVICES TABLE
  // =========================================================================
  const drawTableHeader = (startY: number): number => {
    const thH = 7.4;
    doc.setFillColor(...COLOR_CHARCOAL);
    doc.setDrawColor(...COLOR_CHARCOAL);
    doc.setLineWidth(0.3);
    doc.rect(MARGIN, startY, CONTENT_W, thH, 'FD');

    // Subtle column dividers inside header
    doc.setDrawColor(...COLOR_BORDER_DARK);
    doc.setLineWidth(0.2);
    doc.line(colX.pintura, startY + 1, colX.pintura, startY + thH - 1);
    doc.line(colX.service, startY + 1, colX.service, startY + thH - 1);
    doc.line(colX.valor, startY + 1, colX.valor, startY + thH - 1);

    // Metallic gold bottom accent line under table header
    doc.setDrawColor(...COLOR_GOLD);
    doc.setLineWidth(0.5);
    doc.line(MARGIN, startY + thH, MARGIN + CONTENT_W, startY + thH);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.4);
    doc.setTextColor(...COLOR_GOLD_LIGHT);

    doc.text('MARTELINHO', colX.martelinho + colW.martelinho / 2, startY + 4.9, {
      align: 'center',
    });
    doc.text('PINTURA', colX.pintura + colW.pintura / 2, startY + 4.9, {
      align: 'center',
    });
    doc.text('PEÇAS / SERVIÇOS', colX.service + 3, startY + 4.9);
    doc.text('VALOR (R$)', colX.valor + colW.valor - 3, startY + 4.9, {
      align: 'right',
    });

    return startY + thH;
  };

  const drawContinuationPage = () => {
    doc.addPage();
    y = MARGIN;

    // Consistent compact institutional continuation header
    const contH = 12;
    doc.setFillColor(...COLOR_CHARCOAL);
    doc.setDrawColor(...COLOR_GOLD);
    doc.setLineWidth(0.5);
    doc.roundedRect(MARGIN, y, CONTENT_W, contH, 1.5, 1.5, 'FD');

    if (logoPng) {
      const miniLogoH = 8.5;
      const miniLogoW = Math.min(20, miniLogoH * (aspectRatio || 1.77));
      doc.addImage(logoPng, 'PNG', MARGIN + 3, y + 1.75, miniLogoW, miniLogoH);
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.2);
    doc.setTextColor(...COLOR_GOLD_LIGHT);
    doc.text(
      `ARTE & BRILHO  —  ORÇAMENTO O.S. Nº ${quote.osNumber || '0001'} (Continuação)`,
      MARGIN + 26,
      y + 5.3
    );

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.8);
    doc.setTextColor(...COLOR_TEXT_LIGHT);
    doc.text(
      `Cliente: ${(quote.clientName.trim() || '-').slice(0, 38)}   |   Vendedor: ${salespersonUpper}`,
      MARGIN + 26,
      y + 9.2
    );

    doc.text(`Data: ${formattedDate}`, PAGE_W - MARGIN - 3, y + 7.2, { align: 'right' });

    y += contH + 3;
  };

  y = drawTableHeader(y);

  const visibleServices = quote.services;

  visibleServices.forEach((row, index) => {
    const active = isRowActive(row);
    const serviceTitle = `${String(index + 1).padStart(2, '0')}. ${
      row.name.trim() || 'Serviço personalizado'
    }`;
    const pecasText = row.pecas.trim();
    const martNote = row.martelinhoNote.trim();
    const pintNote = row.pinturaNote.trim();

    doc.setFont('helvetica', active ? 'bold' : 'normal');
    doc.setFontSize(7.8);
    const serviceLines = doc.splitTextToSize(serviceTitle, colW.service - 6) as string[];

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.0);
    const pecasLines = pecasText
      ? (doc.splitTextToSize(`Peça: ${pecasText}`, colW.service - 6) as string[])
      : [];

    const totalTextLines = serviceLines.length + pecasLines.length;
    const noteExtra = martNote || pintNote ? 2.4 : 0;
    const rowH = Math.max(5.6, totalTextLines * 3.4 + 2.3 + noteExtra);

    // Prevent cutting any row across pages
    if (y + rowH > MAX_Y) {
      drawContinuationPage();
      y = drawTableHeader(y);
    }

    // Subtle ivory tint on active rows, pure white otherwise
    if (active) {
      doc.setFillColor(...COLOR_IVORY_ROW);
    } else {
      doc.setFillColor(255, 255, 255);
    }
    doc.setDrawColor(...COLOR_BORDER);
    doc.setLineWidth(0.22);
    doc.rect(MARGIN, y, CONTENT_W, rowH, 'FD');

    // Vertical column dividers
    doc.line(colX.pintura, y, colX.pintura, y + rowH);
    doc.line(colX.service, y, colX.service, y + rowH);
    doc.line(colX.valor, y, colX.valor, y + rowH);

    // Column 1: Martelinho (crisp X + optional note)
    const martMarked = row.martelinho || martNote.length > 0;
    if (martMarked) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.2);
      doc.setTextColor(...COLOR_INK);
      const xPosY = martNote ? y + 3.4 : y + rowH / 2 + 1.1;
      doc.text('X', colX.martelinho + colW.martelinho / 2, xPosY, { align: 'center' });
      if (martNote) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(6.1);
        doc.setTextColor(...COLOR_TEXT_MUTED);
        doc.text(martNote.slice(0, 14), colX.martelinho + colW.martelinho / 2, y + rowH - 1.2, {
          align: 'center',
        });
      }
    }

    // Column 2: Pintura (crisp X + optional note)
    const pintMarked = row.pintura || pintNote.length > 0;
    if (pintMarked) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.2);
      doc.setTextColor(...COLOR_INK);
      const xPosY = pintNote ? y + 3.4 : y + rowH / 2 + 1.1;
      doc.text('X', colX.pintura + colW.pintura / 2, xPosY, { align: 'center' });
      if (pintNote) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(6.1);
        doc.setTextColor(...COLOR_TEXT_MUTED);
        doc.text(pintNote.slice(0, 14), colX.pintura + colW.pintura / 2, y + rowH - 1.2, {
          align: 'center',
        });
      }
    }

    // Column 3: Peças / Serviços
    let textCursorY = y + 3.8;
    doc.setFont('helvetica', active ? 'bold' : 'normal');
    doc.setFontSize(7.8);
    doc.setTextColor(active ? COLOR_INK[0] : 65, active ? COLOR_INK[1] : 65, active ? COLOR_INK[2] : 72);
    serviceLines.forEach((line) => {
      doc.text(line, colX.service + 3, textCursorY);
      textCursorY += 3.4;
    });

    if (pecasLines.length > 0) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.0);
      doc.setTextColor(...COLOR_TEXT_MUTED);
      pecasLines.forEach((line) => {
        doc.text(line, colX.service + 3, textCursorY);
        textCursorY += 3.3;
      });
    }

    // Column 4: Valor (R$)
    if (row.valor > 0) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.0);
      doc.setTextColor(...COLOR_INK);
      doc.text(formatBRL(row.valor), colX.valor + colW.valor - 3, y + 3.9, {
        align: 'right',
      });
    } else {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.6);
      doc.setTextColor(175, 175, 182);
      doc.text('-', colX.valor + colW.valor - 3, y + 3.9, {
        align: 'right',
      });
    }

    y += rowH;
  });

  y += 3.5;

  // =========================================================================
  // 5. OBSERVATIONS & TOTALS SPLIT BLOCK (Exact match to reference!)
  // =========================================================================
  const totalValue = visibleServices.reduce((acc, s) => acc + (Number(s.valor) || 0), 0);
  const obsColW = 114;
  const totalColW = 72;
  const totalColX = MARGIN + obsColW + 4;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.6);
  const obsLines = quote.observations.trim()
    ? (doc.splitTextToSize(quote.observations.trim(), obsColW - 6) as string[])
    : [];

  const summaryBlockH = Math.max(20, 8 + obsLines.length * 3.7);
  const disclaimerLines = doc.splitTextToSize(
    `Validade deste orçamento: ${validityDays} dias (até ${validUntil}). Valores sujeitos a reavaliação após o vencimento ou caso sejam identificados danos ocultos na desmontagem.`,
    CONTENT_W
  ) as string[];
  const disclaimerH = disclaimerLines.length * 3.5 + 2;
  const signaturesH = 34;

  // Keep summary + disclaimer + signatures clean without mid-block cuts
  if (y + summaryBlockH + disclaimerH + 6 > MAX_Y) {
    drawContinuationPage();
  }

  // Left box: OBSERVAÇÕES E CONDIÇÕES
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(...COLOR_BORDER);
  doc.setLineWidth(0.28);
  doc.roundedRect(MARGIN, y, obsColW, summaryBlockH, 1, 1, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.8);
  doc.setTextColor(...COLOR_TEXT_MUTED);
  doc.text('OBSERVAÇÕES E CONDIÇÕES', MARGIN + 3, y + 4.4);

  if (obsLines.length > 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.6);
    doc.setTextColor(...COLOR_INK);
    obsLines.forEach((line, idx) => {
      doc.text(line, MARGIN + 3, y + 8.6 + idx * 3.7);
    });
  } else {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(150, 150, 158);
    doc.text('Sem observações adicionais registradas.', MARGIN + 3, y + 9.2);
  }

  // Right box: Subtotal (Gold Cream) + TOTAL GERAL (Charcoal + Metallic Gold)
  const subH = 9.5;
  const totH = Math.max(10.5, summaryBlockH - subH);

  // Subtotal row
  doc.setFillColor(...COLOR_GOLD_CREAM);
  doc.setDrawColor(...COLOR_GOLD);
  doc.setLineWidth(0.3);
  doc.rect(totalColX, y, totalColW, subH, 'FD');

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(...COLOR_TEXT_MUTED);
  doc.text('Subtotal:', totalColX + 3.5, y + 6.0);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.8);
  doc.setTextColor(...COLOR_INK);
  doc.text(formatBRL(totalValue), totalColX + totalColW - 3.5, y + 6.0, { align: 'right' });

  // TOTAL GERAL dark charcoal + metallic gold row
  const totY = y + subH;
  doc.setFillColor(...COLOR_CHARCOAL);
  doc.setDrawColor(...COLOR_GOLD);
  doc.setLineWidth(0.45);
  doc.rect(totalColX, totY, totalColW, totH, 'FD');

  const totTextY = totY + totH / 2 + 1.3;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.8);
  doc.setTextColor(...COLOR_GOLD_LIGHT);
  doc.text('TOTAL GERAL:', totalColX + 3.5, totTextY);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.6);
  doc.setTextColor(...COLOR_GOLD_LIGHT);
  doc.text(formatBRL(totalValue), totalColX + totalColW - 3.5, totTextY, { align: 'right' });

  y += summaryBlockH + 3.5;

  // =========================================================================
  // 6. VALIDITY & TECHNICAL DISCLAIMER NOTE
  // =========================================================================
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.9);
  doc.setTextColor(...COLOR_TEXT_MUTED);
  disclaimerLines.forEach((line, idx) => {
    doc.text(line, MARGIN, y + 2.5 + idx * 3.4);
  });

  y += disclaimerH + 4;

  // =========================================================================
  // 7. SIGNATURES SECTION (Company Institutional + Client)
  // =========================================================================
  if (y + signaturesH > MAX_Y) {
    drawContinuationPage();
  }

  // Push signatures comfortably toward lower half of page if there's generous room
  const targetSigY = Math.max(y + 6, MAX_Y - signaturesH - 6);
  const sigY = targetSigY <= MAX_Y - signaturesH ? targetSigY : y + 4;

  const sigLineW = 74;
  const leftSigCenter = MARGIN + CONTENT_W * 0.25;
  const rightSigCenter = MARGIN + CONTENT_W * 0.75;

  // Left: Manual technician signature if drawn, otherwise exclusive registered salesperson signature
  if (quote.techSignatureImage) {
    try {
      doc.addImage(
        quote.techSignatureImage,
        'PNG',
        leftSigCenter - 26,
        sigY + 1,
        52,
        14
      );
    } catch {
      // Ignore malformed signature image
    }
  } else if (salespersonSigPng && salespersonSigPng.dataUrl) {
    try {
      const maxW = 54;
      const maxH = 14.5;
      const ratio = salespersonSigPng.aspectRatio || 2.8;
      let drawW = maxH * ratio;
      let drawH = maxH;
      if (drawW > maxW) {
        drawW = maxW;
        drawH = maxW / ratio;
      }
      const sigX = leftSigCenter - drawW / 2;
      const sigDrawY = sigY + 17.5 - drawH - 1.2;
      doc.addImage(salespersonSigPng.dataUrl, 'PNG', sigX, sigDrawY, drawW, drawH);
    } catch {
      // Ignore malformed signature image
    }
  } else if (quote.techSignatureName.trim()) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(9.5);
    doc.setTextColor(...COLOR_INK);
    doc.text(quote.techSignatureName.trim(), leftSigCenter, sigY + 13.5, {
      align: 'center',
    });
  }

  // Right: Client drawn signature or typed name
  if (quote.clientSignatureImage) {
    try {
      doc.addImage(
        quote.clientSignatureImage,
        'PNG',
        rightSigCenter - 26,
        sigY + 1,
        52,
        14
      );
    } catch {
      // Ignore malformed signature image
    }
  } else if (quote.clientSignatureName.trim()) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(9.5);
    doc.setTextColor(...COLOR_INK);
    doc.text(quote.clientSignatureName.trim(), rightSigCenter, sigY + 13.5, {
      align: 'center',
    });
  }

  // Crisp signature horizontal lines
  const lineY = sigY + 17.5;
  doc.setDrawColor(...COLOR_TEXT_MUTED);
  doc.setLineWidth(0.32);
  doc.line(leftSigCenter - sigLineW / 2, lineY, leftSigCenter + sigLineW / 2, lineY);
  doc.line(rightSigCenter - sigLineW / 2, lineY, rightSigCenter + sigLineW / 2, lineY);

  // Left Caption: Institutional Signature + Uppercase Salesperson
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.0);
  doc.setTextColor(...COLOR_INK);
  doc.text(COMPANY_INFO.signatureCompanyName, leftSigCenter, lineY + 4.3, {
    align: 'center',
  });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.8);
  doc.setTextColor(...COLOR_TEXT_MUTED);
  doc.text(salespersonUpper, leftSigCenter, lineY + 8.0, {
    align: 'center',
  });

  // Right Caption: Client Signature
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.0);
  doc.setTextColor(...COLOR_INK);
  doc.text('Assinatura do Cliente', rightSigCenter, lineY + 4.3, {
    align: 'center',
  });

  const clientCaption = (
    quote.clientSignatureName.trim() ||
    quote.clientName.trim() ||
    'CLIENTE'
  ).toUpperCase();
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.8);
  doc.setTextColor(...COLOR_TEXT_MUTED);
  doc.text(clientCaption.slice(0, 44), rightSigCenter, lineY + 8.0, {
    align: 'center',
  });

  // =========================================================================
  // 8. CONSISTENT INSTITUTIONAL FOOTER ACROSS ALL PAGES
  // =========================================================================
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setDrawColor(...COLOR_BORDER);
    doc.setLineWidth(0.25);
    doc.line(MARGIN, FOOTER_Y - 3, PAGE_W - MARGIN, FOOTER_Y - 3);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.5);
    doc.setTextColor(...COLOR_TEXT_MUTED);
    doc.text(
      `${COMPANY_INFO.legalName} · CNPJ: ${COMPANY_INFO.cnpj} · ${COMPANY_INFO.whatsappDisplay}`,
      MARGIN,
      FOOTER_Y + 0.5
    );
    doc.text(
      `O.S. Nº ${quote.osNumber || '0001'} · Página ${p} de ${totalPages}`,
      PAGE_W - MARGIN,
      FOOTER_Y + 0.5,
      { align: 'right' }
    );
  }

  const blob = doc.output('blob');
  const dataUri = doc.output('datauristring');
  const fileName = buildPdfFileName(quote.clientName, quote.vehicle, quote.date);

  return { blob, fileName, dataUri };
}
