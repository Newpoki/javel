import { useAccount } from '@javel/accountant-data';
import { getRouteApi, Link } from '@javel/accountant-router';
import { monthOf, PERIOD_PRESETS, presetPeriod, type Period } from '@javel/accountant-utils';
import { useTranslation } from '@javel/shared-i18n';
import { Button } from '@javel/shared-ui/components/button';
import { Card, CardContent, CardHeader, CardTitle } from '@javel/shared-ui/components/card';
import { DateRangePicker } from '@javel/shared-ui/components/date-range-picker';
import { ArrowLeftIcon } from 'lucide-react';
import { useState } from 'react';

import { AccountMenu } from './account-menu.tsx';
import { AddTransactionMenu } from './add-transaction-menu.tsx';
import { BalanceChart } from './balance-chart.tsx';
import { BalanceSummary } from './balance-summary.tsx';
import { TransactionList } from './transaction-list.tsx';
import { useToday } from './use-today.ts';

const route = getRouteApi('/_authenticated/accounts/$accountId');

/**
 * An account at a glance: what it holds, the money in of the month, then how its balance went
 * and its transactions over a period, the current month until another is chosen.
 */
export function AccountPage() {
  const { t } = useTranslation('accountant');
  const { accountId } = route.useParams();
  const account = useAccount(accountId);
  const today = useToday();
  const [chosenPeriod, setChosenPeriod] = useState<Period>();
  const period = chosenPeriod ?? monthOf(today);

  return (
    <div className="flex flex-col gap-6 pb-24">
      <header className="flex items-start gap-1">
        <Button variant="ghost" size="icon-lg" className="-ml-2 shrink-0" asChild>
          <Link to="/accounts" aria-label={t('account.back')}>
            <ArrowLeftIcon aria-hidden />
          </Link>
        </Button>
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-semibold break-words">{account.name}</h1>
          <p className="text-sm text-muted-foreground">
            {t('account.holder', { name: account.holder.name })}
          </p>
        </div>
        <AccountMenu account={account} />
      </header>

      <BalanceSummary account={account} today={today} />

      {/* Above all that it filters: the chart and the transactions. */}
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

      <Card>
        <CardHeader>
          <CardTitle>
            <h2>{t('chart.title')}</h2>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <BalanceChart account={account} period={period} today={today} />
        </CardContent>
      </Card>

      <TransactionList account={account} period={period} today={today} />
      <AddTransactionMenu accountId={account.id} period={period} />
    </div>
  );
}
