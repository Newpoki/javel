import { Trans, useTranslation } from '@javel/shared-i18n';
import {
  EllipsisIcon,
  EllipsisVerticalIcon,
  ShareIcon,
  SquarePlusIcon,
  TextAlignStartIcon,
  type LucideIcon,
} from 'lucide-react';
import { useState, useSyncExternalStore } from 'react';

import {
  canOfferInstall,
  findInstallMethod,
  hasInstallPrompt,
  neverOfferInstall,
  openInstallPrompt,
  snoozeInstall,
  subscribeToInstallPrompt,
  type InstallMethod,
} from '../lib/install-app.ts';
import { FITTED_DRAWER_CLASS } from '../lib/tall-drawer.ts';
import { Button } from './button.tsx';
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogDescription,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
} from './responsive-dialog.tsx';

/**
 * Names of the buttons to tap, as the phone shows them: in its own language, whatever that of
 * the application.
 */
const SYSTEM_LABELS = {
  en: {
    share: 'Share',
    more: 'More…',
    addToHomeScreen: 'Add to Home Screen',
    androidAddToHomeScreen: 'Add to Home screen',
    add: 'Add',
  },
  fr: {
    share: 'Partager',
    more: 'Plus…',
    addToHomeScreen: 'Sur l’écran d’accueil',
    androidAddToHomeScreen: 'Ajouter à l’écran d’accueil',
    add: 'Ajouter',
  },
} as const;

type Step = {
  icon?: LucideIcon;
  /** Name of the button to tap; without it, the button is an icon found in `place`. */
  label?: string;
  place?: 'addressBar' | 'toolbar' | 'browserMenu';
};

/** What to tap, in order, to install the application by hand. */
function installSteps(method: Exclude<InstallMethod, 'prompt'>): Step[] {
  const labels = SYSTEM_LABELS[navigator.language.startsWith('fr') ? 'fr' : 'en'];
  const share = { icon: ShareIcon, label: labels.share };
  const more = { label: labels.more };
  const add = [{ icon: SquarePlusIcon, label: labels.addToHomeScreen }, { label: labels.add }];

  const steps: Record<typeof method, Step[]> = {
    'safari-page-menu': [{ icon: TextAlignStartIcon, place: 'addressBar' }, share, more, ...add],
    'safari-more-menu': [{ icon: EllipsisIcon, place: 'addressBar' }, share, more, ...add],
    'safari-toolbar': [{ icon: ShareIcon, place: 'toolbar' }, ...add],
    'chrome-ios': [{ icon: ShareIcon, place: 'addressBar' }, more, ...add],
    'firefox-android': [
      { icon: EllipsisVerticalIcon, place: 'browserMenu' },
      { label: labels.androidAddToHomeScreen },
      { label: labels.add },
    ],
  };
  return steps[method];
}

export type InstallDrawerProps = {
  /** Identifies the application, as given to `captureInstallPrompt`. */
  app: string;
  /** Name of the application, as its manifest gives it to the home screen. */
  name: string;
};

/**
 * Offers, on phones, to put the application on the home screen, unless it is there or the user
 * put it off lately: with the browser's own dialog where there is one, else with the steps to
 * follow. Closing the drawer in any way puts the installation off. The application serves its
 * icon as `/favicon-192.png`.
 */
export function InstallDrawer({ app, name }: InstallDrawerProps) {
  const { t } = useTranslation('common');
  const promptAvailable = useSyncExternalStore(subscribeToInstallPrompt, hasInstallPrompt);
  const [offered] = useState(() => canOfferInstall(app));
  const [closed, setClosed] = useState(false);
  const [installing, setInstalling] = useState(false);
  const method = findInstallMethod(navigator.userAgent, promptAvailable);

  if (!offered || (method === undefined && !closed && !installing)) {
    return null;
  }

  const later = () => {
    snoozeInstall(app);
    setClosed(true);
  };
  const installed = () => {
    neverOfferInstall(app);
    setClosed(true);
  };
  const install = async () => {
    setInstalling(true);
    if (await openInstallPrompt().catch(() => false)) {
      installed();
    } else {
      later();
    }
  };

  return (
    <ResponsiveDialog
      open={!closed}
      onOpenChange={(open) => {
        if (!open) {
          later();
        }
      }}
    >
      <ResponsiveDialogContent
        drawerClassName={FITTED_DRAWER_CLASS}
        dialogClassName="max-h-[85dvh] overflow-hidden p-0"
      >
        <div className="mx-auto flex min-h-0 w-full max-w-md flex-col gap-5 overflow-y-auto p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          <ResponsiveDialogHeader className="gap-4 p-0 text-left!">
            <div className="flex items-center gap-3">
              {/* The icon the home screen will show, served by the application. */}
              <img
                src="/favicon-192.png"
                alt=""
                className="size-12 shrink-0 rounded-[22%] ring-1 ring-foreground/15"
              />
              <ResponsiveDialogTitle className="text-xl font-semibold">
                {t('install.title', { name })}
              </ResponsiveDialogTitle>
            </div>
            <ResponsiveDialogDescription className="text-base">
              {t('install.description', { name })}
            </ResponsiveDialogDescription>
          </ResponsiveDialogHeader>

          {method === 'prompt' || method === undefined ? (
            <Button
              size="lg"
              className="w-full"
              disabled={installing}
              onClick={() => {
                void install();
              }}
            >
              {t('install.install')}
            </Button>
          ) : (
            <InstallSteps method={method} name={name} />
          )}

          <div className="flex flex-col gap-1">
            <Button variant="outline" size="lg" className="w-full" onClick={later}>
              {t('install.later')}
            </Button>
            {/* These browsers do not tell whether the application is installed. */}
            {method !== 'prompt' && method !== undefined && (
              <Button
                variant="ghost"
                size="lg"
                className="w-full text-muted-foreground"
                onClick={installed}
              >
                {t('install.alreadyInstalled')}
              </Button>
            )}
          </div>
        </div>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}

function InstallSteps({
  method,
  name,
}: {
  method: Exclude<InstallMethod, 'prompt'>;
  name: string;
}) {
  const { t } = useTranslation('common');

  return (
    <div className="flex flex-col gap-4">
      <ol className="flex flex-col gap-3">
        {installSteps(method).map((step, index) => (
          <li key={step.label ?? step.place} className="flex items-center gap-3 text-base">
            <span
              className="flex size-7 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-semibold"
              aria-hidden
            >
              {index + 1}
            </span>
            <span className="min-w-0">
              <StepText {...step} />
            </span>
          </li>
        ))}
      </ol>
      <p className="text-sm text-muted-foreground">{t('install.signInAgain', { name })}</p>
    </div>
  );
}

function StepText({ icon: Icon, label, place }: Step) {
  const { t } = useTranslation('common');
  const icon =
    Icon === undefined ? (
      <span />
    ) : (
      <Icon className="mx-0.5 inline size-5 align-text-bottom" aria-hidden />
    );

  return place === undefined ? (
    <Trans
      t={t}
      i18nKey={Icon === undefined ? 'install.tapLabel' : 'install.tapIconLabel'}
      values={{ label }}
      components={{ icon, strong: <strong className="font-semibold" /> }}
    />
  ) : (
    <Trans t={t} i18nKey={`install.places.${place}`} components={{ icon }} />
  );
}
