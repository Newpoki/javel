import { portfolioErrorCode, useAdminProject, useSaveProject } from '@javel/portfolio-data';
import {
  BUNDLERS,
  FRAMEWORKS,
  projectInputSchema,
  STATE_MANAGEMENTS,
  TOOL_NAMES,
  USER_INTERFACES,
  type Project,
  type ProjectFormValues,
} from '@javel/portfolio-utils';
import { useTranslation } from '@javel/shared-i18n';
import { useNavigate } from '@javel/shared-router';
import { toast } from '@javel/shared-ui/components/sonner';
import { useState } from 'react';

import { SubmitBar, useAppForm } from './admin-form.tsx';
import { AdminHeader } from './admin-header.tsx';
import { useAdminPath } from './use-admin-path.ts';

const NEW_PROJECT: ProjectFormValues = {
  slug: '',
  name: '',
  shortDescription: { fr: '', en: '' },
  description: { fr: '', en: '' },
  imageId: '',
  illustrationAlt: '',
  deployedOn: '',
  githubUrl: '',
  websiteUrl: '',
  isFavorite: false,
  bundler: 'VITE',
  framework: 'TANSTACK_START',
  userInterface: 'SHADCN',
  stateManagement: 'NONE',
};

const toOption = (value: keyof typeof TOOL_NAMES) => ({ value, label: TOOL_NAMES[value] });

/** The tools of a project, with their choices. */
const TOOL_FIELDS = [
  { name: 'framework', options: FRAMEWORKS.map(toOption) },
  { name: 'bundler', options: BUNDLERS.map(toOption) },
  { name: 'userInterface', options: USER_INTERFACES.map(toOption) },
  { name: 'stateManagement', options: STATE_MANAGEMENTS.map(toOption) },
] as const;

export function NewProjectPage() {
  return <ProjectForm />;
}

/** Edits the project named by `id`, which the route loaded. */
export function EditProjectPage({ id }: { id: string }) {
  return <ProjectForm project={useAdminProject(id)} />;
}

/** Creates a project, or edits the given one, then goes back to the list. */
function ProjectForm({ project }: { project?: Project }) {
  const { t } = useTranslation('portfolioAdmin');
  const navigate = useNavigate();
  const adminPath = useAdminPath();
  const save = useSaveProject(project?.id);
  /** The last address the API refused. */
  const [takenSlug, setTakenSlug] = useState<string>();

  const form = useAppForm({
    defaultValues: project ?? NEW_PROJECT,
    validators: { onChange: projectInputSchema },
    onSubmit: async ({ value }) => {
      try {
        await save.mutateAsync(projectInputSchema.parse(value));
      } catch (error) {
        if (portfolioErrorCode(error) === 'SLUG_TAKEN') {
          setTakenSlug(value.slug);
        } else {
          toast.error(t('form.failed'));
        }
        return;
      }
      toast.success(t('form.saved'));
      await navigate({ to: adminPath('/admin/projects') });
    },
  });

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <AdminHeader
        title={t(project === undefined ? 'projects.new' : 'projects.edit')}
        back="/admin/projects"
      />
      <form
        noValidate
        className="flex flex-col gap-6"
        onSubmit={(event) => {
          event.preventDefault();
          void form.handleSubmit();
        }}
      >
        <div className="grid items-start gap-6 md:grid-cols-2">
          <form.AppField name="name">
            {(field) => <field.TextField label={t('projects.fields.name')} />}
          </form.AppField>
          <form.AppField name="slug">
            {(field) => (
              <div className="flex flex-col gap-2">
                <field.TextField
                  label={t('projects.fields.slug')}
                  hint={t('projects.fields.slugHint')}
                  error={t('form.errors.slug')}
                />
                {takenSlug !== undefined && field.state.value === takenSlug && (
                  <p role="alert" className="text-sm text-destructive">
                    {t('form.errors.slugTaken')}
                  </p>
                )}
              </div>
            )}
          </form.AppField>
          <form.AppField name="shortDescription.fr">
            {(field) => (
              <field.TextField label={t('projects.fields.shortDescriptionFr')} multiline />
            )}
          </form.AppField>
          <form.AppField name="shortDescription.en">
            {(field) => (
              <field.TextField label={t('projects.fields.shortDescriptionEn')} multiline />
            )}
          </form.AppField>
          <form.AppField name="description.fr">
            {(field) => <field.TextField label={t('projects.fields.descriptionFr')} multiline />}
          </form.AppField>
          <form.AppField name="description.en">
            {(field) => <field.TextField label={t('projects.fields.descriptionEn')} multiline />}
          </form.AppField>
        </div>
        <form.AppField name="imageId">
          {(field) => <field.ImageField label={t('projects.fields.image')} />}
        </form.AppField>
        <form.AppField name="illustrationAlt">
          {(field) => (
            <field.TextField
              label={t('projects.fields.illustrationAlt')}
              hint={t('projects.fields.illustrationAltHint')}
            />
          )}
        </form.AppField>
        <div className="grid items-start gap-6 md:grid-cols-2">
          <form.AppField name="websiteUrl">
            {(field) => (
              <field.TextField
                type="url"
                label={t('projects.fields.websiteUrl')}
                error={t('form.errors.url')}
              />
            )}
          </form.AppField>
          <form.AppField name="githubUrl">
            {(field) => (
              <field.TextField
                type="url"
                label={t('projects.fields.githubUrl')}
                error={t('form.errors.url')}
              />
            )}
          </form.AppField>
          {TOOL_FIELDS.map(({ name, options }) => (
            <form.AppField key={name} name={name}>
              {(field) => (
                <field.SelectField label={t(`projects.fields.${name}`)} options={options} />
              )}
            </form.AppField>
          ))}
          <form.AppField name="deployedOn">
            {(field) => <field.TextField type="date" label={t('projects.fields.deployedOn')} />}
          </form.AppField>
        </div>
        <form.AppField name="isFavorite">
          {(field) => <field.SwitchField label={t('projects.fields.isFavorite')} />}
        </form.AppField>
        <form.Subscribe
          selector={({ isSubmitting, submissionAttempts, isValid }) => ({
            isSubmitting,
            hasErrors: submissionAttempts > 0 && !isValid,
          })}
        >
          {(state) => <SubmitBar {...state} />}
        </form.Subscribe>
      </form>
    </div>
  );
}
