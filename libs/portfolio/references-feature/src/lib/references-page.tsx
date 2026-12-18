import { useTranslation } from '@javel/shared-i18n';
import { DescriptionItem, DescriptionList } from '@javel/shared-ui/components/description-list';

const PEOPLE = [
  { name: 'Damien Souquieres', role: 'directorOfEngineering' },
  { name: 'Michaël Haberzettel', role: 'frontEndArchitect' },
  { name: 'Lorenzo Gentilli', role: 'productManager' },
] as const;

/** The references page of the portfolio: people who can tell more about its owner. */
export function ReferencesPage() {
  const { t } = useTranslation('portfolioReferences');

  return (
    <article className="flex flex-col gap-10">
      <header className="flex flex-col gap-3">
        <h1 className="text-3xl font-semibold tracking-tight md:text-5xl">{t('title')}</h1>
        <p className="text-lg text-muted-foreground">{t('description')}</p>
      </header>
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 leading-relaxed">
        <p>{t('intro')}</p>
        <p>{t('privacy')}</p>
        <DescriptionList aria-label={t('listTitle')}>
          {PEOPLE.map(({ name, role }) => (
            <DescriptionItem key={name} term={name}>
              {t(`roles.${role}`)}
            </DescriptionItem>
          ))}
        </DescriptionList>
      </div>
    </article>
  );
}
