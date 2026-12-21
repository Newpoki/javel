import type { Transaction } from '@javel/accountant-utils';
import { UserAvatar } from '@javel/auth-feature';
import { useLocale, useTranslation } from '@javel/shared-i18n';
import { formatDay } from '@javel/shared-utils/days';

/** What shows of the author of a transaction: their name, or that their account is gone. */
export function useAuthor(createdBy: Transaction['createdBy']) {
  const { t } = useTranslation('accountant');
  return { name: createdBy?.name ?? t('author.deleted'), image: createdBy?.image ?? null };
}

/** Who added a transaction of an account shared with others, and on which day. */
export function TransactionAuthor({
  transaction,
}: {
  transaction: Pick<Transaction, 'createdBy' | 'createdAt'>;
}) {
  const { t } = useTranslation('accountant');
  const { locale } = useLocale();
  const author = useAuthor(transaction.createdBy);

  return (
    <p className="flex items-center gap-2 text-sm text-muted-foreground">
      <UserAvatar user={author} size="sm" />
      {t('author.addedBy', {
        name: author.name,
        date: formatDay(new Date(transaction.createdAt), locale),
      })}
    </p>
  );
}
