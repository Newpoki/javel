import type { LucideIcon } from 'lucide-react';
import {
  BriefcaseIcon,
  LayoutGridIcon,
  ShoppingBasketIcon,
  CalculatorIcon,
  SparklesIcon,
} from 'lucide-react';

/** The applications, each served from its own (sub)domain. */
export const APP_IDS = ['hub', 'groceries', 'portfolio', 'accountant', 'tidy'] as const;

export type AppId = (typeof APP_IDS)[number];

/** Ports of the development servers, used when no URL is configured. */
const DEV_PORTS: Record<AppId, number> = {
  hub: 4200,
  groceries: 4201,
  portfolio: 4202,
  accountant: 4203,
  tidy: 4204,
};

/** Origins configured in the root .env (`WEB_ORIGIN_*`), shared with the API; see `.env.example`. */
const CONFIGURED_URLS: Record<AppId, string | undefined> = {
  hub: import.meta.env.WEB_ORIGIN_HUB,
  groceries: import.meta.env.WEB_ORIGIN_GROCERIES,
  portfolio: import.meta.env.WEB_ORIGIN_PORTFOLIO,
  accountant: import.meta.env.WEB_ORIGIN_ACCOUNTANT,
  tidy: import.meta.env.WEB_ORIGIN_TIDY,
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
  accountant: CalculatorIcon,
  tidy: SparklesIcon,
};
