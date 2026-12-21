import { useAccountantEvents, useActivity } from '@javel/accountant-data';
import { getRouteApi, Link } from '@javel/accountant-router';
import {
  formatCents,
  groupActivity,
  type ActivityChange,
  type ActivityEntry,
  type ActivityPerson,
  type RecurrenceChanges,
  type TransactionChanges,
  type TransactionSnapshot,
} from '@javel/accountant-utils';
import { UserAvatar } from '@javel/auth-feature';
import { useLocale, useTranslation } from '@javel/shared-i18n';
import { Button } from '@javel/shared-ui/components/button';
import { Card, CardDescription, CardHeader, CardTitle } from '@javel/shared-ui/components/card';
import { Skeleton } from '@javel/shared-ui/components/skeleton';
import { Timeline, TimelineItem } from '@javel/shared-ui/components/timeline';
import { useOnVisible } from '@javel/shared-ui/hooks/use-on-visible';
import { cn } from '@javel/shared-utils';
import { dateOfDay, formatDay, formatShortDay } from '@javel/shared-utils/days';
import {
  ArrowLeftIcon,
  CircleStopIcon,
  HistoryIcon,
  LogOutIcon,
  PencilIcon,
  PlusIcon,
  SheetIcon,
  Trash2Icon,
  UserMinusIcon,
  UserPlusIcon,
  type LucideIcon,
} from 'lucide-react';

import { monthName } from './repeat-field.tsx';
import { useOpenAccount } from './use-open-account.ts';

const route = getRouteApi('/_authenticated/accounts/$accountId_/history');

/** The colour of an action, by what it did. */
const TONES = {
  added: 'bg-pastel-green',
  changed: 'bg-pastel-blue',
  deleted: 'bg-pastel-red',
  sharing: 'bg-pastel-purple',
} as const;

/** How an action reads: its icon, its sentence, what it was about and what changed. */
type Line = {
  tone: keyof typeof TONES;
  Icon: LucideIcon;
  action: string;
  subject?: string;
  amount?: number;
  details?: string[];
};

/** Who did what to an account and when: a timeline going back in time, loaded as one scrolls. */
export function HistoryPage() {
  const { t } = useTranslation('accountant');
  const { locale } = useLocale();
  const { accountId } = route.useParams();
  const account = useOpenAccount(accountId);
  useAccountantEvents();
  const { data, fetchNextPage, hasNextPage, isFetchingNextPage } = useActivity(accountId);
  // Grouped all together: a day may go over two pages.
  const days = groupActivity(data.pages.flatMap((page) => page.items));
  const endOfHistory = useOnVisible(
    () => {
      void fetchNextPage();
    },
    { enabled: hasNextPage && !isFetchingNextPage },
  );

  return (
    <div className="flex flex-col gap-8 pb-24">
      <header className="flex items-start gap-1">
        <Button variant="ghost" size="icon-lg" className="-ml-2 shrink-0" asChild>
          <Link
            to="/accounts/$accountId"
            params={{ accountId }}
            aria-label={t('history.back', { name: account.name })}
          >
            <ArrowLeftIcon aria-hidden />
          </Link>
        </Button>
        <div className="flex min-w-0 flex-1 flex-col">
          <h1 className="text-2xl font-semibold">{t('history.title')}</h1>
          <p className="text-sm break-words text-muted-foreground">{account.name}</p>
        </div>
      </header>

      {days.length === 0 ? (
        <Card className="items-center text-center">
          <HistoryIcon className="size-10 text-muted-foreground" aria-hidden />
          <CardHeader className="w-full">
            <CardTitle>
              <h2>{t('history.empty.title')}</h2>
            </CardTitle>
            <CardDescription>{t('history.empty.description')}</CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <Timeline>
          {days.map(({ day, people }) => (
            <TimelineItem key={day} dotClassName="top-1.5" className="flex flex-col gap-3">
              <h2 className="font-medium first-letter:uppercase">
                <time dateTime={day}>{formatDay(dateOfDay(day), locale)}</time>
              </h2>
              {/* Not drawn far from the screen, the history being long. The room around the cards
                  is for their shadow, cut otherwise. */}
              <div className="-m-2 flex flex-col gap-3 p-2 [contain-intrinsic-size:auto_10rem] [content-visibility:auto]">
                {people.map((person) => (
                  <PersonCard key={person.key} person={person.person} entries={person.entries} />
                ))}
              </div>
            </TimelineItem>
          ))}
          {isFetchingNextPage && (
            <TimelineItem dotClassName="top-1.5" aria-hidden>
              <HistoryDaySkeleton />
            </TimelineItem>
          )}
        </Timeline>
      )}
      <div ref={endOfHistory} aria-hidden />
    </div>
  );
}

