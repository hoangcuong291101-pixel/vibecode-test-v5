// Reusable image picker with upload: choose, drag and drop, paste, preview grid, remove, progress, errors.
// Each image uploads at once (api/files.ts) and `value` holds the uploaded files; the parent sends their ids with its own form.
// Removing an image that is not attached yet calls DELETE /api/files/:id.
import { useEffect, useId, useRef, useState } from 'react';
import type { ClipboardEvent, DragEvent } from 'react';
import { ImagePlus, X } from 'lucide-react';
import { commentImageCountSchema, MAX_COMMENT_IMAGES, NO_FILE } from "backend/contract";
import { deleteFile, uploadImage } from "../../../core/api/files";
import type { UploadPurpose } from "../../../core/api/files";
import type { UploadedFile } from "../../../core/api/types";
import { validateImage } from '../image-validation';
import { cn } from "../../../core/lib/utils";
import ErrorText from "../../../core/components/ErrorText";
import { Button } from "../../../core/components/ui/button";

type ImageUploadProps = {
  purpose: UploadPurpose;
  testPrefix?: string;
  // Needed for purpose "comment".
  workspaceId?: number;
  value: UploadedFile[];
  onChange: (value: UploadedFile[]) => void;
  accept?: string;
  fieldError?: string;
  onFieldChange?: () => void;
  // "compact": just a button and the previews (for a comment box); "zone": a dashed drop box.
  variant?: 'compact' | 'zone';
  // Called while any image is uploading, so the parent can hold the Send button.
  onBusyChange?: (busy: boolean) => void;
  disabled?: boolean;
  // Also accept images pasted anywhere on the page (use when only one ImageUpload is on screen). Default: only while focus is inside.
  pasteAnywhere?: boolean;
};

type Pending = { key: number; name: string; preview: string; percent: number };

