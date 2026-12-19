import { useExperiences } from '@javel/portfolio-data';
import { formatDay, type Experience } from '@javel/portfolio-utils';
import { useLocale, useTranslation } from '@javel/shared-i18n';
import { Card, CardContent, CardHeader } from '@javel/shared-ui/components/card';
import { Timeline, TimelineItem } from '@javel/shared-ui/components/timeline';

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
        <Timeline>
          {experiences.map((experience) => (
            <TimelineItem key={experience.id}>
              <TimelineEntry experience={experience} />
            </TimelineItem>
          ))}
        </Timeline>
      )}
    </article>
  );
}

function TimelineEntry({ experience }: { experience: Experience }) {
  const { t } = useTranslation('portfolioExperiences');
  const { locale } = useLocale();
  const { company, city, country, startedOn, endedOn, content } = experience;

  return (
    <Card className="text-base shadow-sm [--card-spacing:--spacing(5)]">
      <CardHeader>
        <h2 className="text-xl font-semibold">{company}</h2>
        <p className="text-sm text-foreground/80">
          <time dateTime={startedOn}>{formatDay(startedOn, locale)}</time>
          {' – '}
          {endedOn === null ? (
            t('today')
          ) : (
            <time dateTime={endedOn}>{formatDay(endedOn, locale)}</time>
          )}
        </p>
        <p className="text-sm text-foreground/80">
          {city}, {country}
        </p>
      </CardHeader>
      <CardContent>
        <RichText document={content[locale]} />
      </CardContent>
    </Card>
  );
}
