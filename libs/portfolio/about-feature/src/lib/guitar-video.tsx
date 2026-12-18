import { useTranslation } from '@javel/shared-i18n';
import { useMediaQuery } from '@javel/shared-ui/hooks/use-media-query';
import { useEffect, useRef } from 'react';

/**
 * A silent, looping video. It only plays by itself for visitors who did not ask
 * for less motion; everyone can play or pause it.
 */
export function GuitarVideo({ className }: { className?: string }) {
  const { t } = useTranslation('portfolioAbout');
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
  const ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (!reducedMotion) {
      // Browsers may refuse to start a video (e.g. to save data): the controls remain.
      ref.current?.play().catch(() => undefined);
    }
  }, [reducedMotion]);

  return (
    <video
      ref={ref}
      src="/about/guitar.mp4"
      aria-label={t('outside.guitarLabel')}
      className={className}
      controls
      loop
      muted
      // iOS only plays a video by itself when it stays in the page.
      playsInline
      preload="metadata"
    />
  );
}
