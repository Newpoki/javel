import type { Experience, Project, ProjectInput } from '@javel/portfolio-utils';

import type { PortfolioRepository, ProjectRejection, StoredImage } from './repository.ts';

export type InMemoryPortfolioRepositoryOptions = {
  projects?: Project[];
  experiences?: Experience[];
  /** Clock, so tests can control when images are uploaded; defaults to the real one. */
  now?: () => Date;
};

/** The content of the portfolio kept in memory, for tests; behaves like the Prisma repository. */
export function createInMemoryPortfolioRepository({
  projects: initialProjects = [],
  experiences: initialExperiences = [],
  now = () => new Date(),
}: InMemoryPortfolioRepositoryOptions = {}): PortfolioRepository {
  const projects = new Map(initialProjects.map((project) => [project.id, project]));
  const experiences = new Map(initialExperiences.map((item) => [item.id, item]));
  const images = new Map<string, StoredImage & { createdAt: Date }>();
  let sequence = 0;
  const nextId = (prefix: string) => `${prefix}-new-${String(++sequence)}`;

  const rejectionOf = (input: ProjectInput, id?: string): ProjectRejection | undefined => {
    if ([...projects.values()].some((other) => other.slug === input.slug && other.id !== id)) {
      return 'SLUG_TAKEN';
    }
    return images.has(input.imageId) ? undefined : 'IMAGE_NOT_FOUND';
  };
  const save = (id: string, input: ProjectInput) => {
    const rejection = rejectionOf(input, id);
    if (rejection !== undefined) {
      return { rejection };
    }
    const project = { ...input, id };
    projects.set(id, project);
    return { project };
  };

  return {
    async listProjects() {
      return [...projects.values()].toSorted(
        (a, b) =>
          Number(b.isFavorite) - Number(a.isFavorite) || b.deployedOn.localeCompare(a.deployedOn),
      );
    },
    async getProject(by) {
      return (
        [...projects.values()].find((project) =>
          'id' in by ? project.id === by.id : project.slug === by.slug,
        ) ?? null
      );
    },
    async createProject(input) {
      return save(nextId('project'), input);
    },
    async updateProject(id, input) {
      return projects.has(id) ? save(id, input) : { rejection: 'PROJECT_NOT_FOUND' };
    },
    async deleteProject(id) {
      const project = projects.get(id) ?? null;
      projects.delete(id);
      return project;
    },

    async listExperiences() {
      return [...experiences.values()].toSorted((a, b) => b.startedOn.localeCompare(a.startedOn));
    },
    async getExperience(id) {
      return experiences.get(id) ?? null;
    },
    async createExperience(input) {
      const experience = { ...input, id: nextId('experience') };
      experiences.set(experience.id, experience);
      return experience;
    },
    async updateExperience(id, input) {
      if (!experiences.has(id)) {
        return null;
      }
      const experience = { ...input, id };
      experiences.set(id, experience);
      return experience;
    },
    async deleteExperience(id) {
      return experiences.delete(id);
    },

    async createImage(image) {
      images.set(image.id, { ...image, createdAt: now() });
    },
    async getImage(id) {
      return images.get(id) ?? null;
    },
    async forgetUnusedImages(filter) {
      const used = new Set([...projects.values()].map((project) => project.imageId));
      const unused = [...images.values()].filter(
        (image) =>
          !used.has(image.id) &&
          ('id' in filter ? image.id === filter.id : image.createdAt < filter.createdBefore),
      );
      for (const image of unused) {
        images.delete(image.id);
      }
      return unused;
    },
  };
}