export default function ImageUpload({
  purpose,
  testPrefix,
  workspaceId,
  value,
  onChange,
  accept = 'image/jpeg,image/png,image/webp,image/gif',
  fieldError,
  onFieldChange,
  variant = 'compact',
  onBusyChange,
  disabled,
  pasteAnywhere,
}: ImageUploadProps) {
  const input = useRef<HTMLInputElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const busy = useRef(false);
  const counter = useRef(0);
  const latest = useRef(value);
  latest.current = value;
  const [pending, setPending] = useState<Pending[]>([]);
  const [error, setError] = useState('');
  const [dragging, setDragging] = useState(false);
  const errorId = useId();
  const imageError = error || fieldError;
  const max = purpose === 'comment' ? MAX_COMMENT_IMAGES : 1;

  function showError(message: string) {
    setError(message);
    trigger.current?.focus();
  }

  async function addFiles(list: File[]) {
    if (disabled || busy.current || list.length === 0) return;
    onFieldChange?.();
    setError('');
    const count = latest.current.length + list.length;
    const countCheck = commentImageCountSchema.safeParse(count);
    if (purpose === 'comment' && !countCheck.success) {
      showError(countCheck.error.issues[0].message);
      return;
    }
    if (purpose === 'avatar' && count > max) {
      showError(NO_FILE);
      return;
    }

    busy.current = true;
    onBusyChange?.(true);
    try {
      // Validate the entire selection before creating any unattached upload.
      for (const file of list) {
        const failure = await validateImage(file, purpose);
        if (failure) {
          showError(failure);
          return;
        }
      }
      for (const file of list) {
        const key = ++counter.current;
        const preview = URL.createObjectURL(file);
        setPending([{ key, name: file.name, preview, percent: 0 }]);
        try {
          const uploaded = await uploadImage(file, {
            purpose,
            workspaceId,
            onProgress: (percent) => setPending((items) => items.map((item) => (item.key === key ? { ...item, percent } : item))),
          });
          latest.current = [...latest.current, uploaded];
          onChange(latest.current);
        } finally {
          URL.revokeObjectURL(preview);
          setPending([]);
        }
      }
    } catch (caught) {
      showError(caught instanceof Error ? caught.message : 'Không tải được ảnh.');
    } finally {
      busy.current = false;
      onBusyChange?.(false);
    }
  }

  async function remove(file: UploadedFile) {
    latest.current = latest.current.filter((item) => item.id !== file.id);
    onChange(latest.current);
    setError('');
    onFieldChange?.();
    try {
      await deleteFile(file.id);
    } catch {
      // The server also cleans up unattached images after 24 hours.
    }
  }

  function onDrop(event: DragEvent) {
    event.preventDefault();
    setDragging(false);
    void addFiles([...event.dataTransfer.files]);
  }

  const addRef = useRef(addFiles);
  addRef.current = addFiles;
  useEffect(() => {
    if (!pasteAnywhere) return;
    const handler = (event: globalThis.ClipboardEvent) => {
      const files = [...(event.clipboardData?.files ?? [])];
      if (files.length === 0) return;
      event.preventDefault();
      void addRef.current(files);
    };
    document.addEventListener('paste', handler);
    return () => document.removeEventListener('paste', handler);
  }, [pasteAnywhere]);

  function onPaste(event: ClipboardEvent) {
    if (pasteAnywhere) return;
    const files = [...event.clipboardData.files];
    if (files.length > 0) {
      event.preventDefault();
      void addFiles(files);
    }
  }

  const grid = (value.length > 0 || pending.length > 0) && (
    <ul className="mt-2 grid grid-cols-4 gap-2 sm:grid-cols-6" aria-label="Ảnh đã chọn">
      {value.map((file) => (
        <li data-test={testPrefix && `${testPrefix}-preview`} data-id={file.id} key={file.id} className="relative aspect-square overflow-hidden rounded-lg border border-border bg-muted">
          <img src={file.url} alt={file.originalName} className="size-full object-cover" />
          <button
            type="button"
            data-test={testPrefix && `${testPrefix}-remove`}
            aria-label={`Gỡ ảnh ${file.originalName}`}
            disabled={disabled}
            onClick={() => void remove(file)}
            className="absolute top-1 right-1 inline-flex size-6 items-center justify-center rounded-full bg-background/90 text-foreground outline-none hover:bg-background focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <X className="size-3.5" aria-hidden="true" />
          </button>
        </li>
      ))}
      {pending.map((item) => (
        <li key={item.key} className="relative aspect-square overflow-hidden rounded-lg border border-border bg-muted" aria-label={`Đang tải ${item.name}`}>
          <img src={item.preview} alt="" className="size-full object-cover opacity-50" />
          <span className="absolute inset-0 flex items-center justify-center text-xs font-semibold tabular-nums">{item.percent}%</span>
          <progress
            data-test={testPrefix && `${testPrefix}-progress`}
            data-id={item.key}
            value={item.percent}
            max={100}
            aria-label={`Tiến trình tải ${item.name}`}
            className="absolute inset-x-0 bottom-0 h-1 w-full appearance-none [&::-moz-progress-bar]:bg-primary [&::-webkit-progress-bar]:bg-border [&::-webkit-progress-value]:bg-primary"
          />
        </li>
      ))}
    </ul>
  );

  return (
    <div onPaste={onPaste} onDragOver={(event) => { event.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={onDrop}>
      <input
        ref={input}
        data-test={testPrefix && `${testPrefix}-input`}
        type="file"
        accept={accept}
        multiple={max > 1}
        hidden
        aria-label="Chọn ảnh"
        onChange={(event) => {
          void addFiles([...(event.target.files ?? [])]);
          event.target.value = '';
        }}
      />
      {variant === 'compact' ? (
        <Button ref={trigger} data-test={testPrefix && `${testPrefix}-add`} type="button" variant="outline" size="sm" disabled={disabled} aria-invalid={imageError ? true : undefined} aria-describedby={imageError ? errorId : undefined} onClick={() => input.current?.click()}>
          <ImagePlus />
          Đính kèm ảnh
        </Button>
      ) : (
        <button
          type="button"
          data-test={testPrefix && `${testPrefix}-add`}
          ref={trigger}
          disabled={disabled}
          aria-describedby={imageError ? errorId : undefined}
          onClick={() => input.current?.click()}
          className={cn(
            'flex w-full flex-col items-center gap-1 rounded-lg border border-dashed border-border px-4 py-6 text-sm text-muted-foreground outline-none transition-colors hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-50',
            dragging && 'bg-accent',
          )}
        >
          <ImagePlus className="size-5" aria-hidden="true" />
          Kéo ảnh vào đây, dán ảnh hoặc bấm để chọn
          <span className="text-xs">JPG, PNG, WEBP, GIF; tối đa {max} ảnh</span>
        </button>
      )}
      {grid}
      {imageError && <ErrorText id={errorId} testId={testPrefix && `${testPrefix}-error`} variant="field">{imageError}</ErrorText>}
    </div>
  );
}
