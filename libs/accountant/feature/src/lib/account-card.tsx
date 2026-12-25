import { Link } from '@javel/accountant-router';
import type { AccountSummary } from '@javel/accountant-utils';
import { UserAvatar } from '@javel/auth-feature';
import { useTranslation } from '@javel/shared-i18n';
import { Card, CardDescription, CardTitle } from '@javel/shared-ui/components/card';
import { cn } from '@javel/shared-utils';
import { UsersIcon } from 'lucide-react';

import { BalanceAmount } from './balance-amount.tsx';

/**
 * An account in the list, leading to its page. One shared with the user tells who shares it; one
 * the user shares shows an icon. While the accounts are reordered, it leads nowhere: its link stays,
 * as taking away what a finger holds would end the gesture.
 */
export function AccountCard({
  account,
  reordering,
}: {
  account: AccountSummary;
  reordering: boolean;
}) {
  const { t } = useTranslation('accountant');

  return (
    <Card
      className={cn(
        'relative min-h-18 flex-row items-center gap-4 px-4 py-3 has-[a:focus-visible]:ring-3 has-[a:focus-visible]:ring-ring/50',
        // See-through, it would show the accounts that a dragged one passes over.
        !reordering && 'transition-colors hover:bg-muted/50',
      )}
    >
      <div className="min-w-0 flex-1">
        <CardTitle className="flex items-center gap-2">
          <h2 className="min-w-0 truncate">
            <Link
              to="/accounts/$accountId"
              params={{ accountId: account.id }}
              // Browsers would drag the link itself.
              draggable={false}
              tabIndex={reordering ? -1 : undefined}
              onClick={(event) => {
                if (reordering) {
                  event.preventDefault();
                }
              }}
              className="outline-none [-webkit-user-drag:none] after:absolute after:inset-0"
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
