import {
  OFFICIAL_SIGNATURE_RECORDS,
  SalespersonId,
  SalespersonSignatureRecord,
} from '../types/signatures';

const SIGNATURE_STORAGE_KEY = 'arte_brilho_signatures_v1';

/**
 * Loads the three individual salesperson signature records, merging any authorized
 * admin updates saved locally without ever creating duplicate salespeople.
 */
export function loadSignatureRecords(): SalespersonSignatureRecord[] {
  try {
    const raw = localStorage.getItem(SIGNATURE_STORAGE_KEY);
    if (!raw) return OFFICIAL_SIGNATURE_RECORDS.map((r) => ({ ...r }));
    const parsed = JSON.parse(raw) as Partial<SalespersonSignatureRecord>[];
    if (!Array.isArray(parsed)) {
      return OFFICIAL_SIGNATURE_RECORDS.map((r) => ({ ...r }));
    }

    return OFFICIAL_SIGNATURE_RECORDS.map((official) => {
      const saved = parsed.find(
        (item) =>
          item &&
          (item.id === official.id || item.salespersonId === official.salespersonId)
      );
      if (!saved) return { ...official };

      return {
        ...official,
        digitalImageSrc:
          typeof saved.digitalImageSrc === 'string' && saved.digitalImageSrc.trim()
            ? saved.digitalImageSrc
            : official.digitalImageSrc,
        aspectRatio:
          typeof saved.aspectRatio === 'number' &&
          Number.isFinite(saved.aspectRatio) &&
          saved.aspectRatio > 0
            ? saved.aspectRatio
            : official.aspectRatio,
        fingerprint:
          typeof saved.fingerprint === 'string' && saved.fingerprint.trim()
            ? saved.fingerprint
            : official.fingerprint,
        updatedAt:
          typeof saved.updatedAt === 'string' && saved.updatedAt.trim()
            ? saved.updatedAt
            : official.updatedAt,
        active: typeof saved.active === 'boolean' ? saved.active : official.active,
      };
    });
  } catch {
    return OFFICIAL_SIGNATURE_RECORDS.map((r) => ({ ...r }));
  }
}

export function saveSignatureRecords(records: SalespersonSignatureRecord[]): void {
  try {
    localStorage.setItem(SIGNATURE_STORAGE_KEY, JSON.stringify(records));
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Resolves ONLY the signature record exclusively bound to the given salesperson.
 * Never returns another salesperson's signature.
 */
export function getExclusiveSignatureForSalesperson(
  salespersonNameOrId: string,
  records: SalespersonSignatureRecord[] = loadSignatureRecords()
): SalespersonSignatureRecord | null {
  const normalized = salespersonNameOrId.trim().toUpperCase();
  if (!normalized) return null;

  let match = records.find(
    (rec) =>
      rec.salespersonName.trim().toUpperCase() === normalized ||
      rec.salespersonId.trim().toUpperCase() === normalized
  );

  if (!match) {
    if (normalized === 'BRUNO' || normalized.startsWith('BRUNO ')) {
      match = records.find((rec) => rec.salespersonId === 'bruno-reis');
    } else if (normalized === 'SAMUEL' || normalized.startsWith('SAMUEL ')) {
      match = records.find((rec) => rec.salespersonId === 'samuel-santos');
    } else if (normalized === 'KHAYO' || normalized.startsWith('KHAYO ')) {
      match = records.find((rec) => rec.salespersonId === 'khayo-franciscati');
    }
  }

  if (!match) return null;
  if (!match.active) return null;
  return match;
}

/**
 * Checks whether a candidate signature fingerprint or image source is already
 * registered to a different salesperson, preventing cross-assignment.
 */
export function findSignatureConflict(
  targetSalespersonId: SalespersonId,
  candidateFingerprint: string,
  candidateImageSrc: string,
  records: SalespersonSignatureRecord[]
): SalespersonSignatureRecord | null {
  return (
    records.find(
      (rec) =>
        rec.salespersonId !== targetSalespersonId &&
        (rec.fingerprint === candidateFingerprint ||
          rec.digitalImageSrc === candidateImageSrc ||
          rec.originalImagePath === candidateImageSrc)
    ) || null
  );
}

/**
 * Computes a deterministic lightweight fingerprint for an image data URL or string.
 */
export function computeImageFingerprint(input: string): string {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `custom-${(hash >>> 0).toString(16)}-${input.length}`;
}

/**
 * Processes an admin-uploaded signature image file:
 * - Preserves original aspect ratio
 * - Converts white/near-white paper background to transparent alpha
 * - Keeps original stroke colors intact
 */
export async function processUploadedSignatureFile(file: File): Promise<{
  dataUrl: string;
  aspectRatio: number;
  fingerprint: string;
}> {
  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Falha ao ler arquivo de imagem.'));
    reader.readAsDataURL(file);
  });

  const loaded = await new Promise<{
    dataUrl: string;
    aspectRatio: number;
  }>((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const natW = img.naturalWidth || 800;
      const natH = img.naturalHeight || 300;
      const maxW = 1000;
      const scale = natW > maxW ? maxW / natW : 1;
      const w = Math.max(1, Math.round(natW * scale));
      const h = Math.max(1, Math.round(natH * scale));

      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Contexto gráfico indisponível.'));
        return;
      }

      ctx.drawImage(img, 0, 0, w, h);
      const imageData = ctx.getImageData(0, 0, w, h);
      const data = imageData.data;

      // Detect if image already has significant transparency
      let hasTransparentPixels = false;
      for (let i = 3; i < data.length; i += 16) {
        if (data[i] < 245) {
          hasTransparentPixels = true;
          break;
        }
      }

      if (!hasTransparentPixels) {
        for (let i = 0; i < data.length; i += 4) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const lum = 0.299 * r + 0.587 * g + 0.114 * b;
          if (lum >= 238) {
            data[i + 3] = 0;
          } else if (lum > 155) {
            const alpha = Math.round(((238 - lum) / (238 - 155)) * 255);
            data[i + 3] = alpha;
          }
        }
        ctx.putImageData(imageData, 0, 0);
      }

      resolve({
        dataUrl: canvas.toDataURL('image/png'),
        aspectRatio: natW / natH,
      });
    };
    img.onerror = () => reject(new Error('Arquivo de assinatura inválido.'));
    img.src = rawDataUrl;
  });

  return {
    dataUrl: loaded.dataUrl,
    aspectRatio: loaded.aspectRatio,
    fingerprint: computeImageFingerprint(loaded.dataUrl),
  };
}

/**
 * Loads a signature PNG image (local path or data URL) into a PNG data URL
 * suitable for embedding in jsPDF with preserved proportions & transparency.
 */
export async function loadSignaturePngForPdf(
  record: SalespersonSignatureRecord | null
): Promise<{ dataUrl: string; aspectRatio: number } | null> {
  if (!record || !record.active || !record.digitalImageSrc) return null;

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const w = img.naturalWidth || 1000;
      const h = img.naturalHeight || 350;
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(null);
        return;
      }
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      resolve({
        dataUrl: canvas.toDataURL('image/png'),
        aspectRatio: w / h,
      });
    };
    img.onerror = () => resolve(null);
    img.src = record.digitalImageSrc;
  });
}
