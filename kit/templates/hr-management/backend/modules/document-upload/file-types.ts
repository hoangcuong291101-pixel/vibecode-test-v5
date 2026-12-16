export type AllowedFileKind = 'avatar' | 'document';

export type DetectedFileType = {
  ext: 'pdf' | 'doc' | 'docx' | 'jpg' | 'png' | 'webp';
  contentType: string;
};

const PDF_MAGIC = [0x25, 0x50, 0x44, 0x46, 0x2d]; // %PDF-
const DOC_MAGIC = [0xd0, 0xcf, 0x11, 0xe0]; // OLE2 .doc
const ZIP_MAGIC = [0x50, 0x4b, 0x03, 0x04]; // PK\x03\x04 (.docx)
const JPG_MAGIC = [0xff, 0xd8, 0xff];
const PNG_MAGIC = [0x89, 0x50, 0x4e, 0x47];
const RIFF_MAGIC = [0x52, 0x49, 0x46, 0x46]; // RIFF....WEBP

function startsWith(bytes: Uint8Array, sig: number[]): boolean {
  if (bytes.length < sig.length) return false;
  for (let i = 0; i < sig.length; i++) {
    if (bytes[i] !== sig[i]) return false;
  }
  return true;
}

export function detectFileType(bytes: Uint8Array, originalName: string): DetectedFileType | null {
  const lower = originalName.toLowerCase();

  if (startsWith(bytes, PDF_MAGIC)) {
    return { ext: 'pdf', contentType: 'application/pdf' };
  }
  if (startsWith(bytes, DOC_MAGIC)) {
    return { ext: 'doc', contentType: 'application/msword' };
  }
  if (startsWith(bytes, ZIP_MAGIC) && lower.endsWith('.docx')) {
    return {
      ext: 'docx',
      contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    };
  }
  if (startsWith(bytes, JPG_MAGIC)) {
    return { ext: 'jpg', contentType: 'image/jpeg' };
  }
  if (startsWith(bytes, PNG_MAGIC)) {
    return { ext: 'png', contentType: 'image/png' };
  }
  if (
    startsWith(bytes, RIFF_MAGIC) &&
    bytes.length >= 12 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return { ext: 'webp', contentType: 'image/webp' };
  }
  return null;
}

export function isAllowedCandidateCv(detected: DetectedFileType | null): boolean {
  return detected !== null && (detected.ext === 'pdf' || detected.ext === 'doc' || detected.ext === 'docx');
}

export function isAllowedEmployeeDoc(detected: DetectedFileType | null): boolean {
  return (
    detected !== null &&
    (detected.ext === 'pdf' ||
      detected.ext === 'doc' ||
      detected.ext === 'docx' ||
      detected.ext === 'jpg' ||
      detected.ext === 'png')
  );
}
