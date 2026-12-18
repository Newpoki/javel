import { projectInputSchema } from '@javel/portfolio-utils';
import { testExperience, testProject } from '@javel/portfolio-utils/testing';
import { createQueryClient, QueryClientProvider } from '@javel/shared-data';
import { act, renderHook } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import type { ReactNode } from 'react';

import { createPortfolioMocks, type PortfolioMocksOptions } from '../mocks/handlers.ts';
import { portfolioErrorCode } from './portfolio-api.ts';
import {
  useDeleteExperience,
  useDeleteProject,
  useSaveExperience,
  useSaveProject,
  useUploadImage,
} from './portfolio-mutations.ts';
import {
  adminExperienceQueryOptions,
  adminProjectQueryOptions,
  adminProjectsQueryOptions,
  experiencesQueryOptions,
  isPortfolioNotFound,
  projectQueryOptions,
  projectsQueryOptions,
} from './portfolio-queries.ts';

const server = setupServer();

beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' });
});
afterEach(() => {
  server.resetHandlers();
});
afterAll(() => {
  server.close();
});

function setup(options: PortfolioMocksOptions = {}) {
  const mocks = createPortfolioMocks(options);
  server.use(...mocks.handlers);
  const queryClient = createQueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return { mocks, queryClient, wrapper };
}

describe('public queries', () => {
  it('read the projects and the experiences without any admin call', async () => {
    const project = testProject();
    const experience = testExperience();
    const { mocks, queryClient } = setup({ projects: [project], experiences: [experience] });

    expect(await queryClient.fetchQuery(projectsQueryOptions)).toEqual([
      expect.objectContaining({ slug: 'engine' }),
    ]);
    expect(await queryClient.fetchQuery(projectQueryOptions('engine'))).toEqual(project);
    expect(await queryClient.fetchQuery(experiencesQueryOptions)).toEqual([experience]);
    expect(mocks.adminCalls).toEqual([]);
  });

  it('reports an unknown project without asking twice', async () => {
    const { queryClient } = setup();

    const error: unknown = await queryClient
      .fetchQuery(projectQueryOptions('unknown'))
      .catch((reason: unknown) => reason);

    expect(isPortfolioNotFound(error)).toBe(true);
    expect(portfolioErrorCode(error)).toBe('PROJECT_NOT_FOUND');
  });
});

describe('admin mutations', () => {
  it('save and delete projects, marking what was read before as outdated', async () => {
    const { mocks, queryClient, wrapper } = setup({ projects: [testProject()] });
    await queryClient.fetchQuery(projectsQueryOptions);
    const input = projectInputSchema.parse(testProject({ slug: 'loom', name: 'Loom' }));

    const create = renderHook(() => useSaveProject(), { wrapper });
    const created = await act(() => create.result.current.mutateAsync(input));
    expect(queryClient.getQueryState(projectsQueryOptions.queryKey)?.isInvalidated).toBe(true);

    const update = renderHook(() => useSaveProject(created.id), { wrapper });
    await act(() => update.result.current.mutateAsync({ ...input, name: 'New loom' }));
    expect(await queryClient.fetchQuery(adminProjectQueryOptions(created.id))).toMatchObject({
      name: 'New loom',
    });

    const remove = renderHook(() => useDeleteProject(), { wrapper });
    await act(() => remove.result.current.mutateAsync('project-1'));
    expect(await queryClient.fetchQuery(adminProjectsQueryOptions)).toEqual(mocks.projects);
    expect(mocks.projects.map(({ slug }) => slug)).toEqual(['loom']);
  });

  it('tells a slug is taken', async () => {
    const { wrapper } = setup({ projects: [testProject()] });
    const { result } = renderHook(() => useSaveProject(), { wrapper });

    const error: unknown = await act(() =>
      result.current
        .mutateAsync(projectInputSchema.parse(testProject()))
        .catch((reason: unknown) => reason),
    );

    expect(portfolioErrorCode(error)).toBe('SLUG_TAKEN');
    expect(portfolioErrorCode(new Error('Network down'))).toBeUndefined();
  });

  it('save and delete experiences', async () => {
    const { mocks, queryClient, wrapper } = setup({ experiences: [testExperience()] });
    const { id: _id, ...input } = testExperience({ company: 'Loom Ltd', endedOn: null });

    const create = renderHook(() => useSaveExperience(), { wrapper });
    const created = await act(() => create.result.current.mutateAsync(input));
    const update = renderHook(() => useSaveExperience(created.id), { wrapper });
    await act(() => update.result.current.mutateAsync({ ...input, city: 'Lyon' }));
    expect(await queryClient.fetchQuery(adminExperienceQueryOptions(created.id))).toMatchObject({
      city: 'Lyon',
    });

    const remove = renderHook(() => useDeleteExperience(), { wrapper });
    await act(() => remove.result.current.mutateAsync('experience-1'));
    expect(mocks.experiences.map(({ company }) => company)).toEqual(['Loom Ltd']);
  });

  it('uploads an image as the body of the request, with its type', async () => {
    const { wrapper } = setup();
    let contentType: string | null = null;
    server.use(
      http.post('*/api/portfolio/admin/images', ({ request }) => {
        contentType = request.headers.get('Content-Type');
        return HttpResponse.json({ id: 'image-2' }, { status: 201 });
      }),
    );
    const { result } = renderHook(() => useUploadImage(), { wrapper });

    const uploaded = await act(() =>
      result.current.mutateAsync(new File(['pixels'], 'engine.webp', { type: 'image/webp' })),
    );

    expect(uploaded).toEqual({ id: 'image-2' });
    expect(contentType).toBe('image/webp');
  });
});
