import { formatDay, imagePath, localizedPath, type ProjectSummary } from '@javel/portfolio-utils';
import { useLocale, useTranslation } from '@javel/shared-i18n';
import { Link } from '@javel/shared-router';
import {
  Card,
  CardAction,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@javel/shared-ui/components/card';
import { StarIcon } from 'lucide-react';

const YEAR = { year: 'numeric' } as const;

export type ProjectCardProps = { project: ProjectSummary };

/** A project in the list; the whole card opens its page. */
export function ProjectCard({ project }: ProjectCardProps) {
  const { t } = useTranslation('portfolioProjects');
  const { locale } = useLocale();

  return (
    <Card className="relative h-full pt-0 transition-shadow focus-within:ring-ring hover:ring-foreground/30">
      <img
        src={imagePath(project.imageId)}
        alt={project.illustrationAlt}
        loading="lazy"
        className="aspect-video w-full object-cover"
      />
      <CardHeader>
        <CardTitle>
          <h2>
            <Link
              to={localizedPath(locale, { project: project.slug })}
              className="outline-none after:absolute after:inset-0"
            >
              {project.name}
            </Link>
          </h2>
        </CardTitle>
        <CardDescription>{project.shortDescription[locale]}</CardDescription>
        <CardAction className="flex items-center gap-2 text-muted-foreground">
          {project.isFavorite && (
            <StarIcon
              role="img"
              aria-label={t('favorite')}
              className="size-4 fill-current text-primary"
            />
          )}
          <time dateTime={project.deployedOn}>{formatDay(project.deployedOn, locale, YEAR)}</time>
        </CardAction>
      </CardHeader>
    </Card>
  );
}
