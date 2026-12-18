import { useTranslation } from '@javel/shared-i18n';
import { Progress } from '@javel/shared-ui/components/progress';
import { cn } from '@javel/shared-utils';

export type ListProgressBarProps = {
  /** Products of the list already in the cart. */
  checked: number;
  /** Products of the list, in the cart or not. */
  total: number;
  className?: string;
};

/** How far the shopping of a list went: a bar filled as products get checked. */
export function ListProgressBar({ checked, total, className }: ListProgressBarProps) {
  const { t } = useTranslation('groceries');

  return (
    <Progress
      className={cn('h-1.5', className)}
      value={total === 0 ? 0 : (checked / total) * 100}
      aria-label={t('lists.progress.label')}
      aria-valuetext={t('lists.progress.value', { checked, total })}
    />
  );
}

/**
 * Keeps the bar of a list's page right below the top bar of the application (`h-14`), across
 * the screen, however far the page is scrolled. On phones it follows the top bar, which
 * scrolls away: alone, it stays at the very top.
 */
export const PINNED_BAR_CLASS =
  'fixed inset-x-0 top-14 z-40 rounded-none max-md:translate-y-[var(--app-header-offset,0px)]';
