import type { Page } from '@playwright/test';

export const testImage = {
  name: 'anh-kiem-thu.png',
  mimeType: 'image/png',
  buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aG1sAAAAASUVORK5CYII=', 'base64'),
};

const pngSignature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

export const testGif = {
  name: 'anh-kiem-thu.gif',
  mimeType: 'image/gif',
  buffer: Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64'),
};

// Files the pickers must refuse before any upload (features/file-upload.md §2 Examples).
export const emptyImage = { name: 'rong.png', mimeType: 'image/png', buffer: Buffer.alloc(0) };
export const svgImage = { name: 'hinh.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>') };
export const pdfAsPng = { name: 'tai-lieu.png', mimeType: 'image/png', buffer: Buffer.from('%PDF-1.4\n%âãÏÓ\n1 0 obj\n<<>>\nendobj\n') };
export const truncatedPng = { name: 'cut.png', mimeType: 'image/png', buffer: Buffer.from(pngSignature.slice(0, 4)) };

// A PNG signature followed by padding, `size` bytes in all (only the size and signature are checked first).
export function paddedPng(size: number, name = 'lon.png') {
  const buffer = Buffer.alloc(size);
  Buffer.from(pngSignature).copy(buffer);
  return { name, mimeType: 'image/png', buffer };
}

// A real 8×8 image encoded by the browser (JPEG, WEBP), for "each supported signature" checks.
export async function canvasImage(page: Page, type: 'image/jpeg' | 'image/webp') {
  const dataUrl = await page.evaluate((mime) => {
    const canvas = document.createElement('canvas');
    canvas.width = 8;
    canvas.height = 8;
    const context = canvas.getContext('2d')!;
    context.fillStyle = '#3b82f6';
    context.fillRect(0, 0, 8, 8);
    return canvas.toDataURL(mime);
  }, type);
  const extension = type === 'image/jpeg' ? 'jpg' : 'webp';
  return { name: `anh-kiem-thu.${extension}`, mimeType: type, buffer: Buffer.from(dataUrl.split(',')[1], 'base64') };
}
