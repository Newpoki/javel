import { useSession } from '@javel/auth-data';
import { useGroceryListOnDemand, useShareGroceryList } from '@javel/groceries-data';
import { GROCERY_LIST_MAX_MEMBERS, shareEmailSchema } from '@javel/groceries-utils';
import { useTranslation } from '@javel/shared-i18n';
import { Button } from '@javel/shared-ui/components/button';
import { Field, FieldError, FieldLabel } from '@javel/shared-ui/components/field';
import { Input } from '@javel/shared-ui/components/input';
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogDescription,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
} from '@javel/shared-ui/components/responsive-dialog';
import { toast } from '@javel/shared-ui/components/sonner';
import { XIcon } from 'lucide-react';
import { useId, useRef, useState, type RefObject } from 'react';

import { TALL_DRAWER_CLASS } from './tall-drawer.ts';

export type ShareListDrawerProps = {
  list: { id: string };
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

/**
 * Drawer sharing a list: the emails are gathered one by one, then all saved by the button at
 * its top; closing it otherwise drops them.
 */
export function ShareListDrawer({ list, open, onOpenChange }: ShareListDrawerProps) {
  const input = useRef<HTMLInputElement>(null);

  return (
    <ResponsiveDialog open={open} onOpenChange={onOpenChange}>
      <ResponsiveDialogContent
        showCloseButton={false}
        initialFocus={input}
        drawerClassName={TALL_DRAWER_CLASS}
        dialogClassName="flex max-h-[85dvh] flex-col gap-0 overflow-hidden p-0"
      >
        {/* Mounted only while open, so every opening starts without emails. */}
        <ShareForm
          groceryListId={list.id}
          input={input}
          onSaved={() => {
            onOpenChange(false);
          }}
        />
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}

type ShareFormProps = {
  groceryListId: string;
  input: RefObject<HTMLInputElement | null>;
  onSaved: () => void;
};

function ShareForm({ groceryListId, input, onSaved }: ShareFormProps) {
  const { t } = useTranslation('groceries');
  const id = useId();
  const share = useShareGroceryList(groceryListId);
  const ownEmail = useSession()?.user.email.toLowerCase();
  const members = useGroceryListOnDemand(groceryListId, true)?.members ?? [];
  const [draft, setDraft] = useState('');
  const [emails, setEmails] = useState<readonly string[]>([]);
  const [error, setError] = useState<string>();

  /** The emails with the typed one; undefined, telling why, when it cannot be added. */
  const withDraft = (): readonly string[] | undefined => {
    const parsed = shareEmailSchema.safeParse(draft);
    if (!parsed.success) {
      setError(t('share.errors.invalid'));
      return undefined;
    }
    const email = parsed.data;
    if (email === ownEmail) {
      setError(t('share.errors.own'));
      return undefined;
    }
    if (emails.includes(email) || members.some((member) => member.email === email)) {
      setError(t('share.errors.taken'));
      return undefined;
    }
    if (members.length + emails.length >= GROCERY_LIST_MAX_MEMBERS) {
      setError(t('share.errors.tooMany', { max: GROCERY_LIST_MAX_MEMBERS }));
      return undefined;
    }
    const next = [...emails, email];
    setEmails(next);
    setDraft('');
    return next;
  };

  const save = () => {
    // An email typed but not added yet is meant to be shared with too.
    const all = draft.trim() === '' ? emails : withDraft();
    if (all === undefined || all.length === 0) {
      return;
    }
    share.mutate([...all], {
      onSuccess: () => {
        toast.success(t('share.saved'));
        onSaved();
      },
    });
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center justify-between gap-2 py-2 pr-2 pl-4">
        <ResponsiveDialogHeader className="min-w-0 p-0">
          <ResponsiveDialogTitle>{t('share.title')}</ResponsiveDialogTitle>
        </ResponsiveDialogHeader>
        <Button
          variant="ghost"
          size="lg"
          disabled={share.isPending || (emails.length === 0 && draft.trim() === '')}
          onClick={save}
        >
          {t('share.save')}
        </Button>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4 pt-2">
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            withDraft();
            // The next email can be typed at once.
            input.current?.focus();
          }}
        >
          <Field data-invalid={error !== undefined}>
            <FieldLabel htmlFor={`${id}-email`}>{t('share.emailLabel')}</FieldLabel>
            <div className="flex items-center gap-2">
              <Input
                ref={input}
                id={`${id}-email`}
                type="email"
                inputMode="email"
                value={draft}
                placeholder={t('share.emailPlaceholder')}
                autoComplete="off"
                autoCapitalize="none"
                className="h-10 min-w-0 flex-1"
                aria-invalid={error !== undefined}
                aria-describedby={error === undefined ? undefined : `${id}-error`}
                onChange={(event) => {
                  setError(undefined);
                  setDraft(event.target.value);
                }}
              />
              <Button type="submit" variant="ghost" size="lg" disabled={draft.trim() === ''}>
                {t('share.add')}
              </Button>
            </div>
            {error !== undefined && <FieldError id={`${id}-error`}>{error}</FieldError>}
          </Field>
        </form>

        <ResponsiveDialogDescription>{t('share.description')}</ResponsiveDialogDescription>

        {share.isError && (
          <p role="alert" className="text-sm text-destructive">
            {t('share.failed')}
          </p>
        )}

        {emails.length > 0 && (
          <section className="flex flex-col gap-1" aria-labelledby={`${id}-emails`}>
            <h3 id={`${id}-emails`} className="text-sm font-medium text-muted-foreground">
              {t('share.emails')}
            </h3>
            <ul className="flex flex-col">
              {emails.map((email) => (
                <li key={email} className="flex items-center justify-between gap-2 py-1">
                  <span className="min-w-0 truncate">{email}</span>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="shrink-0"
                    aria-label={t('share.removeEmail', { email })}
                    onClick={() => {
                      setEmails(emails.filter((other) => other !== email));
                    }}
                  >
                    <XIcon aria-hidden />
                  </Button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}
