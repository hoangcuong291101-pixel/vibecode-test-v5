import { describe, expect, it } from 'vitest';
import { detectFileType, isAllowedCandidateCv, isAllowedEmployeeDoc } from '../file-types';

describe('file-types magic bytes detection', () => {
  it('R1 detects PDF, DOC, DOCX, JPG, PNG', () => {
    const pdf = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34]);
    const doc = new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1]);
    const docx = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00]);
    const jpg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0]);
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a]);

    expect(detectFileType(pdf, 'cv.pdf')?.ext).toBe('pdf');
    expect(detectFileType(doc, 'cv.doc')?.ext).toBe('doc');
    expect(detectFileType(docx, 'cv.docx')?.ext).toBe('docx');
    expect(detectFileType(jpg, 'photo.jpg')?.ext).toBe('jpg');
    expect(detectFileType(png, 'scan.png')?.ext).toBe('png');
  });

  it('rejects spoofed extension (PNG bytes named .pdf) for candidate CV', () => {
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a]);
    const detected = detectFileType(png, 'fake.pdf');
    expect(detected?.ext).toBe('png');
    expect(isAllowedCandidateCv(detected)).toBe(false);
    expect(isAllowedEmployeeDoc(detected)).toBe(true);
  });

  it('rejects unknown bytes', () => {
    const txt = new Uint8Array([0x48, 0x65, 0x6c, 0x6c, 0x6f]);
    const detected = detectFileType(txt, 'cv.pdf');
    expect(detected).toBeNull();
    expect(isAllowedCandidateCv(detected)).toBe(false);
  });
});
