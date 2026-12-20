import {
  formatCents,
  isUpcoming,
  isWithin,
  matchesFilters,
  signedAmount,
  type AccountDetail,
  type Period,
  type Transaction,
  type TransactionFilters,
} from '@javel/accountant-utils';
import { useLocale, useTranslation } from '@javel/shared-i18n';
import { Badge } from '@javel/shared-ui/components/badge';
import { Card } from '@javel/shared-ui/components/card';
import { Sheet } from '@javel/shared-ui/components/sheet';
import { Skeleton } from '@javel/shared-ui/components/skeleton';
import { dateOfDay, formatDay } from '@javel/shared-utils/days';
import { useState } from 'react';

import { TagChip } from './tag-chip.tsx';
import { TransactionForm } from './transaction-form.tsx';
import { TransactionIcon } from './transaction-icon.tsx';

/** Groups transactions, already sorted, by day. */
function groupByDay(transactions: readonly Transaction[]) {
  const days: { day: string; transactions: Transaction[] }[] = [];
  for (const transaction of transactions) {
    const last = days.at(-1);
    if (last?.day === transaction.date) {
      last.transactions.push(transaction);
    } else {
      days.push({ day: transaction.date, transactions: [transaction] });
    }
  }
  return days;
}

export type TransactionListProps = {
  account: AccountDetail;
  filters: TransactionFilters;
  period: Period;
  today: string;
};

/** The transactions of an account over a period, latest first; clicking one changes it. */
export function TransactionList({ account, filters, period, today }: TransactionListProps) {
  const { t } = useTranslation('accountant');
  const { locale } = useLocale();
  const days = groupByDay(
    account.transactions.filter(
      (transaction) => isWithin(transaction.date, period) && matchesFilters(transaction, filters),
    ),
  );

  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-lg font-semibold">{t('transactions.title')}</h2>
      {days.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">
          {t(
            filters.tagIds.length > 0
              ? 'transactions.emptyTags'
              : `transactions.empty.${filters.kind}`,
          )}
        </p>
      ) : (
        days.map(({ day, transactions }) => (
          <section key={day} className="flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-medium text-muted-foreground first-letter:uppercase">
                <time dateTime={day}>{formatDay(dateOfDay(day), locale)}</time>
              </h3>
              {isUpcoming({ date: day }, today) && (
                <Badge variant="secondary">{t('transactions.upcoming')}</Badge>
              )}
            </div>
            <Card className="gap-0 py-0">
              <ul className="divide-y">
                {transactions.map((transaction) => (
                  <li key={transaction.id}>
                    <TransactionRow
                      accountId={account.id}
                      transaction={transaction}
                      period={period}
                    />
                  </li>
                ))}
              </ul>
            </Card>
          </section>
        ))
      )}
    </section>
  );
}

function TransactionRow({
  accountId,
  transaction,
  period,
}: {
  accountId: string;
  transaction: Transaction;
  period: Period;
}) {
  const { locale } = useLocale();
  const [editing, setEditing] = useState(false);
  const amount = formatCents(signedAmount(transaction), locale, { signDisplay: 'always' });

  return (
    <>
      <button
        type="button"
        className="flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left outline-none transition-colors hover:bg-muted/50 focus-visible:bg-muted"
        onClick={() => {
          setEditing(true);
        }}
      >
        <TransactionIcon kind={transaction.kind} />
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="text-sm font-medium break-words">{transaction.label}</span>
          {transaction.tags.length > 0 && (
            <span className="flex flex-wrap gap-1">
              {transaction.tags.map((tag) => (
                <TagChip key={tag.id} tag={tag} />
              ))}
            </span>
          )}
        </span>
        <span className="shrink-0 text-sm font-medium tabular-nums">{amount}</span>
      </button>
      <Sheet open={editing} onOpenChange={setEditing}>
        <TransactionForm
          accountId={accountId}
          kind={transaction.kind}
          transaction={transaction}
          period={period}
          onDone={() => {
            setEditing(false);
          }}
        />
      </Sheet>
    </>
  );
}

const ROWS = ['first', 'second', 'third'] as const;

/** Placeholder of {@link TransactionList}. */
export function TransactionListSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      <Skeleton className="h-7 w-28" />
      <div className="flex flex-col gap-2">
        <Skeleton className="h-5 w-40" />
        <Card className="gap-0 divide-y py-0">
          {ROWS.map((row) => (
            <div key={row} className="flex min-h-14 items-center gap-3 px-4 py-2">
              <Skeleton className="size-8 rounded-full" />
              <div className="flex-1">
                <Skeleton className="h-5 w-32" />
              </div>
              <Skeleton className="h-5 w-16" />
            </div>
          ))}
        </Card>
      </div>
    </div>
  );
}
