import {
  experienceSchema,
  portfolioErrorSchema,
  projectSchema,
  projectSummarySchema,
  uploadedImageSchema,
  type Experience,
  type ExperienceInput,
  type PortfolioErrorCode,
  type Project,
  type ProjectInput,
  type ProjectSummary,
  type UploadedImage,
} from '@javel/portfolio-utils';
import { httpClient, httpErrorBody } from '@javel/shared-data';
import { z } from 'zod';

/** Calls of the portfolio API; responses are checked against the shared contract. */

const ADMIN = '/portfolio/admin';

export async function fetchProjects(): Promise<ProjectSummary[]> {
  const response = await httpClient.get<unknown>('/portfolio/projects');
  return z.array(projectSummarySchema).parse(response.data);
}

export async function fetchProject(slug: string): Promise<Project> {
  const response = await httpClient.get<unknown>(`/portfolio/projects/${encodeURIComponent(slug)}`);
  return projectSchema.parse(response.data);
}

export async function fetchExperiences(): Promise<Experience[]> {
  const response = await httpClient.get<unknown>('/portfolio/experiences');
  return z.array(experienceSchema).parse(response.data);
}

/** The calls below are for the owner only. */

export async function fetchAdminProjects(): Promise<Project[]> {
  const response = await httpClient.get<unknown>(`${ADMIN}/projects`);
  return z.array(projectSchema).parse(response.data);
}

export async function fetchAdminProject(id: string): Promise<Project> {
  const response = await httpClient.get<unknown>(`${ADMIN}/projects/${encodeURIComponent(id)}`);
  return projectSchema.parse(response.data);
}

/** Creates a project, or updates the one named by `id`. */
export async function saveProject(id: string | undefined, input: ProjectInput): Promise<Project> {
  const response =
    id === undefined
      ? await httpClient.post<unknown>(`${ADMIN}/projects`, input)
      : await httpClient.put<unknown>(`${ADMIN}/projects/${encodeURIComponent(id)}`, input);
  return projectSchema.parse(response.data);
}

export async function deleteProject(id: string): Promise<void> {
  await httpClient.delete(`${ADMIN}/projects/${encodeURIComponent(id)}`);
}

export async function fetchAdminExperience(id: string): Promise<Experience> {
  const response = await httpClient.get<unknown>(`${ADMIN}/experiences/${encodeURIComponent(id)}`);
  return experienceSchema.parse(response.data);
}

/** Creates an experience, or updates the one named by `id`. */
export async function saveExperience(
  id: string | undefined,
  input: ExperienceInput,
): Promise<Experience> {
  const response =
    id === undefined
      ? await httpClient.post<unknown>(`${ADMIN}/experiences`, input)
      : await httpClient.put<unknown>(`${ADMIN}/experiences/${encodeURIComponent(id)}`, input);
  return experienceSchema.parse(response.data);
}

export async function deleteExperience(id: string): Promise<void> {
  await httpClient.delete(`${ADMIN}/experiences/${encodeURIComponent(id)}`);
}

/** Uploads an image as is; the saved project then refers to its id. */
export async function uploadImage(image: File): Promise<UploadedImage> {
  const response = await httpClient.post<unknown>(`${ADMIN}/images`, image, {
    headers: { 'Content-Type': image.type },
  });
  return uploadedImageSchema.parse(response.data);
}

/** The code of an error answered by the portfolio API, if it is one. */
export function portfolioErrorCode(error: unknown): PortfolioErrorCode | undefined {
  return portfolioErrorSchema.safeParse(httpErrorBody(error)).data?.code;
}
