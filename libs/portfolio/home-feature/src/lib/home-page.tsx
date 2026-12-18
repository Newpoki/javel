import { useTranslation } from '@javel/shared-i18n';
import { Button } from '@javel/shared-ui/components/button';
import { DownloadIcon } from 'lucide-react';

/** The home page of the portfolio: who its owner is, and their resume. */
export function HomePage() {
  const { t } = useTranslation('portfolioHome');

  return (
    <article className="flex min-h-[60vh] flex-col items-center justify-center gap-8 text-center">
      <header className="flex flex-col gap-3">
        <h1 className="text-4xl font-semibold tracking-tight md:text-6xl">{t('heading')}</h1>
        <p className="text-xl text-muted-foreground md:text-2xl">{t('jobTitle')}</p>
      </header>
      <p className="text-balance md:text-lg">{t('intro')}</p>
      <Button size="lg" asChild>
        {/* Served by the application from its public folder. */}
        <a href="/resume.pdf" download="resume-jason-savelli.pdf">
          <DownloadIcon aria-hidden />
          {t('downloadResume')}
        </a>
      </Button>
    </article>
  );
}