/** What a person did to the account in a day, next to their avatar. */
function PersonCard({ person, entries }: Omit<ActivityPerson, 'key'>) {
  const { t } = useTranslation('accountant');
  const name = person?.name ?? t('author.deleted');
  const [firstName] = name.split(' ');

  return (
    <Card className="flex-row gap-4 px-4 shadow-sm">
      <div className="flex w-14 shrink-0 flex-col items-center gap-1">
        <UserAvatar user={{ name, image: person?.image ?? null }} size="lg" />
        <span className="w-full truncate text-center text-xs text-muted-foreground" title={name}>
          {person === null ? name : firstName}
        </span>
      </div>
      <ul className="flex min-w-0 flex-1 flex-col gap-3">
        {entries.map((entry) => (
          <EntryItem key={entry.id} entry={entry} />
        ))}
      </ul>
    </Card>
  );
}

/** One action: its icon, its sentence, what changed, and its time. */
function EntryItem({ entry }: { entry: ActivityEntry }) {
  const { t } = useTranslation('accountant');
  const { locale } = useLocale();
  const { tone, Icon, action, subject, amount, details = [] } = lineOf(entry.change, t, locale);
  const time = new Date(entry.createdAt);

  return (
    <li className="flex items-start gap-2">
      <span
        className={cn(
          'mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full text-pastel-foreground',
          TONES[tone],
        )}
      >
        <Icon className="size-3" aria-hidden />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <p className="break-words">
          {action}
          {subject !== undefined && (
            <>
              {' '}
              <strong className="font-semibold">{subject}</strong>
            </>
          )}
          {amount !== undefined && (
            <span className="text-muted-foreground tabular-nums">
              {' · '}
              {formatCents(amount, locale)}
            </span>
          )}
        </p>
        {details.length > 0 && (
          <ul className="flex flex-col text-sm break-words text-muted-foreground">
            {details.map((detail) => (
              <li key={detail}>{detail}</li>
            ))}
          </ul>
        )}
      </div>
      <time
        dateTime={entry.createdAt}
        className="mt-0.5 shrink-0 text-xs text-muted-foreground tabular-nums"
      >
        {formatTime(time, locale)}
      </time>
    </li>
  );
}

/** The time of an action, e.g. "14:32". */
function formatTime(time: Date, locale: string): string {
  return new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' }).format(time);
}

type Translate = ReturnType<typeof useTranslation<'accountant'>>['t'];
type Verb = 'added' | 'changed' | 'deleted';

/** The sentence of an action on a transaction, which tells a transfer from the rest. */
function transactionAction(t: Translate, verb: Verb, transaction: TransactionSnapshot) {
  return transaction.transferAccount === null
    ? t(`history.transaction.${verb}.${transaction.kind}`)
    : t(`history.transfer.${verb}`);
}

/** Where the money of a transfer went, or came from; nothing for any other transaction. */
function transferLines(t: Translate, transaction: TransactionSnapshot): string[] {
  return transaction.transferAccount === null
    ? []
    : [t(`history.transfer.${transaction.kind}`, { account: transaction.transferAccount })];
}

/** What changed in a transaction or a recurrence, a line each. */
function changeLines(
  t: Translate,
  locale: string,
  changes: TransactionChanges | RecurrenceChanges,
): string[] {
  const money = (cents: number) => formatCents(cents, locale);
  const lines: string[] = [];
  const add = (
    key: 'kind' | 'label' | 'incomeLabel' | 'amount' | 'date' | 'day' | 'lastMonth',
    from: string,
    to: string,
  ) => {
    lines.push(t(`history.changes.${key}`, { from, to }));
  };
  if ('kind' in changes && changes.kind !== undefined) {
    add('kind', t(`history.kinds.${changes.kind.from}`), t(`history.kinds.${changes.kind.to}`));
  }
  if (changes.label !== undefined) {
    add('label', changes.label.from, changes.label.to);
  }
  if ('incomeLabel' in changes && changes.incomeLabel !== undefined) {
    add('incomeLabel', changes.incomeLabel.from ?? '', changes.incomeLabel.to ?? '');
  }
  if (changes.amount !== undefined) {
    add('amount', money(changes.amount.from), money(changes.amount.to));
  }
  if ('date' in changes && changes.date !== undefined) {
    const day = (value: string) => formatShortDay(dateOfDay(value), locale);
    add('date', day(changes.date.from), day(changes.date.to));
  }
  if ('day' in changes && changes.day !== undefined) {
    add('day', String(changes.day.from), String(changes.day.to));
  }
  if ('lastMonth' in changes && changes.lastMonth !== undefined) {
    const end = (month: string | null) =>
      month === null ? t('history.changes.never') : monthName(month, locale);
    add('lastMonth', end(changes.lastMonth.from), end(changes.lastMonth.to));
  }
  for (const tag of changes.tagsAdded) {
    lines.push(t('history.changes.tagAdded', { tag }));
  }
  for (const tag of changes.tagsRemoved) {
    lines.push(t('history.changes.tagRemoved', { tag }));
  }
  return lines;
}

