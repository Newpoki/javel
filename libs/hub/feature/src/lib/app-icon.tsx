import type { AppId } from '@javel/shared-navigation';
import { cn } from '@javel/shared-utils';

import accountantIcon from '../assets/accountant.png';
import groceriesIcon from '../assets/groceries.png';
import portfolioIcon from '../assets/portfolio.png';
import tidyIcon from '../assets/tidy.png';

/** The applications the hub leads to: every one but the hub itself. */
export type HubAppId = Exclude<AppId, 'hub'>;

/** Image of each application, the same as its favicon. */
const APP_ICONS: Record<HubAppId, string> = {
  groceries: groceriesIcon,
  portfolio: portfolioIcon,
  accountant: accountantIcon,
  tidy: tidyIcon,
};

/** The icon of an application, decorative: its name is next to it. */
export function AppIcon({ id, className }: { id: HubAppId; className?: string }) {
  return <img src={APP_ICONS[id]} alt="" className={cn('size-8 rounded-[22%]', className)} />;
}
