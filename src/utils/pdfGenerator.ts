import { jsPDF } from 'jspdf';
import { renderBrandLogoPngDataUrl } from '../components/BrandLogo';
import { COMPANY_INFO, QuoteData, ServiceRow } from '../types/quote';
import {
  addDaysToIsoDateBR,
  buildPdfFileName,
  formatBRL,
  formatBRLNumberOnly,
  formatIsoDateToBR,
} from './formatters';

export interface GeneratedPdfResult {
  blob: Blob;
  fileName: string;
  dataUri: string;
}

const PAGE_W = 210;
const PAGE_H = 297;
const MARGIN = 10;
const CONTENT_W = PAGE_W - MARGIN * 2; // 190mm
const MAX_Y = PAGE_H - 12; // 285mm safe bottom

function drawCheckMark(doc: jsPDF, cx: number, cy: number, checked: boolean) {
  const boxSize = 3.2;
  const x = cx - boxSize / 2;
  const y = cy - boxSize / 2;

  doc.setDrawColor(40, 40, 40);
  doc.setLineWidth(0.25);
  if (checked) {
    doc.setFillColor(24, 24, 27);
    doc.rect(x, y, boxSize, boxSize, 'FD');
    doc.setDrawColor(255, 255, 255);
    doc.setLineWidth(0.45);
    doc.line(x + 0.7, y + 1.7, x + 1.35, y + 2.4);
    doc.line(x + 1.35, y + 2.4, x + 2.55, y + 0.85);
  } else {
    doc.setFillColor(255, 255, 255);
    doc.rect(x, y, boxSize, boxSize, 'FD');
  }
  doc.setDrawColor(25, 25, 25);
  doc.setLineWidth(0.25);
}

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

