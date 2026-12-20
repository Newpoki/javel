import { isLightColor, isTagPreset, type Tag, type TagPreset } from '@javel/accountant-utils';
import { cn } from '@javel/shared-utils';
import type { CSSProperties } from 'react';

const PRESET_CLASSES: Readonly<Record<TagPreset, string>> = {
  RED: 'bg-pastel-red text-pastel-foreground',
  ORANGE: 'bg-pastel-orange text-pastel-foreground',
  YELLOW: 'bg-pastel-yellow text-pastel-foreground',
  GREEN: 'bg-pastel-green text-pastel-foreground',
  TEAL: 'bg-pastel-teal text-pastel-foreground',
  BLUE: 'bg-pastel-blue text-pastel-foreground',
  PURPLE: 'bg-pastel-purple text-pastel-foreground',
  PINK: 'bg-pastel-pink text-pastel-foreground',
};

/** How the colour of a tag shows, with a text that can be read on it. */
export function tagLook(color: string): { className?: string; style?: CSSProperties } {
  return isTagPreset(color)
    ? { className: PRESET_CLASSES[color] }
    : { style: { backgroundColor: color, color: isLightColor(color) ? '#000000' : '#ffffff' } };
}

export function TagChip({
  tag: { name, color },
  className,
}: {
  tag: Pick<Tag, 'name' | 'color'>;
  className?: string;
}) {
  const look = tagLook(color);

  return (
    <span
      className={cn(
        'inline-block max-w-full truncate rounded-md px-1.5 py-0.5 text-xs',
        look.className,
        className,
      )}
      style={look.style}
    >
      {name}
    </span>
  );
}

/** A tag among the options of a combobox. */
export function tagOption(value: string, { name, color }: Pick<Tag, 'name' | 'color'>) {
  const { className, style } = tagLook(color);
  return { value, label: name, chipClassName: className, chipStyle: style };
}
