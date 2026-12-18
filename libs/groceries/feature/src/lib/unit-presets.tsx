import { useTranslation } from '@javel/shared-i18n';
import { Button } from '@javel/shared-ui/components/button';

export type UnitPresetsProps = {
  /** The unit typed so far. */
  unit: string;
  onSelect: (unit: string) => void;
};

/** A line of chips filling in the unit of a product, shown while its field has the focus. */
export function UnitPresets({ unit, onSelect }: UnitPresetsProps) {
  const { t } = useTranslation('groceries');
  const presets = [
    'kg',
    'g',
    'l',
    'cl',
    'ml',
    t('product.units.piece'),
    t('product.units.pack'),
    t('product.units.bottle'),
    t('product.units.can'),
  ];

  return (
    <div
      role="group"
      aria-label={t('product.unitPresets')}
      // Scrolling the chips sideways must not drag the drawer.
      data-vaul-no-drag
      className="flex shrink-0 gap-2 overflow-x-auto border-t bg-popover px-4 py-2"
    >
      {presets.map((preset) => (
        <Button
          key={preset}
          type="button"
          variant={preset === unit.trim() ? 'default' : 'outline'}
          className="shrink-0 rounded-full px-3.5"
          aria-pressed={preset === unit.trim()}
          // The field keeps the focus, which keeps the keyboard and these chips.
          tabIndex={-1}
          onMouseDown={(event) => {
            event.preventDefault();
          }}
          onClick={() => {
            onSelect(preset);
          }}
        >
          {preset}
        </Button>
      ))}
    </div>
  );
}
