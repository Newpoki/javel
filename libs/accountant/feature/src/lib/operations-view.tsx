import type { AccountDetail, KindFilter as Kind, Period } from '@javel/accountant-utils';

import { KindFilter } from './kind-filter.tsx';
import { TransactionList } from './transaction-list.tsx';

export type OperationsViewProps = {
  account: AccountDetail;
  kind: Kind;
  onKindChange: (kind: Kind) => void;
  /** Only shows the transactions with any of these tags; all of them when empty. */
  tagIds: readonly string[];
  period: Period;
  today: string;
};

/** The transactions of an account over a period, maybe of one kind only. */
export function OperationsView({ kind, onKindChange, tagIds, ...list }: OperationsViewProps) {
  return (
    <div className="flex flex-col gap-4">
      <div className="md:w-72 md:self-end">
        <KindFilter value={kind} onChange={onKindChange} />
      </div>
      <TransactionList filters={{ kind, tagIds }} {...list} />
    </div>
  );
}
