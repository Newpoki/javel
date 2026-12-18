import { useTranslation } from '@javel/shared-i18n';
import { create as createConfetti } from 'canvas-confetti';
import { PartyPopperIcon } from 'lucide-react';
import * as m from 'motion/react-m';
import { useEffect, useRef } from 'react';

import { CELEBRATION_VIBRATION, vibrate } from './haptics.ts';

export type ListDoneProps = {
  /** Whether the list was finished just now, which deserves more than a message. */
  celebrate: boolean;
};

/** Throws confetti out of an element, over the whole page; returns how to clear them. */
function throwConfetti(source: HTMLElement): () => void {
  const { left, top, width, height } = source.getBoundingClientRect();
  const origin = {
    x: (left + width / 2) / window.innerWidth,
    y: (top + height / 2) / window.innerHeight,
  };
  const fire = createConfetti(undefined, {
    resize: true,
    useWorker: false,
    disableForReducedMotion: true,
  });
  // A dense burst upwards, then a lighter and wider one.
  void fire({ origin, particleCount: 70, spread: 70, startVelocity: 38, scalar: 0.9 });
  void fire({ origin, particleCount: 40, spread: 130, startVelocity: 26, scalar: 0.7 });
  return () => {
    fire.reset();
  };
}

/**
 * Tells that every product of the list is in the cart. When the last one just got there, the
 * party popper springs up and bursts into confetti.
 */
export function ListDone({ celebrate }: ListDoneProps) {
  const { t } = useTranslation('groceries');
  const popper = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!celebrate || popper.current === null) {
      return undefined;
    }
    vibrate(CELEBRATION_VIBRATION);
    return throwConfetti(popper.current);
  }, [celebrate]);

  return (
    <div className="flex flex-col items-center gap-2 py-8 text-center">
      <div ref={popper}>
        <m.div
          initial={celebrate ? { scale: 0, rotate: -40 } : false}
          animate={{ scale: [0, 1.5, 0.85, 1.1, 1], rotate: [-40, 18, -12, 6, 0] }}
          transition={{ duration: 0.8, ease: 'easeOut' }}
        >
          <PartyPopperIcon className="size-10 text-primary" aria-hidden />
        </m.div>
      </div>
      <m.div
        className="flex flex-col gap-2"
        initial={celebrate ? { opacity: 0, y: 12 } : false}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: 'spring', visualDuration: 0.4, bounce: 0.4, delay: 0.15 }}
      >
        <h2 className="text-lg font-semibold">{t('list.done.title')}</h2>
        <p className="text-sm text-muted-foreground">{t('list.done.description')}</p>
      </m.div>
    </div>
  );
}
