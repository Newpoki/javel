import {
  findAdded,
  isDebited,
  isUpcoming,
  isWithin,
  matchesFilters,
  matchesSearch,
  type AccountDetail,
  type Period,
  type Transaction,
  type TransactionFilters,
  type TransactionMatch,
} from '@javel/accountant-utils';
import { useLocale, useTranslation } from '@javel/shared-i18n';
import { Badge } from '@javel/shared-ui/components/badge';
import { Card } from '@javel/shared-ui/components/card';
import { Sheet } from '@javel/shared-ui/components/sheet';
import { dateOfDay, formatDay } from '@javel/shared-utils/days';
import { useEffect, useRef, useState, type ReactNode } from 'react';

import { reveal } from './reveal.ts';
import { TransactionForm } from './transaction-form.tsx';
import { TransactionSummary } from './transaction-summary.tsx';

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
  /** Only shows the transactions whose label holds it; all of them when empty. */
  search?: string;
  period: Period;
  today: string;
  /** A transaction just added: when it shows, the page scrolls to it and it stands out a moment. */
  added?: TransactionMatch | undefined;
};

/** The transactions of an account over a period, latest first; clicking one changes it. */
export function TransactionList({
  account,
  filters,
  search = '',
  period,
  today,
  added,
}: TransactionListProps) {
  const { t } = useTranslation('accountant');
  const { locale } = useLocale();
  const shown = account.transactions.filter(
    (transaction) =>
      isWithin(transaction.date, period) &&
      matchesFilters(transaction, filters) &&
      matchesSearch(transaction.label, search),
  );
  const days = groupByDay(shown);
  const addedId = added === undefined ? undefined : findAdded(shown, added)?.id;

  return (
    <section className="flex flex-col gap-4">
      {/* Its tab already names it. */}
      <h2 className="sr-only">{t('transactions.title')}</h2>
      {days.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">
          {search.trim() === ''
            ? t(
                filters.tagIds.length > 0
                  ? 'transactions.emptyTags'
                  : `transactions.empty.${filters.kind}`,
              )
            : t('search.empty', { search: search.trim() })}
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
                  <TransactionItem key={transaction.id} isAdded={transaction.id === addedId}>
                    <TransactionRow
                      accountId={account.id}
                      transaction={transaction}
                      period={period}
                      today={today}
                      shared={account.shared}
                    />
                  </TransactionItem>
                ))}
              </ul>
            </Card>
          </section>
        ))
      )}
    </section>
  );
}

/** A line of the list; when just added, the page scrolls to it, then it stands out a moment. */
function TransactionItem({ isAdded, children }: { isAdded: boolean; children: ReactNode }) {
  const item = useRef<HTMLLIElement>(null);
  const [isRevealed, setIsRevealed] = useState(false);

  useEffect(() => {
    if (!isAdded || item.current === null) {
      return undefined;
    }
    const stop = reveal(item.current, () => {
      setIsRevealed(true);
    });
    return () => {
      stop();
      setIsRevealed(false);
    };
  }, [isAdded]);

  return (
    <li ref={item} className={isRevealed ? 'animate-highlight' : undefined}>
      {children}
    </li>
  );
}

function TransactionRow({
  accountId,
  transaction,
  period,
  today,
  shared,
}: {
  accountId: string;
  transaction: Transaction;
  period: Period;
  today: string;
  /** Whether the account is shared with others: then each transaction tells who added it. */
  shared: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const author = shared ? transaction.createdBy : undefined;
  const summary = (
    <TransactionSummary
      transaction={transaction}
      debited={isDebited(transaction, today)}
      author={author}
    />
  );

  // What the account held when created never changes.
  if (transaction.opening) {
    return summary;
  }
  return (
    <>
      <button
        type="button"
        className="w-full text-left outline-none transition-colors hover:bg-muted/50 focus-visible:bg-muted"
        onClick={() => {
          setEditing(true);
        }}
      >
        {summary}
      </button>
      <Sheet open={editing} onOpenChange={setEditing}>
        <TransactionForm
          accountId={accountId}
          kind={transaction.kind}
          transaction={transaction}
          showAuthor={shared}
          period={period}
          onDone={() => {
            setEditing(false);
          }}
        />
      </Sheet>
    </>
  );
}
