import { Link } from '@javel/accountant-router';
import type { AccountDetail } from '@javel/accountant-utils';
import { useTranslation } from '@javel/shared-i18n';
import { Button } from '@javel/shared-ui/components/button';
import { ArrowLeftIcon } from 'lucide-react';

import { AccountMenu } from './account-menu.tsx';

const PAGES = [
  { to: '/accounts/$accountId', label: 'account.overview' },
  { to: '/accounts/$accountId/recurrences', label: 'recurrences.title' },
  { to: '/accounts/$accountId/tags', label: 'tags.title' },
  { to: '/accounts/$accountId/cards', label: 'cards.title' },
  { to: '/accounts/$accountId/history', label: 'history.title' },
] as const;

/** Top of every page of an account: its name, its options, and the way to its other pages. */
export function AccountHeader({ account }: { account: AccountDetail }) {
  const { t } = useTranslation('accountant');

  return (
    <div className="flex flex-col gap-2">
      <header className="flex items-start gap-1">
        <Button variant="ghost" size="icon-lg" className="-ml-2 shrink-0" asChild>
          <Link to="/accounts" activeOptions={{ exact: true }} aria-label={t('account.back')}>
            <ArrowLeftIcon aria-hidden />
          </Link>
        </Button>
        <h1 className="min-w-0 flex-1 text-2xl font-semibold break-words">{account.name}</h1>
        <AccountMenu account={account} />
      </header>
      {/* As wide as the screen on phones, where it scrolls when the labels do not fit. */}
      <nav
        aria-label={t('account.pages')}
        className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none] md:mx-0 md:px-0"
      >
        <ul className="flex w-max min-w-full border-b">
          {PAGES.map(({ to, label }) => (
            <li key={to}>
              <Link
                to={to}
                params={{ accountId: account.id }}
                activeOptions={{ exact: true, includeSearch: false }}
                // Pages side by side, as tabs are: going back leaves the account, nothing slides,
                // and they are loaded beforehand to follow one another at once.
                replace
                viewTransition={false}
                preload="render"
                className="relative flex h-11 items-center px-3 text-sm font-medium whitespace-nowrap text-muted-foreground transition-colors outline-none after:absolute after:inset-x-3 after:bottom-0 after:h-0.5 after:rounded-full hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset aria-[current=page]:text-foreground aria-[current=page]:after:bg-foreground"
              >
                {t(label)}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
