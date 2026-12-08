import { useRef, useState } from 'react';
import { ImagePlus, Trash2, UploadCloud } from 'lucide-react';
import toast from 'react-hot-toast';
import { cn, resolveMediaUrl } from '../../lib/utils';

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

export function ImageUploader({
  label,
  valueUrl = '',
  onSelectFile,
  onRemove,
  maxMb = 2,
  aspectClass = 'aspect-video',
  hint,
  className = '',
}) {
  const inputRef = useRef(null);
  const [dragActive, setDragActive] = useState(false);
  const [localPreview, setLocalPreview] = useState('');

  const displayUrl = localPreview || resolveMediaUrl(valueUrl);

  const validateAndEmit = (file) => {
    if (!file) return;
    if (!ALLOWED_TYPES.includes(file.type)) {
      toast.error('Only JPEG, PNG, WebP, or GIF images are allowed');
      return;
    }
    if (file.size > maxMb * 1024 * 1024) {
      toast.error(`Image must be smaller than ${maxMb} MB`);
      return;
    }
    const previewUrl = URL.createObjectURL(file);
    setLocalPreview(previewUrl);
    onSelectFile?.(file);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    validateAndEmit(file);
  };

  const handleClear = () => {
    setLocalPreview('');
    if (inputRef.current) inputRef.current.value = '';
    onRemove?.();
  };

  return (
    <div className={cn('space-y-1.5', className)}>
      {label && (
        <span className="block text-sm font-medium text-slate-700 dark:text-slate-200">
          {label}
        </span>
      )}

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={handleDrop}
        className={cn(
          'relative overflow-hidden rounded-2xl border-2 border-dashed transition-colors',
          aspectClass,
          dragActive
            ? 'border-indigo-500 bg-indigo-50/50 dark:bg-indigo-950/30'
            : 'border-slate-300 bg-slate-50/70 dark:border-slate-700 dark:bg-slate-900/50'
        )}
      >
        {displayUrl ? (
          <div className="relative h-full w-full group">
            <img
              src={displayUrl}
              alt={label || 'Uploaded preview'}
              loading="lazy"
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 flex items-center justify-center gap-2 bg-slate-900/40 opacity-0 transition-opacity group-hover:opacity-100">
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-1.5 text-xs font-medium text-slate-800 shadow hover:bg-slate-100"
              >
                <ImagePlus className="h-3.5 w-3.5" />
                Replace
              </button>
              {onRemove && (
                <button
                  type="button"
                  onClick={handleClear}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-medium text-white shadow hover:bg-rose-700"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Remove
                </button>
              )}
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="flex h-full w-full flex-col items-center justify-center gap-1.5 p-4 text-center text-slate-600 hover:text-indigo-600 dark:text-slate-300"
          >
            <UploadCloud className="h-7 w-7 text-slate-500 dark:text-slate-300" />
            <div className="text-xs sm:text-sm">
              <span className="font-semibold text-indigo-600 dark:text-indigo-400">
                Click to upload
              </span>{' '}
              or drag and drop
            </div>
            <span className="text-xs text-slate-600 dark:text-slate-300">
              PNG, JPG, WebP, GIF up to {maxMb} MB
            </span>
          </button>
        )}

        <input
          ref={inputRef}
          type="file"
          accept={ALLOWED_TYPES.join(',')}
          className="hidden"
          onChange={(e) => validateAndEmit(e.target.files?.[0])}
        />
      </div>

      {hint && <p className="text-xs text-slate-600 dark:text-slate-300">{hint}</p>}
    </div>
  );
}
