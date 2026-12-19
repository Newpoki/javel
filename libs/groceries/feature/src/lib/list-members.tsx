import { useSession } from '@javel/auth-data';
import { UserIdentity } from '@javel/auth-feature';
import { useRemoveGroceryListShare } from '@javel/groceries-data';
import type { GroceryListDetail, GroceryListMember } from '@javel/groceries-utils';
import { useTranslation } from '@javel/shared-i18n';
import { Button } from '@javel/shared-ui/components/button';
import { ConfirmDeleteDialog } from '@javel/shared-ui/components/confirm-delete-dialog';
import { toast } from '@javel/shared-ui/components/sonner';
import { XIcon } from 'lucide-react';
import { useId, useState } from 'react';

/** The name of somebody, or the email they were invited with. */
const nameOf = ({ person, email }: GroceryListMember) => person?.name ?? email ?? '';

/**
 * Who uses a shared list: its owner, then those it is shared with, whom the owner can remove.
 * Shows nothing when the list is not shared.
 */
export function ListMembers({ list }: { list: GroceryListDetail }) {
  const { t } = useTranslation('groceries');
  const id = useId();
  const userId = useSession()?.user.id;
  const removeShare = useRemoveGroceryListShare(list.id);
  /** The person last asked to be removed, kept while the dialog closes. */
  const [removed, setRemoved] = useState<GroceryListMember>();
  const [confirming, setConfirming] = useState(false);

  if (!list.shared) {
    return null;
  }

  const describe = ({ person, email }: GroceryListMember) => {
    if (person === null) {
      return t('members.pending');
    }
    return person.id === userId ? t('members.you') : (email ?? undefined);
  };

  const remove = async () => {
    if (removed === undefined) {
      return;
    }
    try {
      await removeShare.mutateAsync(removed.id);
    } catch {
      toast.error(t('members.removeFailed'));
      return;
    }
    setConfirming(false);
  };

  return (
    <section className="flex flex-col gap-2" aria-labelledby={id}>
      <h3 id={id} className="text-sm font-medium text-muted-foreground">
        {t('members.title')}
      </h3>
      <ul className="flex flex-col gap-1">
        <li className="flex min-h-10 items-center">
          <UserIdentity user={list.owner} description={t('members.owner')} />
        </li>
        {list.members.map((member) => (
          <li key={member.id} className="flex min-h-10 items-center justify-between gap-2">
            <UserIdentity
              user={{ name: nameOf(member), image: member.person?.image }}
              description={describe(member)}
            />
            {list.role === 'owner' && (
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
        description={t('members.removeDescription')}
        confirmLabel={t('members.removeConfirm')}
        open={confirming}
        onOpenChange={setConfirming}
        pending={removeShare.isPending}
        onConfirm={() => {
          void remove();
        }}
      />
    </section>
  );
}