/** How an entry of the history reads. */
function lineOf(change: ActivityChange, t: Translate, locale: string): Line {
  if (change.kind === 'ACCOUNT_CREATED') {
    return {
      tone: 'added',
      Icon: PlusIcon,
      action: t('history.account.created'),
      subject: change.name,
    };
  }
  if (change.kind === 'ACCOUNT_CHANGED') {
    const details = [];
    if (change.name !== undefined) {
      details.push(t('history.changes.name', change.name));
    }
    if (change.initialBalance !== undefined) {
      details.push(
        t('history.changes.initialBalance', {
          from: formatCents(change.initialBalance.from, locale),
          to: formatCents(change.initialBalance.to, locale),
        }),
      );
    }
    return { tone: 'changed', Icon: PencilIcon, action: t('history.account.changed'), details };
  }
  if (change.kind === 'ACCOUNT_EXPORTED') {
    return {
      tone: 'changed',
      Icon: SheetIcon,
      action: t('history.account.exported'),
      details: [change.months.map((month) => monthName(month, locale)).join(', ')],
    };
  }
  if (change.kind === 'TRANSACTION_ADDED' || change.kind === 'TRANSACTION_DELETED') {
    const { transaction } = change;
    const added = change.kind === 'TRANSACTION_ADDED';
    return {
      tone: added ? 'added' : 'deleted',
      Icon: added ? PlusIcon : Trash2Icon,
      action: transactionAction(t, added ? 'added' : 'deleted', transaction),
      subject: transaction.label,
      amount: transaction.amount,
      details: transferLines(t, transaction),
    };
  }
  if (change.kind === 'TRANSACTION_CHANGED') {
    return {
      tone: 'changed',
      Icon: PencilIcon,
      action: transactionAction(t, 'changed', change.transaction),
      subject: change.transaction.label,
      details: [...transferLines(t, change.transaction), ...changeLines(t, locale, change.changes)],
    };
  }
  if (change.kind === 'RECURRENCE_CREATED') {
    return {
      tone: 'added',
      Icon: PlusIcon,
      action: t('history.recurrence.created'),
      subject: change.recurrence.label,
      amount: change.recurrence.amount,
      details: [t('recurrences.every', { day: change.recurrence.day })],
    };
  }
  if (change.kind === 'RECURRENCE_CHANGED') {
    return {
      tone: 'changed',
      Icon: PencilIcon,
      action: t('history.recurrence.changed'),
      subject: change.recurrence.label,
      details: changeLines(t, locale, change.changes),
    };
  }
  if (change.kind === 'RECURRENCE_STOPPED') {
    return {
      tone: 'deleted',
      Icon: CircleStopIcon,
      action: t('history.recurrence.stopped'),
      subject: change.recurrence.label,
      amount: change.recurrence.amount,
    };
  }
  if (change.kind === 'TAG_CREATED') {
    return {
      tone: 'added',
      Icon: PlusIcon,
      action: t('history.tag.created'),
      subject: change.tag.name,
    };
  }
  if (change.kind === 'TAG_CHANGED') {
    const details = [];
    if (change.previous.name !== change.tag.name) {
      details.push(t('history.changes.name', { from: change.previous.name, to: change.tag.name }));
    }
    if (change.previous.color !== change.tag.color) {
      details.push(t('history.changes.color'));
    }
    return {
      tone: 'changed',
      Icon: PencilIcon,
      action: t('history.tag.changed'),
      subject: change.tag.name,
      details,
    };
  }
  if (change.kind === 'TAG_DELETED') {
    return {
      tone: 'deleted',
      Icon: Trash2Icon,
      action: t('history.tag.deleted'),
      subject: change.tag.name,
    };
  }
  if (change.kind === 'MEMBER_INVITED' || change.kind === 'MEMBER_REMOVED') {
    const invited = change.kind === 'MEMBER_INVITED';
    const { person, email } = change.member;
    return {
      tone: 'sharing',
      Icon: invited ? UserPlusIcon : UserMinusIcon,
      action: t(invited ? 'history.member.invited' : 'history.member.removed'),
      subject: person?.name ?? email ?? t('history.member.someone'),
    };
  }
  return { tone: 'sharing', Icon: LogOutIcon, action: t('history.member.left') };
}

/** Placeholder of a day of the history. */
export function HistoryDaySkeleton() {
  return (
    <div className="flex flex-col gap-3">
      <Skeleton className="h-6 w-44" />
      <Skeleton className="h-32 w-full rounded-xl" />
    </div>
  );
}
