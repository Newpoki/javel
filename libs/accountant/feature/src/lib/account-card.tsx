import { Link } from '@javel/accountant-router';
import type { AccountSummary } from '@javel/accountant-utils';
import { UserAvatar } from '@javel/auth-feature';
import { useTranslation } from '@javel/shared-i18n';
import { Card, CardDescription, CardTitle } from '@javel/shared-ui/components/card';
import { Skeleton } from '@javel/shared-ui/components/skeleton';
import { UsersIcon } from 'lucide-react';

import { BalanceAmount } from './balance-amount.tsx';

/**
 * An account in the list, leading to its page. One shared with the user tells who shares it; one
 * the user shares shows an icon.
 */
export function AccountCard({ account }: { account: AccountSummary }) {
  const { t } = useTranslation('accountant');

  return (
    <Card className="relative min-h-18 flex-row items-center gap-4 px-4 py-3 transition-colors hover:bg-muted/50 has-[a:focus-visible]:ring-3 has-[a:focus-visible]:ring-ring/50">
      <div className="min-w-0 flex-1">
        <CardTitle className="flex items-center gap-2">
          <h2 className="min-w-0 truncate">
            <Link
              to="/accounts/$accountId"
              params={{ accountId: account.id }}
              className="outline-none after:absolute after:inset-0"
            >
              {account.name}
            </Link>
          </h2>
          {account.role === 'owner' && account.shared && (
            <UsersIcon
              role="img"
              aria-label={t('account.shared')}
              className="size-4 shrink-0 text-muted-foreground"
            />
          )}
        </CardTitle>
        {account.role === 'owner' ? (
          <CardDescription className="truncate text-xs">
            {t('account.holder', { name: account.holder.name })}
          </CardDescription>
        ) : (
          <CardDescription className="flex min-w-0 items-center gap-1.5 text-xs">
            <UserAvatar
              user={account.holder}
              size="sm"
              className="size-5 *:data-[slot=avatar-fallback]:text-[0.5rem]"
            />
            <span className="truncate">{t('account.sharedBy', { name: account.holder.name })}</span>
          </CardDescription>
        )}
      </div>
      <BalanceAmount cents={account.balance} className="shrink-0 text-base font-semibold" />
    </Card>
  );
}

/** Placeholder of {@link AccountCard}. */
export function AccountCardSkeleton() {
  return (
    <Card className="min-h-18 flex-row items-center gap-4 px-4 py-3">
      <div className="flex flex-1 flex-col gap-1.5">
        <Skeleton className="h-5 w-32" />
        <Skeleton className="h-4 w-40" />
      </div>
      <Skeleton className="h-5 w-20" />
    </Card>
  );
}
