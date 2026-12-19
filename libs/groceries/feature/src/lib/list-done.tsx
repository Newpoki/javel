import { useTranslation } from '@javel/shared-i18n';
import { throwConfetti } from '@javel/shared-ui/lib/confetti';
import { CELEBRATION_VIBRATION, vibrate } from '@javel/shared-ui/lib/haptics';
import { PartyPopperIcon } from 'lucide-react';
import * as m from 'motion/react-m';
import { useEffect, useRef } from 'react';

export type ListDoneProps = {
  /** Whether the list was finished just now, which deserves more than a message. */
  celebrate: boolean;
};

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
