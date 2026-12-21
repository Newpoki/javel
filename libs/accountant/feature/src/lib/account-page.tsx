import { useAccountantEvents, useTags } from '@javel/accountant-data';
import { getRouteApi, Link } from '@javel/accountant-router';
import {
  matchesFilters,
  matchesSearch,
  matchesTags,
  monthOf,
  PERIOD_PRESETS,
  presetPeriod,
  type KindFilter as Kind,
  type Period,
} from '@javel/accountant-utils';
import { useTranslation } from '@javel/shared-i18n';
import { Button } from '@javel/shared-ui/components/button';
import { DateRangePicker } from '@javel/shared-ui/components/date-range-picker';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@javel/shared-ui/components/tabs';
import { ArrowLeftIcon } from 'lucide-react';
import { useState } from 'react';

import { AccountDashboard } from './account-dashboard.tsx';
import { AccountMenu } from './account-menu.tsx';
import { AddTransactionMenu } from './add-transaction-menu.tsx';
import { CurrentBalance } from './current-balance.tsx';
import { OperationsView } from './operations-view.tsx';
import { TagFilter } from './tag-filter.tsx';
import { useOpenAccount } from './use-open-account.ts';
import { useToday } from './use-today.ts';

const route = getRouteApi('/_authenticated/accounts/$accountId');

const VIEWS = ['dashboard', 'operations'] as const;

/**
 * An account at a glance: what it holds, then over a period (the current month until another is
 * chosen) and maybe for some tags only, either its totals and charts or the detail of its
 * transactions.
 */
export function AccountPage() {
  const { t } = useTranslation('accountant');
  const { accountId } = route.useParams();
  const view = route.useSearch({ select: (search) => search.view ?? 'dashboard' });
  const navigate = route.useNavigate();
  const account = useOpenAccount(accountId);
  useAccountantEvents();
  const today = useToday();
  const [chosenPeriod, setChosenPeriod] = useState<Period>();
  const [kind, setKind] = useState<Kind>('ALL');
  const [search, setSearch] = useState('');
  const [chosenTagIds, setChosenTagIds] = useState<string[]>([]);
  const tags = useTags(accountId);
  // Without those deleted from another device.
  const tagIds = chosenTagIds.filter((tagId) => tags.some(({ id }) => id === tagId));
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

      {/* Above both views, which it filters. */}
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
        {tags.length > 0 && (
          <div className="md:w-72">
            <TagFilter tags={tags} value={tagIds} onChange={setChosenTagIds} />
          </div>
        )}
      </div>

      <Tabs
        value={view}
        onValueChange={(chosen) => {
          void navigate({
            // The dashboard needs nothing in the address.
            search: (previous) => ({
              ...previous,
              view: chosen === 'operations' ? chosen : undefined,
            }),
            replace: true,
          });
        }}
      >
        <TabsList aria-label={t('view.label')} className="sm:w-80">
          {VIEWS.map((option) => (
            <TabsTrigger key={option} value={option}>
              {t(`view.${option}`)}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value="dashboard">
          <AccountDashboard
            account={account}
            tags={tags}
            tagIds={tagIds}
            period={period}
            today={today}
          />
        </TabsContent>
        <TabsContent value="operations">
          <OperationsView
            account={account}
            search={search}
            onSearchChange={setSearch}
            kind={kind}
            onKindChange={setKind}
            tagIds={tagIds}
            period={period}
            today={today}
          />
        </TabsContent>
      </Tabs>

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
          if (!matchesSearch(added.label, search)) {
            setSearch('');
          }
        }}
      />
    </div>
  );
}
