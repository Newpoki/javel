import { useTranslation } from '@javel/shared-i18n';
import { IMAGE_TYPES, isImageType } from '@javel/shared-utils/images';
import { cn } from 'cn';
import { ImageUpIcon, Trash2Icon } from 'lucide-react';
import { useState, type ComponentProps, type ReactNode } from 'react';

import { Button } from './button.tsx';

const ACCEPTED_TYPES = Object.keys(IMAGE_TYPES).join(',');

type Problem = 'invalidType' | 'tooBig' | 'failed';

export type ImagePickerProps = Pick<
  ComponentProps<'input'>,
  'id' | 'aria-invalid' | 'aria-describedby' | 'onBlur'
> & {
  label: string;
  /** Address of the chosen image; undefined while there is none. */
  previewUrl: string | undefined;
  /** Shows the chosen image above, in place of its plain preview. */
  preview?: ReactNode;
  /** Takes the image dropped or chosen; a rejection shows `failedText`. */
  onChoose: (file: File) => Promise<void>;
  /** Adds a button removing the image. */
  onRemove?: () => void;
  /** Refuses heavier files, in bytes. */
  maxSize?: number;
  /** Shown while `onChoose` works. */
  busyText: string;
  failedText: string;
};

/** Where to drop an image, or click to choose one, with its preview. */
export function ImagePicker({
  label,
  previewUrl,
  preview,
  onChoose,
  onRemove,
  maxSize = Number.POSITIVE_INFINITY,
  busyText,
  failedText,
  ...control
}: ImagePickerProps) {
  const { t } = useTranslation('common');
  const [isDraggedOver, setIsDraggedOver] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [problem, setProblem] = useState<Problem>();

  const choose = async (file: File | undefined) => {
    if (file === undefined || isBusy) {
      return;
    }
    if (!isImageType(file.type)) {
      setProblem('invalidType');
      return;
    }
    if (file.size > maxSize) {
      setProblem('tooBig');
      return;
    }
    setProblem(undefined);
    setIsBusy(true);
    try {
      await onChoose(file);
    } catch {
      setProblem('failed');
    }
    setIsBusy(false);
  };

  return (
    <>
      {previewUrl !== undefined && preview}
      <label
        className={cn(
          'flex cursor-pointer flex-col items-center gap-3 rounded-lg border border-dashed border-input p-4 text-center text-sm text-muted-foreground transition-colors focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 hover:bg-muted/50',
          isDraggedOver && 'border-ring bg-muted',
          control['aria-invalid'] === true && 'border-destructive',
        )}
        onDragOver={(event) => {
          // Without it, the browser would open the dropped image.
          event.preventDefault();
          setIsDraggedOver(true);
        }}
        onDragLeave={() => {
          setIsDraggedOver(false);
        }}
        onDrop={(event) => {
          event.preventDefault();
          setIsDraggedOver(false);
          void choose(event.dataTransfer.files[0]);
        }}
      >
        {previewUrl === undefined && <ImageUpIcon className="size-8" aria-hidden />}
        {previewUrl !== undefined && preview === undefined && (
          <img
            src={previewUrl}
            alt={t('imagePicker.preview')}
            className="max-h-60 rounded-md object-contain"
          />
        )}
        <span role="status">
          {isBusy
            ? busyText
            : t(previewUrl === undefined ? 'imagePicker.drop' : 'imagePicker.replace')}
        </span>
        <input
          {...control}
          type="file"
          accept={ACCEPTED_TYPES}
          aria-label={label}
          className="sr-only"
          onChange={(event) => {
            void choose(event.target.files?.[0]);
            // Choosing the same file again must be noticed too.
            event.target.value = '';
          }}
        />
      </label>
      {onRemove !== undefined && previewUrl !== undefined && (
        <Button
          type="button"
          variant="ghost"
          className="self-start text-destructive hover:bg-destructive/10 hover:text-destructive dark:hover:bg-destructive/20"
          disabled={isBusy}
          onClick={() => {
            setProblem(undefined);
            onRemove();
          }}
        >
          <Trash2Icon aria-hidden />
          {t('imagePicker.remove')}
        </Button>
      )}
      {problem !== undefined && (
        <p role="alert" className="text-sm text-destructive">
          {problem === 'failed'
            ? failedText
            : t(`imagePicker.${problem}`, { max: Math.round(maxSize / 1024 / 1024) })}
        </p>
      )}
    </>
  );
}
