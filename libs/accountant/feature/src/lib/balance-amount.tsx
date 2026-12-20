import { formatCents } from '@javel/accountant-utils';
import { useLocale } from '@javel/shared-i18n';
import { cn } from '@javel/shared-utils';

/** What an account holds; overdrawn, its minus sign comes with a colour. */
export function BalanceAmount({ cents, className }: { cents: number; className?: string }) {
  const { locale } = useLocale();

  return (
    <span className={cn('tabular-nums', cents < 0 && 'text-destructive', className)}>
      {formatCents(cents, locale)}
    </span>
  );
}
