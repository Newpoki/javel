import { isTagPreset, TAG_PRESETS } from '@javel/accountant-utils';
import { useTranslation } from '@javel/shared-i18n';
import { ColorPicker } from '@javel/shared-ui/components/color-picker';
import { Popover, PopoverContent, PopoverTrigger } from '@javel/shared-ui/components/popover';
import { cn } from '@javel/shared-utils';
import { CheckIcon, PipetteIcon } from 'lucide-react';
import { useId, useState } from 'react';

import { tagLook } from './tag-chip.tsx';

const SWATCH_CLASS =
  'flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full ring-offset-2 ring-offset-background outline-none';
/** Where the picker starts from. */
const FIRST_CUSTOM = '#3b82f6';

export type TagColorFieldProps = {
  /** A preset, or a code such as `#3b82f6`. */
  value: string;
  onChange: (color: string) => void;
};

/** The colour of a tag: any, from the picker the first swatch opens, or one of the presets. */
export function TagColorField({ value, onChange }: TagColorFieldProps) {
  const { t } = useTranslation('accountant');
  const id = useId();
  const isCustom = !isTagPreset(value);
  // Kept while a preset is chosen, to come back to it.
  const [custom, setCustom] = useState(isCustom ? value : null);
  const customLook = custom === null ? undefined : tagLook(custom);

  return (
    <fieldset>
      <legend className="mb-3 text-sm font-medium">{t('tagForm.color')}</legend>
      <div className="flex flex-wrap gap-1.5">
        <Popover
          modal
          onOpenChange={(open) => {
            if (open && custom !== null) {
              onChange(custom);
            }
          }}
        >
          <PopoverTrigger
            type="button"
            aria-label={t('tagForm.customColor')}
            aria-pressed={isCustom}
            className={cn(
              SWATCH_CLASS,
              'focus-visible:ring-3 focus-visible:ring-ring',
              isCustom && 'ring-2 ring-foreground',
              custom === null &&
                'bg-[conic-gradient(red,yellow,lime,aqua,blue,magenta,red)] text-white [&_svg]:drop-shadow-[0_0_2px_black]',
            )}
            style={customLook?.style}
          >
            {isCustom ? (
              <CheckIcon className="size-4" aria-hidden />
            ) : (
              <PipetteIcon className="size-4" aria-hidden />
            )}
          </PopoverTrigger>
          {/* Above, for the preview below to follow. */}
          <PopoverContent side="top" align="start" collisionPadding={16} className="w-60 p-3">
            <ColorPicker
              codeLabel={t('tagForm.colorCode')}
              value={custom ?? FIRST_CUSTOM}
              onChange={(color) => {
                setCustom(color);
                onChange(color);
              }}
            />
          </PopoverContent>
        </Popover>
        {TAG_PRESETS.map((preset) => (
          <label
            key={preset}
            className={cn(
              SWATCH_CLASS,
              'has-checked:ring-2 has-checked:ring-foreground has-focus-visible:ring-3 has-focus-visible:ring-ring',
              tagLook(preset).className,
            )}
          >
            <input
              type="radio"
              name={`${id}-color`}
              className="sr-only"
              aria-label={t(`tagForm.colors.${preset}`)}
              checked={preset === value}
              onChange={() => {
                onChange(preset);
              }}
            />
            {preset === value && <CheckIcon className="size-4" aria-hidden />}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
