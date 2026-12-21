import { useId } from 'react';
import { HexColorInput, HexColorPicker } from 'react-colorful';

import { Field, FieldLabel } from './field.tsx';

export type ColorPickerProps = {
  /** E.g. `#3b82f6`. */
  value: string;
  onChange: (color: string) => void;
  /** Of the field where its code can be typed. */
  codeLabel: string;
};

const SHORT_CODE = /^#[\da-f]{3}$/iu;

/** Any colour, picked by eye or typed. */
export function ColorPicker({ value, onChange, codeLabel }: ColorPickerProps) {
  const id = useId();
  const change = (color: string) => {
    // A short code may be a full one still being typed.
    if (!SHORT_CODE.test(color)) {
      onChange(color.toLowerCase());
    }
  };
  const completeShortCode = (text: string) => {
    if (SHORT_CODE.test(text)) {
      onChange(text.replaceAll(/[\da-f]/giu, (digit) => digit + digit).toLowerCase());
    }
  };

  return (
    // Dragging in it must not drag the drawer it may be in.
    <div className="flex flex-col gap-3" data-vaul-no-drag>
      <HexColorPicker color={value} onChange={change} style={{ width: '100%' }} />
      <Field>
        <FieldLabel htmlFor={id}>{codeLabel}</FieldLabel>
        <HexColorInput
          id={id}
          prefixed
          autoComplete="off"
          color={value}
          onChange={change}
          onBlur={(event) => {
            completeShortCode(event.target.value);
          }}
          className="h-10 w-full min-w-0 rounded-lg border border-input bg-transparent px-2.5 text-base tabular-nums outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm dark:bg-input/30"
        />
      </Field>
    </div>
  );
}
