import { useTranslation } from '@javel/shared-i18n';
import { Button } from '@javel/shared-ui/components/button';
import { Field, FieldLabel } from '@javel/shared-ui/components/field';
import { Input } from '@javel/shared-ui/components/input';
import { SheetForm } from '@javel/shared-ui/components/sheet';
import { toast } from '@javel/shared-ui/components/sonner';
import { CopyIcon, DownloadIcon } from 'lucide-react';
import { useId, useRef } from 'react';

/**
 * The automation to install, a file of the app signed by Apple: it runs on the payments of Wallet,
 * sends them to the production server and shows its answer. Installing it asks for the card, then for
 * its token. The README tells how to change it, and when its signature expires.
 */
const AUTOMATION_URL = '/accountant-automation.shortcut';

export type CardSetupProps = {
  /** What the phone proves the card with, told this once. */
  token: string;
  onDone: () => void;
};

/** How to have an iPhone send the payments of a card: an automation to install, given its token. */
export function CardSetup({ token, onDone }: CardSetupProps) {
  const { t } = useTranslation('accountant');

  return (
    <SheetForm
      title={t('cardSetup.title')}
      description={t('cardSetup.description')}
      onSubmit={onDone}
      footer={
        <Button type="submit" size="lg" className="w-full">
          {t('cardSetup.done')}
        </Button>
      }
    >
      <p className="rounded-lg bg-muted px-3 py-2 text-sm">{t('cardSetup.once')}</p>
      <ol className="flex list-decimal flex-col gap-5 pl-5 text-sm">
        <li>
          <div className="flex flex-col gap-2">
            <p>{t('cardSetup.steps.copy')}</p>
            <CopyField label={t('cardSetup.token')} value={`Bearer ${token}`} />
          </div>
        </li>
        <li>
          <div className="flex flex-col gap-2">
            <p>{t('cardSetup.steps.install')}</p>
            <Button asChild variant="outline" size="lg" className="w-full">
              <a href={AUTOMATION_URL} download="Accountant.shortcut">
                <DownloadIcon aria-hidden />
                {t('cardSetup.install')}
              </a>
            </Button>
          </div>
        </li>
        <li>{t('cardSetup.steps.answer')}</li>
        <li>{t('cardSetup.steps.finish')}</li>
        <li>{t('cardSetup.steps.run')}</li>
      </ol>
      <p className="text-sm text-muted-foreground">{t('cardSetup.test')}</p>
      <p className="text-sm text-muted-foreground">{t('cardSetup.limits')}</p>
    </SheetForm>
  );
}

/**
 * Copies the value of a field. Browsers only have a clipboard over HTTPS and on localhost: elsewhere,
 * as on a phone opening the development server, or when it refuses, the field is selected and copied
 * the old way. Tells whether it worked.
 */
async function copyField(field: HTMLInputElement): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(field.value);
    return true;
  } catch {
    field.focus();
    field.setSelectionRange(0, field.value.length);
    // oxlint-disable-next-line typescript/no-deprecated -- nothing else copies without HTTPS.
    return document.execCommand('copy');
  }
}

/** A value to copy elsewhere, and the button copying it. */
function CopyField({ label, value }: { label: string; value: string }) {
  const { t } = useTranslation('accountant');
  const id = useId();
  const field = useRef<HTMLInputElement>(null);

  const copy = async () => {
    if (field.current !== null && (await copyField(field.current))) {
      toast.success(t('cardSetup.copied'));
    } else {
      toast.error(t('cardSetup.copyFailed'));
    }
  };

  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <div className="flex gap-2">
        <Input
          ref={field}
          id={id}
          readOnly
          className="h-10 font-mono"
          value={value}
          onFocus={(event) => {
            event.target.select();
          }}
        />
        <Button
          type="button"
          variant="outline"
          className="size-10"
          aria-label={t('cardSetup.copy', { name: label })}
          onClick={() => {
            void copy();
          }}
        >
          <CopyIcon aria-hidden />
        </Button>
      </div>
    </Field>
  );
}
