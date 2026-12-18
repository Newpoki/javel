import { z } from 'zod';

import { requiredRichTextSchema, richTextSchema } from './rich-text.ts';

/** Contract of the portfolio API, shared by the server and the web application. */

export const BUNDLERS = ['TURBOPACK', 'VITE', 'WEBPACK'] as const;
export const FRAMEWORKS = ['NEXT', 'REACT', 'TANSTACK_START'] as const;
export const USER_INTERFACES = [
  'MATERIAL_UI',
  'SHADCN',
  'STYLED_COMPONENTS',
  'TAILWIND_CSS',
] as const;
export const STATE_MANAGEMENTS = ['CONTEXT', 'JOTAI', 'NONE', 'ZUSTAND'] as const;

/** Names of the tools a project is made with, the same in every language. */
export const TOOL_NAMES = {
  TURBOPACK: 'Turbopack',
  VITE: 'Vite',
  WEBPACK: 'Webpack',
  NEXT: 'Next.js',
  REACT: 'React',
  TANSTACK_START: 'TanStack Start',
  MATERIAL_UI: 'Material UI',
  SHADCN: 'shadcn/ui',
  STYLED_COMPONENTS: 'styled-components',
  TAILWIND_CSS: 'Tailwind CSS',
  CONTEXT: 'React Context',
  JOTAI: 'Jotai',
  NONE: '—',
  ZUSTAND: 'Zustand',
} as const satisfies Record<
  | (typeof BUNDLERS)[number]
  | (typeof FRAMEWORKS)[number]
  | (typeof USER_INTERFACES)[number]
  | (typeof STATE_MANAGEMENTS)[number],
  string
>;

const requiredText = z.string().trim().min(1).max(5000);
const localizedText = z.object({ fr: requiredText, en: requiredText });
/** A day, without time nor time zone: `2026-12-18`. */
const day = z.iso.date();
const webUrl = z.url({ protocol: /^https?$/u });
/** An optional link; forms leave it empty. */
const optionalWebUrl = z.union([z.literal('').transform(() => null), webUrl, z.null()]);

export const projectInputSchema = z.object({
  /** Identifies the project in its address. */
  slug: z
    .string()
    .max(80)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/u),
  name: requiredText,
  shortDescription: localizedText,
  description: localizedText,
  /** The uploaded illustration. */
  imageId: z.string().min(1),
  illustrationAlt: requiredText,
  deployedOn: day,
  githubUrl: optionalWebUrl,
  websiteUrl: optionalWebUrl,
  /** Favorites come first in the list. */
  isFavorite: z.boolean(),
  bundler: z.enum(BUNDLERS),
  framework: z.enum(FRAMEWORKS),
  userInterface: z.enum(USER_INTERFACES),
  stateManagement: z.enum(STATE_MANAGEMENTS),
});
/** A project as a form holds it. */
export type ProjectFormValues = z.input<typeof projectInputSchema>;
export type ProjectInput = z.output<typeof projectInputSchema>;

export const projectSchema = projectInputSchema.extend({
  id: z.string(),
  githubUrl: z.string().nullable(),
  websiteUrl: z.string().nullable(),
});
export type Project = z.infer<typeof projectSchema>;

/** What the list of projects shows of each one. */
export const projectSummarySchema = projectSchema.pick({
  id: true,
  slug: true,
  name: true,
  shortDescription: true,
  imageId: true,
  illustrationAlt: true,
  deployedOn: true,
  isFavorite: true,
});
export type ProjectSummary = z.infer<typeof projectSummarySchema>;

// Forms see any value: following a recursive type into their fields never ends.
const richTextInput = z.unknown().pipe(requiredRichTextSchema);

const experienceFields = z.object({
  company: requiredText,
  city: requiredText,
  country: requiredText,
  startedOn: day,
  /** Null for the current job. */
  endedOn: z.union([z.literal('').transform(() => null), day, z.null()]),
  content: z.object({ fr: richTextInput, en: richTextInput }),
});

export const experienceInputSchema = experienceFields.refine(
  // ISO days sort like the dates they name.
  ({ startedOn, endedOn }) => endedOn === null || endedOn >= startedOn,
  { path: ['endedOn'] },
);
/** An experience as a form holds it. */
export type ExperienceFormValues = z.input<typeof experienceInputSchema>;
export type ExperienceInput = z.output<typeof experienceInputSchema>;

export const experienceSchema = experienceFields.extend({
  id: z.string(),
  endedOn: day.nullable(),
  content: z.object({ fr: richTextSchema, en: richTextSchema }),
});
export type Experience = z.infer<typeof experienceSchema>;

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

export const uploadedImageSchema = z.object({ id: z.string() });
export type UploadedImage = z.infer<typeof uploadedImageSchema>;

/** Error bodies carry a code only: the web application translates it. */
export const portfolioErrorSchema = z.object({
  code: z.enum([
    'AUTH_REQUIRED',
    'FORBIDDEN',
    'INVALID_INPUT',
    'PROJECT_NOT_FOUND',
    'EXPERIENCE_NOT_FOUND',
    'IMAGE_NOT_FOUND',
    'SLUG_TAKEN',
    'INVALID_IMAGE',
  ]),
});
export type PortfolioErrorCode = z.infer<typeof portfolioErrorSchema>['code'];

/** Address of an uploaded image, on the same origin as the page. */
export function imagePath(imageId: string): string {
  return `/api/portfolio/images/${encodeURIComponent(imageId)}`;
}
