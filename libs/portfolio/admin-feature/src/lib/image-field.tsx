import { useUploadImage } from '@javel/portfolio-data';
import { imagePath } from '@javel/portfolio-utils';
import { useTranslation } from '@javel/shared-i18n';
import { ImagePicker } from '@javel/shared-ui/components/image-picker';
import { IMAGE_MAX_SIZE } from '@javel/shared-utils/images';

import { FieldShell } from './fields.tsx';
import { useFieldContext } from './form-context.ts';

/** An image, uploaded as soon as it is dropped or chosen; the form holds its id. */
export function ImageField({ label }: { label: string }) {
  const { t } = useTranslation('portfolioAdmin');
  const field = useFieldContext<string>();
  const upload = useUploadImage();
  const imageId = field.state.value;

  return (
    <FieldShell label={label} hint={t('image.hint')} isEmpty={imageId === ''}>
      {(control) => (
        <ImagePicker
          {...control}
          label={label}
          previewUrl={imageId === '' ? undefined : imagePath(imageId)}
          onChoose={async (file) => {
            const { id } = await upload.mutateAsync(file);
            field.handleChange(id);
          }}
          maxSize={IMAGE_MAX_SIZE}
          busyText={t('image.uploading')}
          failedText={t('image.failed')}
          onBlur={field.handleBlur}
        />
      )}
    </FieldShell>
  );
}
