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
import { TALL_DRAWER_CLASS } from '@javel/shared-ui/lib/tall-drawer';
import { useId, useRef, useState, type RefObject } from 'react';

import { ListMembers } from './list-members.tsx';

export type ShareListDrawerProps = {
  list: { id: string };
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

/** Drawer sharing a list with each email as soon as it is added, above those who have access. */
export function ShareListDrawer({ list, open, onOpenChange }: ShareListDrawerProps) {
  const { t } = useTranslation('groceries');
  const input = useRef<HTMLInputElement>(null);

  return (
    <ResponsiveDialog open={open} onOpenChange={onOpenChange}>
      <ResponsiveDialogContent
        initialFocus={input}
        drawerClassName={TALL_DRAWER_CLASS}
        dialogClassName="flex max-h-[85dvh] flex-col gap-0 overflow-hidden p-0"
      >
        <ResponsiveDialogHeader className="p-4 pb-2">
          <ResponsiveDialogTitle>{t('share.title')}</ResponsiveDialogTitle>
        </ResponsiveDialogHeader>
        {/* Mounted only while open, so every opening starts with an empty field. */}
        <SharePanel groceryListId={list.id} input={input} />
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}

type SharePanelProps = {
  groceryListId: string;
  input: RefObject<HTMLInputElement | null>;
};

function SharePanel({ groceryListId, input }: SharePanelProps) {
  const { t } = useTranslation('groceries');
  const id = useId();
  const share = useShareGroceryList(groceryListId);
  const ownEmail = useSession()?.user.email.toLowerCase();
  const list = useGroceryListOnDemand(groceryListId, true);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string>();

  /** Why the list cannot be shared with an email, if it cannot. */
  const refusalOf = (email: string): string | undefined => {
    const members = list?.members ?? [];
    if (email === ownEmail) {
      return t('share.errors.own');
    }
    if (members.some((member) => member.email === email)) {
      return t('share.errors.taken');
    }
    return members.length >= GROCERY_LIST_MAX_MEMBERS
      ? t('share.errors.tooMany', { max: GROCERY_LIST_MAX_MEMBERS })
      : undefined;
  };

  const add = async () => {
    const email = shareEmailSchema.safeParse(draft).data;
    const refusal = email === undefined ? t('share.errors.invalid') : refusalOf(email);
    setError(refusal);
    if (email === undefined || refusal !== undefined) {
      return;
    }
    // The next email can be typed while this one is being saved.
    setDraft('');
    try {
      await share.mutateAsync([email]);
    } catch {
      setError(t('share.failed', { email }));
      // Ready to try again, unless another email is being typed.
      setDraft((current) => (current === '' ? email : current));
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4 pt-2">
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void add();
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

      {list !== undefined && <ListMembers list={list} />}
    </div>
  );
}