export async function generateQuotePdf(quote: QuoteData): Promise<GeneratedPdfResult> {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const { dataUrl: logoPng, aspectRatio } = await renderBrandLogoPngDataUrl();
  const formattedDate = formatIsoDateToBR(quote.date);
  const validUntil = addDaysToIsoDateBR(quote.date, quote.validityDays || 30);

  // Column widths summing to CONTENT_W (190mm)
  const colW = {
    service: 68,
    martelinho: 24,
    pintura: 24,
    pecas: 46,
    valor: 28,
  };

  const colX = {
    service: MARGIN,
    martelinho: MARGIN + colW.service,
    pintura: MARGIN + colW.service + colW.martelinho,
    pecas: MARGIN + colW.service + colW.martelinho + colW.pintura,
    valor: MARGIN + colW.service + colW.martelinho + colW.pintura + colW.pecas,
  };

  let y = MARGIN;

  // =========================================================================
  // 1. CENTERED OFFICIAL LOGO HEADER (White background for high print legibility)
  // =========================================================================
  const headerH = 31;
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(17, 17, 17);
  doc.setLineWidth(0.4);
  doc.rect(MARGIN, y, CONTENT_W, headerH, 'FD');

  // Centered official Arte & Brilho logo
  if (logoPng) {
    const logoH = 16;
    const logoW = logoH * (aspectRatio || 1.77);
    const logoX = MARGIN + (CONTENT_W - logoW) / 2;
    doc.addImage(logoPng, 'PNG', logoX, y + 1.5, logoW, logoH);
  } else {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.setTextColor(17, 17, 17);
    doc.text(COMPANY_INFO.brandName, PAGE_W / 2, y + 10, { align: 'center' });
  }

  // Subtle metallic gold accent divider below logo
  doc.setDrawColor(184, 142, 35);
  doc.setLineWidth(0.45);
  doc.line(MARGIN + 22, y + 18.6, PAGE_W - MARGIN - 22, y + 18.6);

  // Centered legal company information
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.8);
  doc.setTextColor(17, 17, 17);
  doc.text(COMPANY_INFO.legalName, PAGE_W / 2, y + 22.3, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(60, 60, 65);
  doc.text(`Endereço: ${COMPANY_INFO.address}`, PAGE_W / 2, y + 25.8, { align: 'center' });
  doc.text(
    `CNPJ: ${COMPANY_INFO.cnpj}   |   E-mail: ${COMPANY_INFO.email}`,
    PAGE_W / 2,
    y + 29.2,
    { align: 'center' }
  );

  y += headerH;

  // =========================================================================
  // 2. IDENTIFICATION STRIP (O.S. Number, Date, Validity, Salesperson)
  // =========================================================================
  const idBarH = 7.5;
  doc.setFillColor(244, 244, 245);
  doc.setDrawColor(17, 17, 17);
  doc.setLineWidth(0.35);
  doc.rect(MARGIN, y, CONTENT_W, idBarH, 'FD');

  const idCol1 = 44; // O.S. Nº
  const idCol2 = 88; // Data
  const idCol3 = 136; // Validade
  doc.line(MARGIN + idCol1, y, MARGIN + idCol1, y + idBarH);
  doc.line(MARGIN + idCol2, y, MARGIN + idCol2, y + idBarH);
  doc.line(MARGIN + idCol3, y, MARGIN + idCol3, y + idBarH);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.2);
  doc.setTextColor(80, 80, 85);
  doc.text('O.S. Nº:', MARGIN + 2.5, y + 4.9);
  doc.setFontSize(8.5);
  doc.setTextColor(17, 17, 17);
  doc.text(quote.osNumber || '-', MARGIN + 15.5, y + 4.9);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.2);
  doc.setTextColor(80, 80, 85);
  doc.text('DATA:', MARGIN + idCol1 + 2.5, y + 4.9);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(17, 17, 17);
  doc.text(formattedDate, MARGIN + idCol1 + 13, y + 4.9);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.2);
  doc.setTextColor(80, 80, 85);
  doc.text('VALIDADE:', MARGIN + idCol2 + 2.5, y + 4.9);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(17, 17, 17);
  doc.text(`${quote.validityDays || 30} dias (${validUntil})`, MARGIN + idCol2 + 18, y + 4.9);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.2);
  doc.setTextColor(80, 80, 85);
  doc.text('VENDEDOR:', MARGIN + idCol3 + 2.5, y + 4.9);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.8);
  doc.setTextColor(17, 17, 17);
  doc.text((quote.salesperson || '-').toUpperCase().slice(0, 22), MARGIN + idCol3 + 19, y + 4.9);

  y += idBarH + 2;

  // =========================================================================
  // 3. CLIENT & VEHICLE DATA GRID
  // =========================================================================
  const infoRowH = 7.4;
  doc.setLineWidth(0.3);
  doc.setDrawColor(17, 17, 17);

  // Row 1: Client Name (122mm) | Client Phone (68mm)
  const r1Split = 122;
  doc.rect(MARGIN, y, CONTENT_W, infoRowH);
  doc.line(MARGIN + r1Split, y, MARGIN + r1Split, y + infoRowH);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.8);
  doc.setTextColor(80, 80, 85);
  doc.text('CLIENTE:', MARGIN + 2.5, y + 3.1);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.4);
  doc.setTextColor(17, 17, 17);
  doc.text((quote.clientName || '-').slice(0, 62), MARGIN + 2.5, y + 6.3);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.8);
  doc.setTextColor(80, 80, 85);
  doc.text('TELEFONE:', MARGIN + r1Split + 2.5, y + 3.1);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.4);
  doc.setTextColor(17, 17, 17);
  doc.text((quote.clientPhone || '-').slice(0, 32), MARGIN + r1Split + 2.5, y + 6.3);

  y += infoRowH;

  // Row 2: Vehicle (100mm) | Plate (45mm) | Year (45mm)
  const r2Split1 = 100;
  const r2Split2 = 145;
  doc.rect(MARGIN, y, CONTENT_W, infoRowH);
  doc.line(MARGIN + r2Split1, y, MARGIN + r2Split1, y + infoRowH);
  doc.line(MARGIN + r2Split2, y, MARGIN + r2Split2, y + infoRowH);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.8);
  doc.setTextColor(80, 80, 85);
  doc.text('VEÍCULO:', MARGIN + 2.5, y + 3.1);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.4);
  doc.setTextColor(17, 17, 17);
  doc.text((quote.vehicle || '-').slice(0, 50), MARGIN + 2.5, y + 6.3);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.8);
  doc.setTextColor(80, 80, 85);
  doc.text('PLACA:', MARGIN + r2Split1 + 2.5, y + 3.1);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.4);
  doc.setTextColor(17, 17, 17);
  doc.text((quote.plate || '-').toUpperCase().slice(0, 14), MARGIN + r2Split1 + 2.5, y + 6.3);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.8);
  doc.setTextColor(80, 80, 85);
  doc.text('ANO:', MARGIN + r2Split2 + 2.5, y + 3.1);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.4);
  doc.setTextColor(17, 17, 17);
  doc.text((quote.year || '-').slice(0, 12), MARGIN + r2Split2 + 2.5, y + 6.3);

  y += infoRowH + 2.5;

  // =========================================================================
  // 4. SERVICES TABLE
  // =========================================================================
  const drawTableHeader = (startY: number) => {
    const thH = 6.8;
    doc.setFillColor(232, 232, 236);
    doc.setDrawColor(17, 17, 17);
    doc.setLineWidth(0.35);
    doc.rect(MARGIN, startY, CONTENT_W, thH, 'FD');

    doc.line(colX.martelinho, startY, colX.martelinho, startY + thH);
    doc.line(colX.pintura, startY, colX.pintura, startY + thH);
    doc.line(colX.pecas, startY, colX.pecas, startY + thH);
    doc.line(colX.valor, startY, colX.valor, startY + thH);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.6);
    doc.setTextColor(17, 17, 17);

    doc.text('SERVIÇO / ITEM', colX.service + 2.5, startY + 4.6);
    doc.text('MARTELINHO', colX.martelinho + colW.martelinho / 2, startY + 4.6, {
      align: 'center',
    });
    doc.text('PINTURA', colX.pintura + colW.pintura / 2, startY + 4.6, {
      align: 'center',
    });
    doc.text('PEÇAS', colX.pecas + 2.5, startY + 4.6);
    doc.text('VALOR (R$)', colX.valor + colW.valor - 2.5, startY + 4.6, {
      align: 'right',
    });

    return startY + thH;
  };

  const drawContinuationPage = () => {
    doc.addPage();
    y = MARGIN;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(17, 17, 17);
    doc.text(
      `${COMPANY_INFO.brandName} — O.S. #${quote.osNumber || '-'} (${quote.clientName || 'Cliente'})`,
      MARGIN,
      y + 4
    );
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(80, 80, 85);
    doc.text(`Data: ${formattedDate}`, PAGE_W - MARGIN, y + 4, { align: 'right' });
    y += 7;
  };

  y = drawTableHeader(y);

  const visibleServices = quote.services;

  visibleServices.forEach((row, index) => {
    const active = isRowActive(row);
    const labelText = `${String(index + 1).padStart(2, '0')}. ${row.name || 'Serviço personalizado'}`;

    doc.setFont('helvetica', active ? 'bold' : 'normal');
    doc.setFontSize(7.8);
    const serviceLines = doc.splitTextToSize(labelText, colW.service - 5) as string[];

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.4);
    const pecasLines = row.pecas.trim()
      ? (doc.splitTextToSize(row.pecas.trim(), colW.pecas - 4.5) as string[])
      : [];

    const martNote = row.martelinhoNote.trim();
    const pintNote = row.pinturaNote.trim();

    const maxLines = Math.max(serviceLines.length, pecasLines.length, 1);
    const noteExtra = martNote || pintNote ? 2.2 : 0;
    const rowH = Math.max(5.8, maxLines * 3.5 + 2.4 + noteExtra);

    if (y + rowH > MAX_Y - 14) {
      drawContinuationPage();
      y = drawTableHeader(y);
    }

    if (active) {
      doc.setFillColor(248, 248, 250);
    } else {
      doc.setFillColor(255, 255, 255);
    }
    doc.setDrawColor(60, 60, 65);
    doc.setLineWidth(0.22);
    doc.rect(MARGIN, y, CONTENT_W, rowH, 'FD');

    doc.line(colX.martelinho, y, colX.martelinho, y + rowH);
    doc.line(colX.pintura, y, colX.pintura, y + rowH);
    doc.line(colX.pecas, y, colX.pecas, y + rowH);
    doc.line(colX.valor, y, colX.valor, y + rowH);

    // Column 1: Service name
    doc.setFont('helvetica', active ? 'bold' : 'normal');
    doc.setFontSize(7.8);
    doc.setTextColor(active ? 17 : 55, active ? 17 : 55, active ? 17 : 60);
    serviceLines.forEach((line, lIdx) => {
      doc.text(line, colX.service + 2.5, y + 4.0 + lIdx * 3.5);
    });

    // Column 2: Martelinho
    const martCenterX = colX.martelinho + colW.martelinho / 2;
    const checkY = martNote ? y + 2.6 : y + rowH / 2;
    drawCheckMark(doc, martCenterX, checkY, row.martelinho || martNote.length > 0);
    if (martNote) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.3);
      doc.setTextColor(40, 40, 45);
      doc.text(martNote.slice(0, 15), martCenterX, y + rowH - 1.3, { align: 'center' });
    }

    // Column 3: Pintura
    const pintCenterX = colX.pintura + colW.pintura / 2;
    const pintCheckY = pintNote ? y + 2.6 : y + rowH / 2;
    drawCheckMark(doc, pintCenterX, pintCheckY, row.pintura || pintNote.length > 0);
    if (pintNote) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.3);
      doc.setTextColor(40, 40, 45);
      doc.text(pintNote.slice(0, 15), pintCenterX, y + rowH - 1.3, { align: 'center' });
    }

    // Column 4: Peças
    if (pecasLines.length > 0) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.4);
      doc.setTextColor(17, 17, 17);
      pecasLines.forEach((line, lIdx) => {
        doc.text(line, colX.pecas + 2.2, y + 4.0 + lIdx * 3.5);
      });
    }

    // Column 5: Valor (R$)
    if (row.valor > 0) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(17, 17, 17);
      doc.text(formatBRLNumberOnly(row.valor), colX.valor + colW.valor - 2.5, y + 4.1, {
        align: 'right',
      });
    }

    y += rowH;
  });

  // =========================================================================
  // 5. TOTAL ROW
  // =========================================================================
  const totalValue = visibleServices.reduce((acc, s) => acc + (Number(s.valor) || 0), 0);
  const totalH = 8.5;
  if (y + totalH > MAX_Y) {
    drawContinuationPage();
  }

  doc.setFillColor(235, 235, 240);
  doc.setDrawColor(17, 17, 17);
  doc.setLineWidth(0.4);
  doc.rect(MARGIN, y, CONTENT_W, totalH, 'FD');

  doc.line(colX.valor, y, colX.valor, y + totalH);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.2);
  doc.setTextColor(17, 17, 17);
  doc.text('TOTAL R$', colX.valor - 3.5, y + 5.7, { align: 'right' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.2);
  doc.text(formatBRL(totalValue), colX.valor + colW.valor - 2.5, y + 5.7, { align: 'right' });

  y += totalH + 3;

  // =========================================================================
  // 6. OBSERVATIONS & SIGNATURES (Institutional company signature + salesperson)
  // =========================================================================
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  const obsLines = quote.observations.trim()
    ? (doc.splitTextToSize(quote.observations.trim(), CONTENT_W - 6) as string[])
    : [];
  const obsBoxH = Math.max(15, 7 + obsLines.length * 3.8);
  const sigBoxH = 31;
  const neededFooterSpace = obsBoxH + 3 + sigBoxH + 6;

  if (y + neededFooterSpace > MAX_Y) {
    drawContinuationPage();
  }

  // Observations box
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(17, 17, 17);
  doc.setLineWidth(0.3);
  doc.rect(MARGIN, y, CONTENT_W, obsBoxH, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.2);
  doc.setTextColor(60, 60, 65);
  doc.text('OBSERVAÇÕES:', MARGIN + 2.5, y + 4.1);

  if (obsLines.length > 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    doc.setTextColor(17, 17, 17);
    obsLines.forEach((line, idx) => {
      doc.text(line, MARGIN + 2.5, y + 8.2 + idx * 3.8);
    });
  } else {
    doc.setDrawColor(212, 212, 216);
    doc.setLineWidth(0.2);
    doc.line(MARGIN + 2.5, y + 9.2, MARGIN + CONTENT_W - 2.5, y + 9.2);
    doc.line(MARGIN + 2.5, y + 13.0, MARGIN + CONTENT_W - 2.5, y + 13.0);
  }

  y += obsBoxH + 3;

  // Signatures box (2 equal columns)
  const sigColW = CONTENT_W / 2;
  doc.setDrawColor(17, 17, 17);
  doc.setLineWidth(0.3);
  doc.rect(MARGIN, y, CONTENT_W, sigBoxH);
  doc.line(MARGIN + sigColW, y, MARGIN + sigColW, y + sigBoxH);

  // Left: ASS. TÉCNICO + Institutional Company Signature
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.setTextColor(60, 60, 65);
  doc.text('ASS. TÉCNICO', MARGIN + 3, y + 4.0);

  if (quote.techSignatureImage) {
    try {
      doc.addImage(quote.techSignatureImage, 'PNG', MARGIN + 20, y + 4.4, 52, 13.5);
    } catch {
      // Ignore malformed signature image
    }
  } else if (quote.techSignatureName.trim()) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(9);
    doc.setTextColor(17, 17, 17);
    doc.text(quote.techSignatureName.trim(), MARGIN + sigColW / 2, y + 14.8, {
      align: 'center',
    });
  }

  // Signature line
  doc.setDrawColor(40, 40, 45);
  doc.setLineWidth(0.25);
  doc.line(MARGIN + 8, y + 19.2, MARGIN + sigColW - 8, y + 19.2);

  // Required institutional signature below line:
  // ARTE E BRILHO SERV. AUTO
  // CARLOS HENRIQUE (uppercase, smaller font)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(17, 17, 17);
  doc.text(COMPANY_INFO.signatureCompanyName, MARGIN + sigColW / 2, y + 23.6, {
    align: 'center',
  });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.6);
  doc.setTextColor(70, 70, 75);
  doc.text((quote.salesperson || '-').toUpperCase(), MARGIN + sigColW / 2, y + 27.3, {
    align: 'center',
  });

  // Right: ASS. CLIENTE
  const rightSigX = MARGIN + sigColW;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.setTextColor(60, 60, 65);
  doc.text('ASS. CLIENTE', rightSigX + 3, y + 4.0);

  if (quote.clientSignatureImage) {
    try {
      doc.addImage(quote.clientSignatureImage, 'PNG', rightSigX + 20, y + 4.4, 52, 13.5);
    } catch {
      // Ignore malformed signature image
    }
  } else if (quote.clientSignatureName.trim()) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(9);
    doc.setTextColor(17, 17, 17);
    doc.text(quote.clientSignatureName.trim(), rightSigX + sigColW / 2, y + 14.8, {
      align: 'center',
    });
  }

  doc.setDrawColor(40, 40, 45);
  doc.line(rightSigX + 8, y + 19.2, rightSigX + sigColW - 8, y + 19.2);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(17, 17, 17);
  const clientCaption = (quote.clientSignatureName.trim() || quote.clientName.trim() || 'CLIENTE').toUpperCase();
  doc.text(clientCaption.slice(0, 44), rightSigX + sigColW / 2, y + 23.6, {
    align: 'center',
  });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.4);
  doc.setTextColor(80, 80, 85);
  doc.text('APROVAÇÃO DO ORÇAMENTO', rightSigX + sigColW / 2, y + 27.3, {
    align: 'center',
  });

  // Legal footer on every page
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.5);
    doc.setTextColor(115, 115, 120);
    doc.text(
      `${COMPANY_INFO.legalName} · O.S. #${quote.osNumber || '-'} · Validade: ${quote.validityDays || 30} dias · Pág. ${p}/${totalPages}`,
      PAGE_W / 2,
      PAGE_H - 5,
      { align: 'center' }
    );
  }

  const blob = doc.output('blob');
  const dataUri = doc.output('datauristring');
  const fileName = buildPdfFileName(quote.clientName, quote.vehicle, quote.date);

  return { blob, fileName, dataUri };
}
