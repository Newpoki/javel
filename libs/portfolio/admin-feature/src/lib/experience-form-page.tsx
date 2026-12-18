import { useAdminExperience, useSaveExperience } from '@javel/portfolio-data';
import {
  EMPTY_RICH_TEXT,
  experienceInputSchema,
  type Experience,
  type ExperienceFormValues,
} from '@javel/portfolio-utils';
import { useTranslation } from '@javel/shared-i18n';
import { useNavigate } from '@javel/shared-router';
import { toast } from '@javel/shared-ui/components/sonner';

import { SubmitBar, useAppForm } from './admin-form.tsx';
import { AdminHeader } from './admin-header.tsx';
import { useAdminPath } from './use-admin-path.ts';

const NEW_EXPERIENCE: ExperienceFormValues = {
  company: '',
  city: '',
  country: '',
  startedOn: '',
  endedOn: '',
  content: { fr: EMPTY_RICH_TEXT, en: EMPTY_RICH_TEXT },
};

export function NewExperiencePage() {
  return <ExperienceForm />;
}

/** Edits the experience named by `id`, which the route loaded. */
export function EditExperiencePage({ id }: { id: string }) {
  return <ExperienceForm experience={useAdminExperience(id)} />;
}

/** Creates an experience, or edits the given one, then goes back to the list. */
function ExperienceForm({ experience }: { experience?: Experience }) {
  const { t } = useTranslation('portfolioAdmin');
  const navigate = useNavigate();
  const adminPath = useAdminPath();
  const save = useSaveExperience(experience?.id);

  const defaultValues: ExperienceFormValues = experience ?? NEW_EXPERIENCE;
  const form = useAppForm({
    defaultValues,
    validators: { onChange: experienceInputSchema },
    onSubmit: async ({ value }) => {
      try {
        await save.mutateAsync(experienceInputSchema.parse(value));
      } catch {
        toast.error(t('form.failed'));
        return;
      }
      toast.success(t('form.saved'));
      await navigate({ to: adminPath('/admin/experiences') });
    },
  });

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <AdminHeader
        title={t(experience === undefined ? 'experiences.new' : 'experiences.edit')}
        back="/admin/experiences"
      />
      <form
        noValidate
        className="flex flex-col gap-6"
        onSubmit={(event) => {
          event.preventDefault();
          void form.handleSubmit();
        }}
      >
        <form.AppField name="company">
          {(field) => <field.TextField label={t('experiences.fields.company')} />}
        </form.AppField>
        <div className="grid items-start gap-6 md:grid-cols-2">
          <form.AppField name="city">
            {(field) => <field.TextField label={t('experiences.fields.city')} />}
          </form.AppField>
          <form.AppField name="country">
            {(field) => <field.TextField label={t('experiences.fields.country')} />}
          </form.AppField>
          <form.AppField name="startedOn">
            {(field) => <field.TextField type="date" label={t('experiences.fields.startedOn')} />}
          </form.AppField>
          <form.AppField name="endedOn">
            {(field) => (
              <field.TextField
                type="date"
                label={t('experiences.fields.endedOn')}
                hint={t('experiences.fields.endedOnHint')}
                error={t('form.errors.endBeforeStart')}
              />
            )}
          </form.AppField>
        </div>
        <form.AppField name="content.fr">
          {(field) => <field.RichTextField label={t('experiences.fields.contentFr')} />}
        </form.AppField>
        <form.AppField name="content.en">
          {(field) => <field.RichTextField label={t('experiences.fields.contentEn')} />}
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
