import type { Experience, ExperienceInput, Project, ProjectInput } from '@javel/portfolio-utils';
import type { ImageType } from '@javel/shared-utils/images';

/** What is known of an uploaded image; its file is in the {@link ImageStorage}. */
export type StoredImage = {
  id: string;
  fileName: string;
  contentType: ImageType;
  size: number;
};

/** Why a project could not be saved. */
export type ProjectRejection = 'PROJECT_NOT_FOUND' | 'SLUG_TAKEN' | 'IMAGE_NOT_FOUND';

export type SavedProject =
  | { project: Project; rejection?: undefined }
  | { project?: undefined; rejection: ProjectRejection };

/** Which images no project uses to forget. */
export type UnusedImagesFilter = { id: string } | { createdBefore: Date };

/** Storage of the content of the portfolio. */
export type PortfolioRepository = {
  /** Every project: favorites first, then the latest. */
  listProjects(): Promise<Project[]>;
  getProject(by: { id: string } | { slug: string }): Promise<Project | null>;
  createProject(input: ProjectInput): Promise<SavedProject>;
  updateProject(id: string, input: ProjectInput): Promise<SavedProject>;
  /** The deleted project; null when there was none. */
  deleteProject(id: string): Promise<Project | null>;

  /** Every experience, the latest first. */
  listExperiences(): Promise<Experience[]>;
  getExperience(id: string): Promise<Experience | null>;
  createExperience(input: ExperienceInput): Promise<Experience>;
  updateExperience(id: string, input: ExperienceInput): Promise<Experience | null>;
  deleteExperience(id: string): Promise<boolean>;

  createImage(image: StoredImage): Promise<void>;
  getImage(id: string): Promise<StoredImage | null>;
  /** Forgets images, unless a project uses them; returns those whose files can go. */
  forgetUnusedImages(filter: UnusedImagesFilter): Promise<StoredImage[]>;
};
