import { useAccount } from '@javel/accountant-data';
import { getRouteApi, Link } from '@javel/accountant-router';
import {
  matchesFilter,
  monthOf,
  PERIOD_PRESETS,
  presetPeriod,
  type Period,
  type TransactionFilter,
} from '@javel/accountant-utils';
import { useTranslation } from '@javel/shared-i18n';
import { Button } from '@javel/shared-ui/components/button';
import { Card, CardContent, CardHeader, CardTitle } from '@javel/shared-ui/components/card';
import { DateRangePicker } from '@javel/shared-ui/components/date-range-picker';
import { ArrowLeftIcon } from 'lucide-react';
import { useState } from 'react';

import { AccountHolder } from './account-holder.tsx';
import { AccountMenu } from './account-menu.tsx';
import { AddTransactionMenu } from './add-transaction-menu.tsx';
import { BalanceChart } from './balance-chart.tsx';
import { CurrentBalance } from './current-balance.tsx';
import { KindFilter } from './kind-filter.tsx';
import { TransactionList } from './transaction-list.tsx';
import { useToday } from './use-today.ts';

const route = getRouteApi('/_authenticated/accounts/$accountId');

/**
 * An account at a glance: what it holds, then how its balance went and its transactions, over a
 * period (the current month until another is chosen) and maybe for a kind of transactions only.
 */
export function AccountPage() {
  const { t } = useTranslation('accountant');
  const { accountId } = route.useParams();
  const account = useAccount(accountId);
  const today = useToday();
  const [chosenPeriod, setChosenPeriod] = useState<Period>();
  const [filter, setFilter] = useState<TransactionFilter>('ALL');
  const period = chosenPeriod ?? monthOf(today);

  return (
    <div className="flex flex-col gap-6 pb-24">
      <header className="flex flex-col gap-1">
        {/* Its arrow, not its edge, lines up with the name. */}
        <Button variant="ghost" size="icon-lg" className="-ml-3 self-start" asChild>
          <Link to="/accounts" aria-label={t('account.back')}>
            <ArrowLeftIcon aria-hidden />
          </Link>
        </Button>
        <div className="flex items-start gap-1">
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <h1 className="text-2xl font-semibold break-words">{account.name}</h1>
            <AccountHolder holder={account.holder} />
          </div>
          <AccountMenu account={account} />
        </div>
      </header>

      <CurrentBalance account={account} today={today} />

      {/* Above all that it filters: the chart and the transactions. */}
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <DateRangePicker
          label={t('period.label')}
          value={period}
          onChange={setChosenPeriod}
          presets={PERIOD_PRESETS.map((preset) => ({
            key: preset,
            label: t(`period.${preset}`),
            range: presetPeriod(preset, today),
          }))}
        />
        <KindFilter value={filter} onChange={setFilter} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>
            <h2>{t(`chart.${filter}.title`)}</h2>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <BalanceChart account={account} filter={filter} period={period} today={today} />
        </CardContent>
      </Card>

      <TransactionList account={account} filter={filter} period={period} today={today} />
      <AddTransactionMenu
        accountId={account.id}
        period={period}
        onAdded={(kind) => {
          // What was just added must show.
          setFilter((current) => (matchesFilter({ kind }, current) ? current : 'ALL'));
        }}
      />
    </div>
  );
}
