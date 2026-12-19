/** Size limit of the images sent to the API. */
export const IMAGE_MAX_SIZE = 5 * 1024 * 1024;

/** Accepted images, with the extension of their files. */
export const IMAGE_TYPES = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
} as const;
export type ImageType = keyof typeof IMAGE_TYPES;

export function isImageType(type: string): type is ImageType {
  return Object.hasOwn(IMAGE_TYPES, type);
}
