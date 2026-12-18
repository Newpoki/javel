import { randomUUID } from 'node:crypto';

import {
  experienceInputSchema,
  IMAGE_MAX_SIZE,
  IMAGE_TYPES,
  projectInputSchema,
} from '@javel/portfolio-utils';
import { z } from 'zod';

import type { ImageStorage } from './image-storage.ts';
import { detectImageType } from './image-type.ts';
import type { PortfolioRepository } from './repository.ts';

/** Content of the previous portfolio, as its API returns it. */
const legacyProjectSchema = z.object({
  slug: z.string(),
  name: z.string(),
  shortDesc_fr: z.string(),
  shortDesc_en: z.string(),
  description_fr: z.string(),
  description_en: z.string(),
  illustration: z.string(),
  illustrationAlt: z.string(),
  deployedAt: z.iso.datetime(),
  githubUrl: z.string().nullish(),
  websiteUrl: z.string().nullish(),
  isFavorite: z.boolean(),
  bundler: z.string(),
  framework: z.string(),
  userInterface: z.string(),
  stateManagement: z.string(),
});

const legacyExperienceSchema = z.object({
  title: z.string(),
  place: z.object({ city: z.string(), country: z.string() }),
  startedAt: z.iso.datetime(),
  endedAt: z.iso.datetime().nullish(),
  // Rich texts were stored as serialized JSON.
  content_fr: z.string(),
  content_en: z.string(),
  hidden: z.boolean().nullish(),
});

const parisDay = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Paris',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** The day the owner picked: the previous portfolio stored it as midnight in Paris. */
function toDay(dateTime: string): string {
  return parisDay.format(new Date(dateTime));
}

const parseText = (text: string): unknown => JSON.parse(text);

export type LegacyImportOptions = {
  /** Address of the previous portfolio. */
  url: string;
  repository: PortfolioRepository;
  images: ImageStorage;
  log: (line: string) => void;
};

type Outcome = 'imported' | 'skipped';

/**
 * Copies the projects and experiences of the previous portfolio. What is already
 * there is left as it is, so the import can run again after a failure. Returns how
 * many items could not be imported.
 */
export async function importLegacy({
  url,
  repository,
  images,
  log,
}: LegacyImportOptions): Promise<number> {
  const read = async (path: string) => {
    const response = await fetch(new URL(path, url));
    if (!response.ok) {
      throw new Error(`${response.url} answered ${response.status}`);
    }
    return response;
  };
  const readList = async (path: string) => {
    const body: unknown = await (await read(path)).json();
    return z.array(z.unknown()).parse(body);
  };

  const importProject = async (item: unknown): Promise<Outcome> => {
    const legacy = legacyProjectSchema.parse(item);
    if ((await repository.getProject({ slug: legacy.slug })) !== null) {
      return 'skipped';
    }
    const id = randomUUID();
    // Checked before anything is downloaded or stored.
    const input = projectInputSchema.parse({
      slug: legacy.slug,
      name: legacy.name,
      shortDescription: { fr: legacy.shortDesc_fr, en: legacy.shortDesc_en },
      description: { fr: legacy.description_fr, en: legacy.description_en },
      imageId: id,
      illustrationAlt: legacy.illustrationAlt,
      deployedOn: toDay(legacy.deployedAt),
      githubUrl: legacy.githubUrl ?? null,
      websiteUrl: legacy.websiteUrl ?? null,
      isFavorite: legacy.isFavorite,
      bundler: legacy.bundler,
      framework: legacy.framework,
      userInterface: legacy.userInterface,
      stateManagement: legacy.stateManagement,
    });

    const content = Buffer.from(await (await read(legacy.illustration)).arrayBuffer());
    const contentType = detectImageType(content);
    if (contentType === null) {
      throw new Error(`its image is neither PNG, JPEG nor WebP: ${legacy.illustration}`);
    }
    if (content.length > IMAGE_MAX_SIZE) {
      throw new Error(`its image is larger than 5 MB: ${legacy.illustration}`);
    }
    const fileName = `${id}.${IMAGE_TYPES[contentType]}`;
    await images.save(fileName, content);
    await repository.createImage({ id, fileName, contentType, size: content.length });
    const { rejection } = await repository.createProject(input);
    if (rejection !== undefined) {
      throw new Error(rejection);
    }
    return 'imported';
  };

  const importExperience = async (item: unknown): Promise<Outcome> => {
    const legacy = legacyExperienceSchema.parse(item);
    const input = experienceInputSchema.parse({
      company: legacy.title,
      city: legacy.place.city,
      country: legacy.place.country,
      startedOn: toDay(legacy.startedAt),
      endedOn: typeof legacy.endedAt === 'string' ? toDay(legacy.endedAt) : null,
      content: { fr: parseText(legacy.content_fr), en: parseText(legacy.content_en) },
    });
    const existing = await repository.listExperiences();
    if (
      existing.some(
        ({ company, startedOn }) => company === input.company && startedOn === input.startedOn,
      )
    ) {
      return 'skipped';
    }
    await repository.createExperience(input);
    if (legacy.hidden === true) {
      log(`! ${input.company} was marked as hidden: delete it from /admin if it must not show`);
    }
    return 'imported';
  };

  let failures = 0;
  const importAll = async (
    path: string,
    nameKey: string,
    importItem: (item: unknown) => Promise<Outcome>,
  ) => {
    for (const item of await readList(path)) {
      const name = z.record(z.string(), z.unknown()).safeParse(item).data?.[nameKey];
      const label = typeof name === 'string' ? name : 'Unnamed item';
      try {
        // oxlint-disable-next-line no-await-in-loop -- one at a time, for a readable report.
        const outcome = await importItem(item);
        log(outcome === 'imported' ? `+ ${label}` : `= ${label} is already there`);
      } catch (error) {
        failures += 1;
        log(`x ${label}: ${describe(error)}`);
      }
    }
  };

  log('Projects');
  await importAll('/api/projects', 'name', importProject);
  log('Experiences');
  await importAll('/api/experiencies', 'title', importExperience);
  return failures;
}

function describe(error: unknown): string {
  if (error instanceof z.ZodError) {
    return z.prettifyError(error);
  }
  return error instanceof Error ? error.message : String(error);
}
