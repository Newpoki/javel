import type { ExperienceInput, ProjectInput } from '@javel/portfolio-utils';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import {
  deleteExperience,
  deleteProject,
  saveExperience,
  saveProject,
  uploadImage,
} from './portfolio-api.ts';
import { portfolioKeys } from './portfolio-queries.ts';

/** Public pages and admin lists all show what the owner changes: everything is read again. */
function useInvalidatePortfolio() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: portfolioKeys.all });
}

/** Creates a project, or updates the one named by `id`. */
export function useSaveProject(id?: string) {
  const invalidate = useInvalidatePortfolio();
  return useMutation({
    mutationFn: (input: ProjectInput) => saveProject(id, input),
    onSuccess: invalidate,
  });
}

export function useDeleteProject() {
  const invalidate = useInvalidatePortfolio();
  return useMutation({ mutationFn: deleteProject, onSuccess: invalidate });
}

/** Creates an experience, or updates the one named by `id`. */
export function useSaveExperience(id?: string) {
  const invalidate = useInvalidatePortfolio();
  return useMutation({
    mutationFn: (input: ExperienceInput) => saveExperience(id, input),
    onSuccess: invalidate,
  });
}

export function useDeleteExperience() {
  const invalidate = useInvalidatePortfolio();
  return useMutation({ mutationFn: deleteExperience, onSuccess: invalidate });
}

export function useUploadImage() {
  return useMutation({ mutationFn: uploadImage });
}
