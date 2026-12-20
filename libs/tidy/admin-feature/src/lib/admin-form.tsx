import { useTranslation } from '@javel/shared-i18n';
import { Button } from '@javel/shared-ui/components/button';
import { ConfirmDeleteDialog } from '@javel/shared-ui/components/confirm-delete-dialog';
import { SheetForm } from '@javel/shared-ui/components/sheet';
import { NameField } from '@javel/tidy-feature';
import { tidyNameSchema, type LocalizedName } from '@javel/tidy-utils';
import { Trash2Icon } from 'lucide-react';
import { useState, type ReactNode } from 'react';

export const isValidName = ({ fr, en }: LocalizedName): boolean =>
  tidyNameSchema.safeParse(fr).success && tidyNameSchema.safeParse(en).success;

export const trimName = ({ fr, en }: LocalizedName): LocalizedName => ({
  fr: fr.trim(),
  en: en.trim(),
});

export type AdminDeletion = {
  label: string;
  title: string;
  description: string;
  pending: boolean;
  /** Deletes it; what goes wrong is told in `error`. */
  onConfirm: () => Promise<void>;
};

export type AdminFormProps = {
  title: string;
  description: string;
  name: LocalizedName;
  onNameChange: (name: LocalizedName) => void;
  canSave: boolean;
  onSubmit: () => void;
  /** Why the last attempt to save or delete failed. */
  error: string | null;
  /** Absent for what is new or cannot be deleted. */
  deletion?: AdminDeletion | undefined;
  /** Fields below the names. */
  children?: ReactNode;
};

/** Form of a room or a task of the catalogue: saved at the top, deleted at the bottom. */
export function AdminForm({
  title,
  description,
  name,
  onNameChange,
  canSave,
  onSubmit,
  error,
  deletion,
  children,
}: AdminFormProps) {
  const { t } = useTranslation('tidyAdmin');
  const [deleting, setDeleting] = useState(false);

  return (
    <SheetForm
      title={title}
      description={description}
      onSubmit={() => {
        if (canSave) {
          onSubmit();
        }
      }}
      headerAction={
        <Button type="submit" variant="ghost" size="lg" disabled={!canSave}>
          {t('save')}
        </Button>
      }
    >
      {error !== null && (
        <p role="alert" className="text-destructive">
          {error}
        </p>
      )}
      <NameField
        label={t('nameFr')}
        value={name.fr}
        onChange={(fr) => {
          onNameChange({ ...name, fr });
        }}
      />
      <NameField
        label={t('nameEn')}
        value={name.en}
        onChange={(en) => {
          onNameChange({ ...name, en });
        }}
      />
      {children}
      {deletion !== undefined && (
        <div className="pt-4 pb-[env(safe-area-inset-bottom)]">
          <Button
            type="button"
            variant="destructive"
            size="lg"
            className="w-full"
            onClick={() => {
              setDeleting(true);
            }}
          >
            <Trash2Icon aria-hidden />
            {deletion.label}
          </Button>
          <ConfirmDeleteDialog
            title={deletion.title}
            description={deletion.description}
            open={deleting}
            onOpenChange={setDeleting}
            pending={deletion.pending}
            onConfirm={() => {
              void deletion.onConfirm().finally(() => {
                setDeleting(false);
              });
            }}
          />
        </div>
      )}
    </SheetForm>
  );
}
