import type { Tag, TagColor } from '@javel/accountant-utils';
import { cn } from '@javel/shared-utils';

/** The colours of a tag, wherever it shows. */
export const TAG_CLASSES: Readonly<Record<TagColor, string>> = {
  RED: 'bg-pastel-red text-pastel-foreground',
  ORANGE: 'bg-pastel-orange text-pastel-foreground',
  YELLOW: 'bg-pastel-yellow text-pastel-foreground',
  GREEN: 'bg-pastel-green text-pastel-foreground',
  TEAL: 'bg-pastel-teal text-pastel-foreground',
  BLUE: 'bg-pastel-blue text-pastel-foreground',
  PURPLE: 'bg-pastel-purple text-pastel-foreground',
  PINK: 'bg-pastel-pink text-pastel-foreground',
};

export function TagChip({
  tag: { name, color },
  className,
}: {
  tag: Pick<Tag, 'name' | 'color'>;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-block max-w-full truncate rounded-md px-1.5 py-0.5 text-xs',
        TAG_CLASSES[color],
        className,
      )}
    >
      {name}
    </span>
  );
}
