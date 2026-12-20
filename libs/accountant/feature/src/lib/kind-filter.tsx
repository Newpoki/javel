import { TRANSACTION_FILTERS, type TransactionFilter } from '@javel/accountant-utils';
import { useTranslation } from '@javel/shared-i18n';
import { Button } from '@javel/shared-ui/components/button';
import { cn } from '@javel/shared-utils';

export type KindFilterProps = {
  value: TransactionFilter;
  onChange: (filter: TransactionFilter) => void;
};

/** Chooses between every transaction, the incomes only and the expenses only. */
export function KindFilter({ value, onChange }: KindFilterProps) {
  const { t } = useTranslation('accountant');

  return (
    <div
      role="group"
      aria-label={t('filter.label')}
      className="grid h-10 grid-cols-3 gap-1 rounded-lg bg-muted p-1"
    >
      {TRANSACTION_FILTERS.map((filter) => (
        <Button
          key={filter}
          type="button"
          variant="ghost"
          aria-pressed={filter === value}
          className={cn(
            'h-full rounded-md',
            filter === value
              ? 'bg-background shadow-sm hover:bg-background dark:hover:bg-background'
              : 'text-muted-foreground',
          )}
          onClick={() => {
            onChange(filter);
          }}
        >
          {t(`filter.${filter}`)}
        </Button>
      ))}
    </div>
  );
}
