import { useTranslation } from '@javel/shared-i18n';
import { Button } from '@javel/shared-ui/components/button';
import { DownloadIcon } from 'lucide-react';

/** The home page of the portfolio: who its owner is, and their resume. */
export function HomePage() {
  const { t } = useTranslation('portfolioHome');

  return (
    // Fills the screen below the bar. On wide screens, the title goes past the width of the
    // other pages.
    <article className="flex min-h-[calc(100dvh-7rem)] flex-col items-center justify-center gap-10 text-center md:gap-14 xl:-mx-24 2xl:-mx-56">
      <h1 className="text-5xl leading-[1.1] font-bold tracking-tight text-balance uppercase sm:text-6xl md:text-7xl xl:text-8xl 2xl:text-9xl">
        <span className="block">{t('heading')}</span> <span className="block">{t('jobTitle')}</span>
      </h1>
      <p className="text-xl font-medium text-balance text-muted-foreground md:text-4xl">
        {t('intro')}
      </p>
      <Button size="lg" className="h-12 px-6 text-base md:h-14 md:px-8 md:text-lg" asChild>
        {/* Served by the application from its public folder. */}
        <a href="/resume.pdf" download="resume-jason-savelli.pdf">
          <DownloadIcon aria-hidden />
          {t('downloadResume')}
        </a>
      </Button>
    </article>
  );
}
