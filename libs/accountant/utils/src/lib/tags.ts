import { tagPresetSchema, type Tag, type TagPreset } from './contract.ts';

/** Finds the tag of a name, whatever its case; undefined when there is none. */
export function findTagByName<T extends Pick<Tag, 'name'>>(
  tags: readonly T[],
  name: string,
): T | undefined {
  const key = name.trim().toLowerCase();
  return tags.find((tag) => tag.name.toLowerCase() === key);
}

/** Tags in the order they are listed: by name. */
export function sortTags<T extends Pick<Tag, 'name'>>(tags: readonly T[]): T[] {
  return tags.toSorted((a, b) => a.name.localeCompare(b.name));
}

/** Whether the colour of a tag is a preset; otherwise it is a code such as `#3b82f6`. */
export function isTagPreset(color: string): color is TagPreset {
  return tagPresetSchema.safeParse(color).success;
}

/** Luminance from which dark texts contrast more than white ones (WCAG). */
const LIGHT_LUMINANCE = 0.179;

/** Whether a colour such as `#3b82f6` is light, and takes a dark text. */
export function isLightColor(color: string): boolean {
  const [red = 0, green = 0, blue = 0] = [1, 3, 5].map((start) => {
    const channel = Number.parseInt(color.slice(start, start + 2), 16) / 255;
    return channel <= 0.040_45 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue > LIGHT_LUMINANCE;
}
