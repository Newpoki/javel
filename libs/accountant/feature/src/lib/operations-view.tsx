import type {
  AccountDetail,
  KindFilter as Kind,
  Period,
  TransactionMatch,
} from '@javel/accountant-utils';
import { useTranslation } from '@javel/shared-i18n';
import { Input } from '@javel/shared-ui/components/input';
import { SearchIcon } from 'lucide-react';

import { KindFilter } from './kind-filter.tsx';
import { TransactionList } from './transaction-list.tsx';

export type OperationsViewProps = {
  account: AccountDetail;
  /** What their labels are searched for. */
  search: string;
  onSearchChange: (search: string) => void;
  kind: Kind;
  onKindChange: (kind: Kind) => void;
  /** Only shows the transactions with any of these tags; all of them when empty. */
  tagIds: readonly string[];
  period: Period;
  today: string;
  /** A transaction just added, to scroll to and bring out. */
  added?: TransactionMatch | undefined;
};

/** The transactions of an account over a period, maybe of one kind or with some label only. */
export function OperationsView({
  search,
  onSearchChange,
  kind,
  onKindChange,
  tagIds,
  ...list
}: OperationsViewProps) {
  const { t } = useTranslation('accountant');

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="relative md:max-w-sm md:flex-1">
          <SearchIcon
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            type="search"
            className="h-10 pl-9"
            aria-label={t('search.label')}
            placeholder={t('search.placeholder')}
            value={search}
            onChange={(event) => {
              onSearchChange(event.target.value);
            }}
          />
        </div>
        <div className="md:w-72">
          <KindFilter value={kind} onChange={onKindChange} />
        </div>
      </div>
      <TransactionList filters={{ kind, tagIds }} search={search} {...list} />
    </div>
  );
}
