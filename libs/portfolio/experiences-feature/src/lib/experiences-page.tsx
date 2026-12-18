import { useExperiences } from '@javel/portfolio-data';
import { formatDay, type Experience } from '@javel/portfolio-utils';
import { useLocale, useTranslation } from '@javel/shared-i18n';

import { RichText } from './rich-text.tsx';

/** The experiences page of the portfolio: a timeline, from the latest to the oldest. */
export function ExperiencesPage() {
  const { t } = useTranslation('portfolioExperiences');
  const experiences = useExperiences();

  return (
    <article className="flex flex-col gap-10">
      <header className="flex flex-col gap-3">
        <h1 className="text-3xl font-semibold tracking-tight md:text-5xl">{t('title')}</h1>
        <p className="text-lg text-muted-foreground">{t('description')}</p>
      </header>
      {experiences.length === 0 ? (
        <p>{t('empty')}</p>
      ) : (
        <ol className="mx-auto flex w-full max-w-2xl flex-col gap-12 border-l pl-6 md:pl-10">
          {experiences.map((experience) => (
            <li key={experience.id} className="relative">
              <span
                aria-hidden
                className="absolute top-2 -left-6 size-3 -translate-x-1/2 rounded-full bg-primary ring-4 ring-background md:-left-10"
              />
              <TimelineEntry experience={experience} />
            </li>
          ))}
        </ol>
      )}
    </article>
  );
}

function TimelineEntry({ experience }: { experience: Experience }) {
  const { t } = useTranslation('portfolioExperiences');
  const { locale } = useLocale();
  const { company, city, country, startedOn, endedOn, content } = experience;

  return (
    <section className="flex flex-col gap-4">
      <header className="flex flex-col gap-1">
        <h2 className="text-xl font-semibold">{company}</h2>
        <p className="text-sm text-muted-foreground">
          <time dateTime={startedOn}>{formatDay(startedOn, locale)}</time>
          {' – '}
          {endedOn === null ? (
            t('today')
          ) : (
            <time dateTime={endedOn}>{formatDay(endedOn, locale)}</time>
          )}
        </p>
        <p className="text-sm text-muted-foreground">
          {city}, {country}
        </p>
      </header>
      <RichText document={content[locale]} />
    </section>
  );
}
