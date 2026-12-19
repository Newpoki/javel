import { useSession } from '@javel/auth-data';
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
import { SHARE_MAX_MEMBERS, shareEmailSchema, type Sharing } from '@javel/shared-utils/sharing';
import { useId, useRef, useState, type RefObject } from 'react';

import { ShareMembers, type ShareMembersProps } from './share-members.tsx';

type SharePanelProps = Omit<ShareMembersProps, 'sharing'> & {
  /** Undefined while it loads. */
  sharing: Sharing | undefined;
  /** Tells how the people invited get access. */
  description: string;
  /** Told when there is no room for somebody else. */
  tooManyError: string;
  /** Told when it could not be shared with an email. */
  failedError: (email: string) => string;
  /** Shares with one more person. */
  onShare: (email: string) => Promise<unknown>;
};

export type ShareDrawerProps = SharePanelProps & {
  title: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

/** Drawer sharing something with each email as soon as it is added, above who has access. */
export function ShareDrawer({ title, open, onOpenChange, ...panel }: ShareDrawerProps) {
  const input = useRef<HTMLInputElement>(null);

  return (
    <ResponsiveDialog open={open} onOpenChange={onOpenChange}>
      <ResponsiveDialogContent
        initialFocus={input}
        drawerClassName={TALL_DRAWER_CLASS}
        dialogClassName="flex max-h-[85dvh] flex-col gap-0 overflow-hidden p-0"
      >
        <ResponsiveDialogHeader className="p-4 pb-2">
          <ResponsiveDialogTitle>{title}</ResponsiveDialogTitle>
        </ResponsiveDialogHeader>
        {/* Mounted only while open, so every opening starts with an empty field. */}
        <SharePanel {...panel} input={input} />
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}

function SharePanel({
  sharing,
  description,
  tooManyError,
  failedError,
  onShare,
  input,
  ...members
}: SharePanelProps & { input: RefObject<HTMLInputElement | null> }) {
  const { t } = useTranslation('auth');
  const id = useId();
  const ownEmail = useSession()?.user.email.toLowerCase();
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string>();

  /** Why it cannot be shared with an email, if it cannot. */
  const refusalOf = (email: string): string | undefined => {
    const known = sharing?.members ?? [];
    if (email === ownEmail) {
      return t('share.errors.own');
    }
    if (known.some((member) => member.email === email)) {
      return t('share.errors.taken');
    }
    return known.length >= SHARE_MAX_MEMBERS ? tooManyError : undefined;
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
      await onShare(email);
    } catch {
      setError(failedError(email));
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

      <ResponsiveDialogDescription>{description}</ResponsiveDialogDescription>

      {sharing !== undefined && <ShareMembers sharing={sharing} {...members} />}
    </div>
  );
}
