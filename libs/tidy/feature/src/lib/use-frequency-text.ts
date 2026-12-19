import { useTranslation } from '@javel/shared-i18n';
import type { Frequency } from '@javel/tidy-utils';

/** Words a frequency in the language of the application, e.g. "Every 2 weeks". */
export function useFrequencyText(): (frequency: Frequency) => string {
  const { t } = useTranslation('tidy');
  return ({ every, unit }) => t(`frequency.${unit}`, { count: every });
}
