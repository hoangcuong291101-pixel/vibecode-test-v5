// Reusable: shows one image large in a window. With several images, arrows move between them.
import { useEffect } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from './ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from './ui/dialog';

export type LightboxImage = { url: string; name: string };

type ImageLightboxProps = {
  images: LightboxImage[];
  // null = closed.
  index: number | null;
  onIndexChange: (index: number | null) => void;
};

export default function ImageLightbox({ images, index, onIndexChange }: ImageLightboxProps) {
  const image = index === null ? null : images[index];
  const many = images.length > 1;

  useEffect(() => {
    if (!image) return;

    // Handle Escape before the enclosing sheet's document-level dismiss listener.
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key !== 'Escape' || event.isComposing) return;
      event.preventDefault();
      event.stopPropagation();
      onIndexChange(null);
    }

    window.addEventListener('keydown', closeOnEscape, { capture: true });
    return () => window.removeEventListener('keydown', closeOnEscape, { capture: true });
  }, [image, onIndexChange]);
  return (
    <Dialog open={image !== null && image !== undefined} onOpenChange={(open) => !open && onIndexChange(null)}>
      <DialogContent data-test="image-lightbox" className="max-w-4xl items-center gap-3 p-4" aria-describedby={undefined}>
        <DialogTitle className="sr-only">Xem ảnh</DialogTitle>
        <DialogDescription className="sr-only">{image?.name ?? ''}</DialogDescription>
        {image && <img data-test="image-lightbox-image" src={image.url} alt={image.name} className="max-h-[75dvh] max-w-full rounded-lg object-contain" />}
        {many && index !== null && (
          <div className="flex items-center gap-3">
            <Button data-test="image-lightbox-previous" variant="outline" size="icon" aria-label="Ảnh trước" onClick={() => onIndexChange((index + images.length - 1) % images.length)}>
              <ChevronLeft />
            </Button>
            <span className="text-sm text-muted-foreground tabular-nums">
              {index + 1} / {images.length}
            </span>
            <Button data-test="image-lightbox-next" variant="outline" size="icon" aria-label="Ảnh sau" onClick={() => onIndexChange((index + 1) % images.length)}>
              <ChevronRight />
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
