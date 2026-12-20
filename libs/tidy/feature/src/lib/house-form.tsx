import { useTranslation } from '@javel/shared-i18n';
import { Button } from '@javel/shared-ui/components/button';
import { Field, FieldLabel } from '@javel/shared-ui/components/field';
import { ImagePicker } from '@javel/shared-ui/components/image-picker';
import { ImagePositioner } from '@javel/shared-ui/components/image-positioner';
import { SheetForm } from '@javel/shared-ui/components/sheet';
import { toast } from '@javel/shared-ui/components/sonner';
import { shrinkImage } from '@javel/shared-ui/lib/shrink-image';
import { useCreateHouse, useSetHouseImage, useUpdateHouse } from '@javel/tidy-data';
import { CENTERED_IMAGE, houseImagePath, tidyNameSchema, type TidyHouse } from '@javel/tidy-utils';
import { useEffect, useId, useState } from 'react';

import { COVER_ASPECT_RATIO } from './house-cover.tsx';
import { NameField } from './name-field.tsx';

/** Longest side of the images sent, in pixels: enough for the top of a page. */
const IMAGE_SIDE = 1600;

/** An image chosen here, not sent yet, with the address showing it. */
type ChosenImage = { content: Blob; url: string };

export type HouseFormProps = {
  /** The house to change; a new one without it. */
  house?: TidyHouse;
  /** Called once it is saved. */
  onDone: () => void;
};

/** Creates a house, or changes one: its name, and its image if it is to have one. */
export function HouseForm({ house, onDone }: HouseFormProps) {
  const { t } = useTranslation('tidy');
  const createHouse = useCreateHouse();
  const updateHouse = useUpdateHouse();
  const setHouseImage = useSetHouseImage();
  const imageFieldId = useId();
  const [name, setName] = useState(house?.name ?? '');
  /** Undefined until it changes, null once removed. */
  const [image, setImage] = useState<ChosenImage | null>();
  const [position, setPosition] = useState(house?.imagePosition ?? CENTERED_IMAGE);
  const [isPreparing, setIsPreparing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const canSave = tidyNameSchema.safeParse(name).success && !isPreparing && !isSaving;

  const chosenUrl = image?.url;
  useEffect(
    () => () => {
      if (chosenUrl !== undefined) {
        URL.revokeObjectURL(chosenUrl);
      }
    },
    [chosenUrl],
  );
  const savedImageId = house?.imageId ?? null;
  const savedUrl =
    house === undefined || savedImageId === null
      ? undefined
      : houseImagePath(house.id, savedImageId);

  const previewUrl = image === undefined ? savedUrl : image?.url;

  const chooseImage = async (file: File) => {
    setIsPreparing(true);
    try {
      const content = await shrinkImage(file, IMAGE_SIDE);
      setImage({ content, url: URL.createObjectURL(content) });
      setPosition(CENTERED_IMAGE);
    } finally {
      setIsPreparing(false);
    }
  };

  const saveImage = async (houseId: string) => {
    if (image === undefined || (image === null && savedImageId === null)) {
      return;
    }
    try {
      await setHouseImage.mutateAsync({
        houseId,
        image: image === null ? null : { content: image.content, position },
      });
    } catch {
      // The house itself is saved: sending the form again would create another one.
      toast.error(t('house.imageFailed'));
    }
  };

  const submit = async () => {
    if (!canSave) {
      return;
    }
    setIsSaving(true);
    const body = { name: name.trim() };
    try {
      const saved = await (house === undefined
        ? createHouse.mutateAsync(body)
        : updateHouse.mutateAsync({
            houseId: house.id,
            ...body,
            // A new image brings its own position.
            ...(image === undefined && { imagePosition: position }),
          }));
      await saveImage(saved.id);
    } catch {
      toast.error(t(house === undefined ? 'addHouse.failed' : 'house.editFailed'));
      setIsSaving(false);
      return;
    }
    onDone();
  };

  return (
    <SheetForm
      title={t(house === undefined ? 'addHouse.title' : 'house.editTitle')}
      description={t(house === undefined ? 'addHouse.description' : 'house.editTitle')}
      onSubmit={() => {
        void submit();
      }}
      footer={
        <Button type="submit" size="lg" className="w-full" disabled={!canSave}>
          {t(house === undefined ? 'addHouse.save' : 'house.save')}
        </Button>
      }
    >
      <NameField label={t('house.name')} value={name} onChange={setName} />
      <Field>
        <FieldLabel htmlFor={imageFieldId}>{t('house.image')}</FieldLabel>
        <ImagePicker
          id={imageFieldId}
          label={t('house.image')}
          previewUrl={previewUrl}
          preview={
            previewUrl !== undefined && (
              <>
                <ImagePositioner
                  url={previewUrl}
                  alt={t('house.imagePreview')}
                  aspectRatio={COVER_ASPECT_RATIO}
                  position={position}
                  onChange={setPosition}
                  label={t('house.imageFrame')}
                />
                <p className="text-center text-sm text-muted-foreground">
                  {t('house.imageFrameHint')}
                </p>
              </>
            )
          }
          onChoose={chooseImage}
          onRemove={() => {
            setImage(null);
          }}
          busyText={t('house.imagePreparing')}
          failedText={t('house.imageUnreadable')}
        />
      </Field>
    </SheetForm>
  );
}
