import { isHttpError } from '@javel/shared-data';
import { queryOptions, useSuspenseQuery } from '@tanstack/react-query';

import {
  fetchAdminExperience,
  fetchAdminProject,
  fetchAdminProjects,
  fetchExperiences,
  fetchProject,
  fetchProjects,
} from './portfolio-api.ts';

export const portfolioKeys = {
  all: ['portfolio'] as const,
  projects: () => [...portfolioKeys.all, 'projects'] as const,
  project: (slug: string) => [...portfolioKeys.all, 'project', slug] as const,
  experiences: () => [...portfolioKeys.all, 'experiences'] as const,
  adminProjects: () => [...portfolioKeys.all, 'admin', 'projects'] as const,
  adminProject: (id: string) => [...portfolioKeys.all, 'admin', 'project', id] as const,
  adminExperience: (id: string) => [...portfolioKeys.all, 'admin', 'experience', id] as const,
};

/** Whether a request failed because what it asks for does not exist. */
export function isPortfolioNotFound(error: unknown): boolean {
  return isHttpError(error, 404);
}

/** What does not exist stays missing: no point in asking again. */
const retry = (failureCount: number, error: Error) =>
  !isPortfolioNotFound(error) && failureCount < 1;

/** The projects, favorites first, then newest first. */
export const projectsQueryOptions = queryOptions({
  queryKey: portfolioKeys.projects(),
  queryFn: fetchProjects,
});

export function projectQueryOptions(slug: string) {
  return queryOptions({
    queryKey: portfolioKeys.project(slug),
    queryFn: () => fetchProject(slug),
    retry,
  });
}

/** The experiences, latest first. */
export const experiencesQueryOptions = queryOptions({
  queryKey: portfolioKeys.experiences(),
  queryFn: fetchExperiences,
});

/** Full projects, for the owner only. */
export const adminProjectsQueryOptions = queryOptions({
  queryKey: portfolioKeys.adminProjects(),
  queryFn: fetchAdminProjects,
});

export function adminProjectQueryOptions(id: string) {
  return queryOptions({
    queryKey: portfolioKeys.adminProject(id),
    queryFn: () => fetchAdminProject(id),
    retry,
  });
}

export function adminExperienceQueryOptions(id: string) {
  return queryOptions({
    queryKey: portfolioKeys.adminExperience(id),
    queryFn: () => fetchAdminExperience(id),
    retry,
  });
}

/** The hooks below read data their route loaded beforehand. */

export function useProjects() {
  return useSuspenseQuery(projectsQueryOptions).data;
}

export function useProject(slug: string) {
  return useSuspenseQuery(projectQueryOptions(slug)).data;
}

export function useExperiences() {
  return useSuspenseQuery(experiencesQueryOptions).data;
}

export function useAdminProjects() {
  return useSuspenseQuery(adminProjectsQueryOptions).data;
}

export function useAdminProject(id: string) {
  return useSuspenseQuery(adminProjectQueryOptions(id)).data;
}

export function useAdminExperience(id: string) {
  return useSuspenseQuery(adminExperienceQueryOptions(id)).data;
}
