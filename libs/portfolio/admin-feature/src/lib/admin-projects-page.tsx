import { useAdminProjects, useDeleteProject } from '@javel/portfolio-data';
import { formatDay, imagePath } from '@javel/portfolio-utils';
import { useLocale, useTranslation } from '@javel/shared-i18n';
import { StarIcon } from 'lucide-react';

import { AdminHeader } from './admin-header.tsx';
import { AdminRow } from './admin-row.tsx';

/** The projects of the portfolio, to add, edit or delete. */
export function AdminProjectsPage() {
  const { t } = useTranslation('portfolioAdmin');
  const { locale } = useLocale();
  const projects = useAdminProjects();
  const deleteProject = useDeleteProject();

  return (
    <div className="flex flex-col gap-6">
      <AdminHeader title={t('projects.title')} back="/admin" add="/admin/projects/new" />
      {projects.length === 0 ? (
        <p>{t('projects.empty')}</p>
      ) : (
        <ul className="divide-y border-y">
          {projects.map((project) => (
            <AdminRow
              key={project.id}
              name={project.name}
              editPath={`/admin/projects/${project.id}`}
              onDelete={() => deleteProject.mutateAsync(project.id)}
            >
              <img
                src={imagePath(project.imageId)}
                alt=""
                className="aspect-video w-20 rounded-md object-cover"
              />
              <div className="min-w-0">
                <p className="flex items-center gap-2 font-medium">
                  <span className="truncate">{project.name}</span>
                  {project.isFavorite && (
                    <StarIcon
                      role="img"
                      aria-label={t('projects.favorite')}
                      className="size-4 shrink-0 fill-current text-primary"
                    />
                  )}
                </p>
                <p className="text-sm text-muted-foreground">
                  {formatDay(project.deployedOn, locale)}
                </p>
              </div>
            </AdminRow>
          ))}
        </ul>
      )}
    </div>
  );
}
