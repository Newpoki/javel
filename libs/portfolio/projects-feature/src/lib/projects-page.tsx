import { useProjects } from '@javel/portfolio-data';
import { useTranslation } from '@javel/shared-i18n';

import { ProjectCard } from './project-card.tsx';

/** The projects page of the portfolio: favorites first, then the latest ones. */
export function ProjectsPage() {
  const { t } = useTranslation('portfolioProjects');
  const projects = useProjects();

  return (
    <article className="flex flex-col gap-10">
      <header className="flex flex-col gap-3">
        <h1 className="text-3xl font-semibold tracking-tight md:text-5xl">{t('title')}</h1>
        <p className="text-lg text-muted-foreground">{t('description')}</p>
      </header>
      {projects.length === 0 ? (
        <p>{t('empty')}</p>
      ) : (
        <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {projects.map((project) => (
            <li key={project.id}>
              <ProjectCard project={project} />
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}
