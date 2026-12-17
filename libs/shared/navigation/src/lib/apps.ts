import type { LucideIcon } from 'lucide-react';
import { BriefcaseIcon, LayoutGridIcon, ShoppingBasketIcon, SwordsIcon } from 'lucide-react';

/** The applications, each served from its own (sub)domain. */
export const APP_IDS = ['hub', 'groceries', 'portfolio', 'swCode'] as const;

export type AppId = (typeof APP_IDS)[number];

/** Ports of the development servers, used when no URL is configured. */
const DEV_PORTS: Record<AppId, number> = {
  hub: 4200,
  groceries: 4201,
  portfolio: 4202,
  swCode: 4203,
};

/** URLs configured at build time (`VITE_*_URL`); see `.env.example`. */
const CONFIGURED_URLS: Record<AppId, string | undefined> = {
  hub: import.meta.env.VITE_HUB_URL,
  groceries: import.meta.env.VITE_GROCERIES_URL,
  portfolio: import.meta.env.VITE_PORTFOLIO_URL,
  swCode: import.meta.env.VITE_SW_CODE_URL,
};

/** Public URL of an application, e.g. `https://groceries.example.com`. */
export function appUrl(id: AppId): string {
  const configured = CONFIGURED_URLS[id];
  return configured === undefined || configured === ''
    ? `http://localhost:${String(DEV_PORTS[id])}`
    : configured;
}

/** Icon of each application, shared by the navigation and the hub. */
export const APP_ICONS: Record<AppId, LucideIcon> = {
  hub: LayoutGridIcon,
  groceries: ShoppingBasketIcon,
  portfolio: BriefcaseIcon,
  swCode: SwordsIcon,
};
