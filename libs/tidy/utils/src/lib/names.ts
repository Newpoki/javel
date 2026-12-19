import type { LocalizedName, RoomType } from './contract.ts';

type TypedName = { name: string; locale: keyof LocalizedName };

/**
 * The names of something once its user typed `name`: left as it was, it keeps its
 * translations; otherwise it is called the same in every language.
 */
export function rename(current: LocalizedName, { name, locale }: TypedName): LocalizedName {
  return current[locale] === name ? { fr: current.fr, en: current.en } : { fr: name, en: name };
}

/** The names of a new room of a given type. */
export function nameRoom(type: RoomType, typed: TypedName): LocalizedName {
  return type.isCustom ? { fr: typed.name, en: typed.name } : rename(type.name, typed);
}
