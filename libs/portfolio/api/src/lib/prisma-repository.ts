import {
  richTextSchema,
  type Experience,
  type ExperienceInput,
  type Project,
  type ProjectInput,
  type RichTextDocument,
} from '@javel/portfolio-utils';
import type { PrismaClient } from '@javel/shared-db';
import { isImageType } from '@javel/shared-utils/images';

import type { PortfolioRepository, SavedProject, StoredImage } from './repository.ts';

type ProjectRow = NonNullable<Awaited<ReturnType<PrismaClient['portfolioProject']['findFirst']>>>;
type ExperienceRow = NonNullable<
  Awaited<ReturnType<PrismaClient['portfolioExperience']['findFirst']>>
>;
type ImageRow = NonNullable<Awaited<ReturnType<PrismaClient['portfolioImage']['findFirst']>>>;

/** A rich text holds plain JSON values only, which its recursive type does not tell Prisma. */
type JsonColumn = Parameters<PrismaClient['portfolioExperience']['create']>[0]['data']['contentFr'];
// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- see above.
const toJson = (document: RichTextDocument) => document as JsonColumn;

/** Dates are stored without time: Prisma reads and writes them at midnight UTC. */
const toDay = (date: Date) => date.toISOString().slice(0, 10);
const toDate = (day: string) => new Date(`${day}T00:00:00Z`);

function toProject(row: ProjectRow): Project {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    shortDescription: { fr: row.shortDescriptionFr, en: row.shortDescriptionEn },
    description: { fr: row.descriptionFr, en: row.descriptionEn },
    imageId: row.imageId,
    illustrationAlt: row.illustrationAlt,
    deployedOn: toDay(row.deployedOn),
    githubUrl: row.githubUrl,
    websiteUrl: row.websiteUrl,
    isFavorite: row.isFavorite,
    bundler: row.bundler,
    framework: row.framework,
    userInterface: row.userInterface,
    stateManagement: row.stateManagement,
  };
}

function toProjectData({ shortDescription, description, deployedOn, ...input }: ProjectInput) {
  return {
    ...input,
    shortDescriptionFr: shortDescription.fr,
    shortDescriptionEn: shortDescription.en,
    descriptionFr: description.fr,
    descriptionEn: description.en,
    deployedOn: toDate(deployedOn),
  };
}

function toExperience(row: ExperienceRow): Experience {
  return {
    id: row.id,
    company: row.company,
    city: row.city,
    country: row.country,
    startedOn: toDay(row.startedOn),
    endedOn: row.endedOn === null ? null : toDay(row.endedOn),
    content: { fr: richTextSchema.parse(row.contentFr), en: richTextSchema.parse(row.contentEn) },
  };
}

function toExperienceData({ content, startedOn, endedOn, ...input }: ExperienceInput) {
  return {
    ...input,
    startedOn: toDate(startedOn),
    endedOn: endedOn === null ? null : toDate(endedOn),
    contentFr: toJson(content.fr),
    contentEn: toJson(content.en),
  };
}

function toImage({ id, fileName, contentType, size }: ImageRow): StoredImage {
  if (!isImageType(contentType)) {
    throw new Error(`Unexpected type of image ${id}: ${contentType}`);
  }
  return { id, fileName, contentType, size };
}

/** Prisma's error codes: https://www.prisma.io/docs/orm/reference/error-reference */
const UNIQUE_VIOLATION = 'P2002';
const FOREIGN_KEY_VIOLATION = 'P2003';
const RECORD_NOT_FOUND = 'P2025';

function isPrismaError(error: unknown, code: string): boolean {
  return error instanceof Error && 'code' in error && error.code === code;
}

/** Saves a project, telling apart the failures the request is responsible for. */
async function saved(query: Promise<ProjectRow>): Promise<SavedProject> {
  try {
    return { project: toProject(await query) };
  } catch (error) {
    // The slug is the only unique field of a project, its image the only foreign key.
    if (isPrismaError(error, UNIQUE_VIOLATION)) {
      return { rejection: 'SLUG_TAKEN' };
    }
    if (isPrismaError(error, FOREIGN_KEY_VIOLATION)) {
      return { rejection: 'IMAGE_NOT_FOUND' };
    }
    if (isPrismaError(error, RECORD_NOT_FOUND)) {
      return { rejection: 'PROJECT_NOT_FOUND' };
    }
    throw error;
  }
}

/** The result of a query on an existing row; null when there is none. */
async function existing<T>(query: Promise<T>): Promise<T | null> {
  try {
    return await query;
  } catch (error) {
    if (isPrismaError(error, RECORD_NOT_FOUND)) {
      return null;
    }
    throw error;
  }
}

/** The content of the portfolio stored in PostgreSQL through Prisma. */
export function createPrismaPortfolioRepository(prisma: PrismaClient): PortfolioRepository {
  return {
    async listProjects() {
      const rows = await prisma.portfolioProject.findMany({
        orderBy: [{ isFavorite: 'desc' }, { deployedOn: 'desc' }, { id: 'desc' }],
      });
      return rows.map(toProject);
    },
    async getProject(by) {
      const row = await prisma.portfolioProject.findUnique({ where: by });
      return row === null ? null : toProject(row);
    },
    createProject: (input) => saved(prisma.portfolioProject.create({ data: toProjectData(input) })),
    updateProject: (id, input) =>
      saved(prisma.portfolioProject.update({ where: { id }, data: toProjectData(input) })),
    async deleteProject(id) {
      const row = await existing(prisma.portfolioProject.delete({ where: { id } }));
      return row === null ? null : toProject(row);
    },

    async listExperiences() {
      const rows = await prisma.portfolioExperience.findMany({
        orderBy: [{ startedOn: 'desc' }, { id: 'desc' }],
      });
      return rows.map(toExperience);
    },
    async getExperience(id) {
      const row = await prisma.portfolioExperience.findUnique({ where: { id } });
      return row === null ? null : toExperience(row);
    },
    async createExperience(input) {
      return toExperience(
        await prisma.portfolioExperience.create({ data: toExperienceData(input) }),
      );
    },
    async updateExperience(id, input) {
      const row = await existing(
        prisma.portfolioExperience.update({ where: { id }, data: toExperienceData(input) }),
      );
      return row === null ? null : toExperience(row);
    },
    async deleteExperience(id) {
      const { count } = await prisma.portfolioExperience.deleteMany({ where: { id } });
      return count > 0;
    },

    async createImage(image) {
      await prisma.portfolioImage.create({ data: image });
    },
    async getImage(id) {
      const row = await prisma.portfolioImage.findUnique({ where: { id } });
      return row === null ? null : toImage(row);
    },
    async forgetUnusedImages(filter) {
      const where = {
        ...('id' in filter ? { id: filter.id } : { createdAt: { lt: filter.createdBefore } }),
        projects: { none: {} },
      };
      const rows = await prisma.portfolioImage.findMany({ where });
      const forgotten = await Promise.all(
        rows.map(async (row) => {
          // A project may have taken the image meanwhile: it then stays.
          const { count } = await prisma.portfolioImage.deleteMany({
            where: { id: row.id, projects: { none: {} } },
          });
          return count > 0 ? [toImage(row)] : [];
        }),
      );
      return forgotten.flat();
    },
  };
}
