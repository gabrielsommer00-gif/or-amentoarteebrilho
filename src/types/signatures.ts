export type SalespersonId = 'bruno-reis' | 'samuel-santos' | 'khayo-franciscati';

export interface SalespersonSignatureRecord {
  /** Individual unique registry identifier */
  id: string;
  salespersonId: SalespersonId;
  salespersonName: string;
  /** Original unmodified reference image uploaded by the company */
  originalImagePath: string;
  /** Treated transparent PNG path or custom admin-uploaded transparent data URL */
  digitalImageSrc: string;
  /** Default treated transparent PNG path for safe restoration */
  defaultDigitalImagePath: string;
  /** Natural width/height ratio preserved across UI and PDF */
  aspectRatio: number;
  /** Fingerprint used to prevent one salesperson's signature from being reused on another */
  fingerprint: string;
  registeredAt: string;
  updatedAt: string;
  active: boolean;
  linkedDocuments: string[];
}

export const OFFICIAL_SIGNATURE_RECORDS: SalespersonSignatureRecord[] = [
  {
    id: 'SIG-AB-BRUNO-01',
    salespersonId: 'bruno-reis',
    salespersonName: 'BRUNO REIS',
    originalImagePath:
      '/assets/aistudio/17cf76cfcc18ef83e8c1a1ce5fd1a2a882a5dff1bc0ac374ca74ada7d1758e81_c5d52063.png',
    digitalImageSrc: '/assets/signatures/bruno_reis_assinatura_digital.png',
    defaultDigitalImagePath: '/assets/signatures/bruno_reis_assinatura_digital.png',
    aspectRatio: 1000 / 371,
    fingerprint: 'official-bruno-reis-17cf76cf',
    registeredAt: '2026-12-09',
    updatedAt: '2026-12-09',
    active: true,
    linkedDocuments: [
      'Ficha Digital de Orçamento (ASS. TÉCNICO)',
      'Orçamento Comercial A4 (PDF)',
      'Documento PDF Compartilhado via WhatsApp',
    ],
  },
  {
    id: 'SIG-AB-SAMUEL-02',
    salespersonId: 'samuel-santos',
    salespersonName: 'SAMUEL SANTOS',
    originalImagePath:
      '/assets/aistudio/1400abe3bb3ba6d884277f3fd31ff869e08fad77254c6c931391a255a3c14ba4_b80671fa.png',
    digitalImageSrc: '/assets/signatures/samuel_santos_assinatura_digital.png',
    defaultDigitalImagePath: '/assets/signatures/samuel_santos_assinatura_digital.png',
    aspectRatio: 1000 / 350,
    fingerprint: 'official-samuel-santos-1400abe3',
    registeredAt: '2026-12-09',
    updatedAt: '2026-12-09',
    active: true,
    linkedDocuments: [
      'Ficha Digital de Orçamento (ASS. TÉCNICO)',
      'Orçamento Comercial A4 (PDF)',
      'Documento PDF Compartilhado via WhatsApp',
    ],
  },
  {
    id: 'SIG-AB-KHAYO-03',
    salespersonId: 'khayo-franciscati',
    salespersonName: 'KHAYO FRANCISCATI',
    originalImagePath:
      '/assets/aistudio/a8467f42586cf154f80a084d7e279d6929bde868d71151da7b2a34e022d95bf7_ccb725eb.png',
    digitalImageSrc: '/assets/signatures/khayo_franciscati_assinatura_digital.png',
    defaultDigitalImagePath: '/assets/signatures/khayo_franciscati_assinatura_digital.png',
    aspectRatio: 1000 / 243,
    fingerprint: 'official-khayo-franciscati-a8467f42',
    registeredAt: '2026-12-09',
    updatedAt: '2026-12-09',
    active: true,
    linkedDocuments: [
      'Ficha Digital de Orçamento (ASS. TÉCNICO)',
      'Orçamento Comercial A4 (PDF)',
      'Documento PDF Compartilhado via WhatsApp',
    ],
  },
];
