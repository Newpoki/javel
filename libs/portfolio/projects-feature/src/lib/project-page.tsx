import { useProject } from '@javel/portfolio-data';
import { formatDay, imagePath, localizedPath, TOOL_NAMES } from '@javel/portfolio-utils';
import { useLocale, useTranslation } from '@javel/shared-i18n';
import { Link } from '@javel/shared-router';
import { Button } from '@javel/shared-ui/components/button';
import { DescriptionItem, DescriptionList } from '@javel/shared-ui/components/description-list';
import { ArrowLeftIcon, ExternalLinkIcon } from 'lucide-react';

const YEAR = { year: 'numeric' } as const;
const TOOLS = ['framework', 'bundler', 'userInterface', 'stateManagement'] as const;

export type ProjectPageProps = {
  /** Slug of the project, which the route loaded. */
  slug: string;
};

/** A project of the portfolio: what it is, where to see it, and what it is made with. */
export function ProjectPage({ slug }: ProjectPageProps) {
  const { t } = useTranslation('portfolioProjects');
  const { locale } = useLocale();
  const project = useProject(slug);
  const links = [
    { label: t('links.website'), href: project.websiteUrl },
    { label: t('links.github'), href: project.githubUrl },
  ].flatMap(({ label, href }) => (href === null ? [] : [{ label, href }]));

  return (
    <article className="flex flex-col gap-10">
      <header className="flex flex-col gap-3">
        <Button variant="link" className="self-start px-0" asChild>
          <Link to={localizedPath(locale, 'projects')}>
            <ArrowLeftIcon aria-hidden />
            {t('back')}
          </Link>
        </Button>
        <div className="flex items-baseline justify-between gap-6">
          <h1 className="text-3xl font-semibold tracking-tight md:text-5xl">{project.name}</h1>
          <span className="text-xl text-muted-foreground md:text-3xl">
            {formatDay(project.deployedOn, locale, YEAR)}
          </span>
        </div>
        <p className="text-lg text-muted-foreground">{project.shortDescription[locale]}</p>
      </header>
      <img
        src={imagePath(project.imageId)}
        alt={project.illustrationAlt}
        className="aspect-video w-full rounded-xl object-contain"
      />
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-8 leading-relaxed">
        <p className="whitespace-pre-line">{project.description[locale]}</p>
        {links.length > 0 && (
          <div className="flex flex-wrap gap-3">
            {links.map(({ label, href }) => (
              <Button key={href} variant="outline" asChild>
                <a href={href} target="_blank" rel="noreferrer">
                  {label}
                  <ExternalLinkIcon aria-hidden />
                </a>
              </Button>
            ))}
          </div>
        )}
        <section className="flex flex-col gap-4">
          <h2 className="text-xl font-semibold">{t('sheet.title')}</h2>
          <DescriptionList>
            <DescriptionItem term={t('sheet.deployedOn')}>
              {formatDay(project.deployedOn, locale)}
            </DescriptionItem>
            {TOOLS.map((tool) => (
              <DescriptionItem key={tool} term={t(`sheet.${tool}`)}>
                {TOOL_NAMES[project[tool]]}
              </DescriptionItem>
            ))}
          </DescriptionList>
        </section>
      </div>
    </article>
  );
}
