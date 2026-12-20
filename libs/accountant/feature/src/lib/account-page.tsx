import { useAccount, useTags } from '@javel/accountant-data';
import { getRouteApi, Link } from '@javel/accountant-router';
import {
  matchesFilters,
  matchesTags,
  monthOf,
  PERIOD_PRESETS,
  presetPeriod,
  type KindFilter as Kind,
  type Period,
} from '@javel/accountant-utils';
import { useTranslation } from '@javel/shared-i18n';
import { Button } from '@javel/shared-ui/components/button';
import { Card, CardContent, CardHeader, CardTitle } from '@javel/shared-ui/components/card';
import { DateRangePicker } from '@javel/shared-ui/components/date-range-picker';
import { ArrowLeftIcon } from 'lucide-react';
import { useState } from 'react';

import { AccountMenu } from './account-menu.tsx';
import { AddTransactionMenu } from './add-transaction-menu.tsx';
import { BalanceChart, chartView } from './balance-chart.tsx';
import { CurrentBalance } from './current-balance.tsx';
import { ExportButton } from './export-sheet.tsx';
import { KindFilter } from './kind-filter.tsx';
import { PeriodTotals } from './period-totals.tsx';
import { TagFilter } from './tag-filter.tsx';
import { TransactionList } from './transaction-list.tsx';
import { useToday } from './use-today.ts';

const route = getRouteApi('/_authenticated/accounts/$accountId');

/**
 * An account at a glance: what it holds, then how its balance went and its transactions, over a
 * period (the current month until another is chosen) and maybe for a kind of transactions or some
 * tags only.
 */
export function AccountPage() {
  const { t } = useTranslation('accountant');
  const { accountId } = route.useParams();
  const account = useAccount(accountId);
  const today = useToday();
  const [chosenPeriod, setChosenPeriod] = useState<Period>();
  const [kind, setKind] = useState<Kind>('ALL');
  const [chosenTagIds, setChosenTagIds] = useState<string[]>([]);
  const tags = useTags();
  // Without those deleted from another device.
  const tagIds = chosenTagIds.filter((tagId) => tags.some(({ id }) => id === tagId));
  const filters = { kind, tagIds };
  const period = chosenPeriod ?? monthOf(today);

  return (
    <div className="flex flex-col gap-6 pb-24">
      <header className="flex items-start gap-1">
        <Button variant="ghost" size="icon-lg" className="-ml-2 shrink-0" asChild>
          <Link to="/accounts" aria-label={t('account.back')}>
            <ArrowLeftIcon aria-hidden />
          </Link>
        </Button>
        <h1 className="min-w-0 flex-1 text-2xl font-semibold break-words">{account.name}</h1>
        <AccountMenu account={account} />
      </header>

      <CurrentBalance account={account} today={today} />

      <ExportButton account={account} />

      {/* Above all that it filters: the totals, whatever the kind, the chart and the transactions. */}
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
        <div className="flex flex-col gap-3 md:w-72">
          <KindFilter value={kind} onChange={setKind} />
          {tags.length > 0 && <TagFilter tags={tags} value={tagIds} onChange={setChosenTagIds} />}
        </div>
      </div>

      <PeriodTotals account={account} tagIds={tagIds} period={period} today={today} />

      <Card>
        <CardHeader>
          <CardTitle>
            <h2>{t(`chart.${chartView(filters)}.title`)}</h2>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <BalanceChart account={account} filters={filters} period={period} today={today} />
        </CardContent>
      </Card>

      <TransactionList account={account} filters={filters} period={period} today={today} />
      <AddTransactionMenu
        accountId={account.id}
        period={period}
        onAdded={(added) => {
          // What was just added must show.
          if (!matchesFilters(added, { kind, tagIds: [] })) {
            setKind('ALL');
          }
          if (!matchesTags(added, tagIds)) {
            setChosenTagIds([]);
          }
        }}
      />
    </div>
  );
}
