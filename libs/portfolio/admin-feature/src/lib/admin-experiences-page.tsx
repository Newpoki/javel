import { useDeleteExperience, useExperiences } from '@javel/portfolio-data';
import { formatDay } from '@javel/portfolio-utils';
import { useLocale, useTranslation } from '@javel/shared-i18n';

import { AdminHeader } from './admin-header.tsx';
import { AdminRow } from './admin-row.tsx';

/** The experiences of the portfolio, to add, edit or delete. */
export function AdminExperiencesPage() {
  const { t } = useTranslation('portfolioAdmin');
  const { locale } = useLocale();
  const experiences = useExperiences();
  const deleteExperience = useDeleteExperience();

  return (
    <div className="flex flex-col gap-6">
      <AdminHeader title={t('experiences.title')} back="/admin" add="/admin/experiences/new" />
      {experiences.length === 0 ? (
        <p>{t('experiences.empty')}</p>
      ) : (
        <ul className="divide-y border-y">
          {experiences.map(({ id, company, startedOn, endedOn }) => (
            <AdminRow
              key={id}
              name={company}
              editPath={`/admin/experiences/${id}`}
              onDelete={() => deleteExperience.mutateAsync(id)}
            >
              <div className="min-w-0">
                <p className="truncate font-medium">{company}</p>
                <p className="text-sm text-muted-foreground">
                  {formatDay(startedOn, locale)}
                  {' – '}
                  {endedOn === null ? t('experiences.today') : formatDay(endedOn, locale)}
                </p>
              </div>
            </AdminRow>
          ))}
        </ul>
      )}
    </div>
  );
}
