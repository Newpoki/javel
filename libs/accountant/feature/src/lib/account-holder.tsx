import type { AccountSummary } from '@javel/accountant-utils';
import { UserAvatar } from '@javel/auth-feature';
import { useTranslation } from '@javel/shared-i18n';
import { Skeleton } from '@javel/shared-ui/components/skeleton';

/** The avatar and the name of who an account belongs to, shown under its name. */
export function AccountHolder({ holder }: { holder: AccountSummary['holder'] }) {
  const { t } = useTranslation('accountant');

  return (
    <div className="flex min-w-0 items-center gap-2 text-sm text-muted-foreground">
      <UserAvatar user={holder} size="sm" />
      <p className="truncate">
        {/* What the avatar tells by itself to those who see it. */}
        <span className="sr-only">{t('account.holder')}</span> {holder.name}
      </p>
    </div>
  );
}

/** Placeholder of {@link AccountHolder}. */
export function AccountHolderSkeleton() {
  return (
    <div className="flex items-center gap-2">
      <Skeleton className="size-6 shrink-0 rounded-full" />
      <Skeleton className="h-4 w-28" />
    </div>
  );
}
