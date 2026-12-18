import { Trans, useTranslation } from '@javel/shared-i18n';
import { DescriptionItem, DescriptionList } from '@javel/shared-ui/components/description-list';

import { GuitarVideo } from './guitar-video.tsx';

/** Tools of the "dream stack"; their names are the same in every language. */
const STACK = [
  { key: 'library', tools: 'React' },
  { key: 'userInterface', tools: 'Tailwind CSS / shadcn' },
  { key: 'dataFetching', tools: 'TanStack Query' },
  { key: 'stateManagement', tools: 'Jotai' },
  { key: 'dates', tools: 'Day.js' },
  { key: 'unitTests', tools: 'Vitest' },
  { key: 'integrationTests', tools: 'React Testing Library' },
] as const;

const MEDIA_CLASS = 'aspect-4/5 w-full rounded-xl object-cover';

/** The about page of the portfolio: its owner, their journey and their favourite tools. */
export function AboutPage() {
  const { t } = useTranslation('portfolioAbout');

  return (
    <article className="flex flex-col gap-12">
      <header className="flex flex-col gap-6">
        <h1 className="text-3xl font-semibold tracking-tight md:text-5xl">{t('heading')}</h1>
        <p className="max-w-2xl text-lg text-muted-foreground">{t('intro')}</p>
        <img
          src="/about/me.webp"
          alt={t('portraitAlt')}
          width={1920}
          height={1080}
          className="w-full rounded-xl object-cover"
        />
      </header>

      <div className="mx-auto flex w-full max-w-2xl flex-col gap-10">
        <section className="flex flex-col gap-3">
          <h2 className="text-2xl font-semibold">{t('whoAmI.title')}</h2>
          <p className="leading-relaxed">{t('whoAmI.content')}</p>
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="text-2xl font-semibold">{t('journey.title')}</h2>
          <p className="leading-relaxed">
            <Trans
              t={t}
              i18nKey="journey.content"
              components={{
                school: (
                  // oxlint-disable-next-line jsx-a11y/anchor-has-content -- `Trans` fills it in.
                  <a
                    href="https://oclock.io/"
                    target="_blank"
                    rel="noreferrer"
                    className="font-medium underline underline-offset-4"
                  />
                ),
              }}
            />
          </p>
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="text-2xl font-semibold">{t('stack.title')}</h2>
          <DescriptionList>
            {STACK.map(({ key, tools }) => (
              <DescriptionItem key={key} term={t(`stack.${key}`)}>
                {tools}
              </DescriptionItem>
            ))}
          </DescriptionList>
        </section>
      </div>

      <section className="flex flex-col gap-6">
        <div className="mx-auto flex w-full max-w-2xl flex-col gap-3">
          <h2 className="text-2xl font-semibold">{t('outside.title')}</h2>
          <p className="leading-relaxed">{t('outside.content')}</p>
        </div>
        {/* Side by side, they only keep the outer corners of the row rounded. */}
        <div className="grid gap-4 md:grid-cols-3">
          <img
            src="/about/nouchka-redux.webp"
            alt={t('outside.dogsAlt')}
            loading="lazy"
            className={`${MEDIA_CLASS} md:rounded-r-none`}
          />
          <GuitarVideo className={`${MEDIA_CLASS} md:rounded-none`} />
          <img
            src="/about/me-and-friends.webp"
            alt={t('outside.friendsAlt')}
            loading="lazy"
            className={`${MEDIA_CLASS} md:rounded-l-none`}
          />
        </div>
      </section>
    </article>
  );
}
