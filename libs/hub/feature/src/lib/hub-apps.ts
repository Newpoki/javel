import { APP_IDS } from '@javel/shared-navigation';

import type { HubAppId } from './app-icon.tsx';

/** The applications the hub leads to: every one but the hub itself. */
export const HUB_APPS = APP_IDS.filter((id): id is HubAppId => id !== 'hub');
