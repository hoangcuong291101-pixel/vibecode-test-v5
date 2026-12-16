// Shrinks a picked image file to a square JPEG (center crop) for the avatar upload.
// 256 px at quality 0.85 is far below the 2 MB avatar limit.
export async function resizeToAvatar(file: File, size = 256): Promise<File> {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const side = Math.min(image.naturalWidth, image.naturalHeight);
    if (!side) throw new Error('empty image');
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('no canvas');
    // Transparent PNGs become JPEG: fill with the page surface color instead of black.
    context.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--color-surface').trim() || 'transparent';
    context.fillRect(0, 0, size, size);
    context.drawImage(image, (image.naturalWidth - side) / 2, (image.naturalHeight - side) / 2, side, side, 0, 0, size, size);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85));
    if (!blob) throw new Error('no image');
    return new File([blob], 'avatar.jpg', { type: 'image/jpeg' });
  } finally {
    URL.revokeObjectURL(url);
  }
}
