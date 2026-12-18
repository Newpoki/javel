import { useUploadImage } from '@javel/portfolio-data';
import { IMAGE_MAX_SIZE, IMAGE_TYPES, imagePath, isImageType } from '@javel/portfolio-utils';
import { useTranslation } from '@javel/shared-i18n';
import { cn } from 'cn';
import { ImageUpIcon } from 'lucide-react';
import { useState } from 'react';

import { FieldShell } from './fields.tsx';
import { useFieldContext } from './form-context.ts';

const ACCEPTED_TYPES = Object.keys(IMAGE_TYPES).join(',');

type Problem = 'invalidType' | 'tooBig' | 'failed';

/** An image, uploaded as soon as it is dropped or chosen; the form holds its id. */
export function ImageField({ label }: { label: string }) {
  const { t } = useTranslation('portfolioAdmin');
  const field = useFieldContext<string>();
  const upload = useUploadImage();
  const [isDraggedOver, setIsDraggedOver] = useState(false);
  const [problem, setProblem] = useState<Problem>();
  const imageId = field.state.value;

  const choose = async (file: File | undefined) => {
    if (file === undefined || upload.isPending) {
      return;
    }
    if (!isImageType(file.type)) {
      setProblem('invalidType');
      return;
    }
    if (file.size > IMAGE_MAX_SIZE) {
      setProblem('tooBig');
      return;
    }
    setProblem(undefined);
    try {
      const { id } = await upload.mutateAsync(file);
      field.handleChange(id);
    } catch {
      setProblem('failed');
    }
  };

  return (
    <FieldShell label={label} hint={t('image.hint')} isEmpty={imageId === ''}>
      {(control) => (
        <>
          <label
            className={cn(
              'flex cursor-pointer flex-col items-center gap-3 rounded-lg border border-dashed border-input p-4 text-center text-sm text-muted-foreground transition-colors focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 hover:bg-muted/50',
              isDraggedOver && 'border-ring bg-muted',
              control['aria-invalid'] && 'border-destructive',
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
            {imageId === '' ? (
              <ImageUpIcon className="size-8" aria-hidden />
            ) : (
              <img
                src={imagePath(imageId)}
                alt={t('image.preview')}
                className="max-h-60 rounded-md object-contain"
              />
            )}
            <span role="status">
              {upload.isPending
                ? t('image.uploading')
                : t(imageId === '' ? 'image.drop' : 'image.replace')}
            </span>
            <input
              {...control}
              type="file"
              accept={ACCEPTED_TYPES}
              aria-label={label}
              className="sr-only"
              onBlur={field.handleBlur}
              onChange={(event) => {
                void choose(event.target.files?.[0]);
                // Choosing the same file again must be noticed too.
                event.target.value = '';
              }}
            />
          </label>
          {problem !== undefined && (
            <p role="alert" className="text-sm text-destructive">
              {t(`image.${problem}`)}
            </p>
          )}
        </>
      )}
    </FieldShell>
  );
}
