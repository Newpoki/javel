import { useSession } from '@javel/auth-data';
import { useTranslation } from '@javel/shared-i18n';
import { Button } from '@javel/shared-ui/components/button';
import { ConfirmDeleteDialog } from '@javel/shared-ui/components/confirm-delete-dialog';
import { toast } from '@javel/shared-ui/components/sonner';
import type { ShareMember, Sharing } from '@javel/shared-utils/sharing';
import { XIcon } from 'lucide-react';
import { useId, useState } from 'react';

import { UserIdentity } from './user-identity.tsx';

/** The name of somebody, or the email they were invited with. */
const nameOf = ({ person, email }: ShareMember) => person?.name ?? email ?? '';

export type ShareMembersProps = {
  sharing: Sharing;
  /** Describes the owner, e.g. "Owner of the list". */
  ownerLabel: string;
  /** Tells the owner what removing somebody does. */
  removeDescription: string;
  /** Stops sharing with a person, given the id of their share. */
  onRemove: (shareId: string) => Promise<unknown>;
};

/**
 * Who uses something shared: its owner, then those it is shared with, whom the owner can remove.
 * Shows nothing when it is not shared.
 */
export function ShareMembers({
  sharing,
  ownerLabel,
  removeDescription,
  onRemove,
}: ShareMembersProps) {
  const { t } = useTranslation('auth');
  const id = useId();
  const userId = useSession()?.user.id;
  /** The person last asked to be removed, kept while the dialog closes. */
  const [removed, setRemoved] = useState<ShareMember>();
  const [confirming, setConfirming] = useState(false);
  const [removing, setRemoving] = useState(false);

  if (!sharing.shared) {
    return null;
  }

  const describe = ({ person, email }: ShareMember) => {
    if (person === null) {
      return t('members.pending');
    }
    return person.id === userId ? t('members.you') : (email ?? undefined);
  };

  const remove = async () => {
    if (removed === undefined) {
      return;
    }
    setRemoving(true);
    try {
      await onRemove(removed.id);
      setConfirming(false);
    } catch {
      toast.error(t('members.removeFailed'));
    }
    setRemoving(false);
  };

  return (
    <section className="flex flex-col gap-2" aria-labelledby={id}>
      <h3 id={id} className="text-sm font-medium text-muted-foreground">
        {t('members.title')}
      </h3>
      <ul className="flex flex-col gap-1">
        <li className="flex min-h-10 items-center">
          <UserIdentity user={sharing.owner} description={ownerLabel} />
        </li>
        {sharing.members.map((member) => (
          <li key={member.id} className="flex min-h-10 items-center justify-between gap-2">
            <UserIdentity
              user={{ name: nameOf(member), image: member.person?.image }}
              description={describe(member)}
            />
            {sharing.role === 'owner' && (
              <Button
                variant="ghost"
                size="icon"
                className="shrink-0"
                aria-label={t('members.remove', { name: nameOf(member) })}
                onClick={() => {
                  setRemoved(member);
                  setConfirming(true);
                }}
              >
                <XIcon aria-hidden />
              </Button>
            )}
          </li>
        ))}
      </ul>
      <ConfirmDeleteDialog
        title={t('members.removeTitle', { name: removed === undefined ? '' : nameOf(removed) })}
        description={removeDescription}
        confirmLabel={t('members.removeConfirm')}
        open={confirming}
        onOpenChange={setConfirming}
        pending={removing}
        onConfirm={() => {
          void remove();
        }}
      />
    </section>
  );
}
