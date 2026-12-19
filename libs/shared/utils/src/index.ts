/**
 * Merges class names, resolving conflicting Tailwind CSS utilities so that the
 * last one wins (e.g. `cn('p-2', 'p-4')` returns `'p-4'`).
 *
 * Backed by shadcn's `cn` package, the same helper the shadcn/ui components use.
 */
export { cn } from './lib/cn.ts';
export { IMAGE_MAX_SIZE, IMAGE_TYPES, isImageType, type ImageType } from './lib/images.ts';
