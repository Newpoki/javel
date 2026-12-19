import type { AppId } from '@javel/shared-navigation';
import { cn } from '@javel/shared-utils';
import { CalculatorIcon, type LucideIcon } from 'lucide-react';

import groceriesIcon from '../assets/groceries.png';
import portfolioIcon from '../assets/portfolio.png';
import tidyIcon from '../assets/tidy.png';

/** The applications the hub leads to: every one but the hub itself. */
export type HubAppId = Exclude<AppId, 'hub'>;

/** Image of each application, the same as its favicon, or an icon for those without one. */
const APP_ICONS: Record<HubAppId, string | LucideIcon> = {
  groceries: groceriesIcon,
  portfolio: portfolioIcon,
  accountant: CalculatorIcon,
  tidy: tidyIcon,
};

/** The icon of an application, decorative: its name is next to it. */
export function AppIcon({ id, className }: { id: HubAppId; className?: string }) {
  const Icon = APP_ICONS[id];

  return typeof Icon === 'string' ? (
    <img src={Icon} alt="" className={cn('size-8 rounded-[22%]', className)} />
  ) : (
    <Icon className={cn('size-8 text-primary', className)} aria-hidden />
  );
}
