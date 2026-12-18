import {
  experienceInputSchema,
  projectInputSchema,
  projectSummarySchema,
  type Experience,
  type PortfolioErrorCode,
  type Project,
} from '@javel/portfolio-utils';
import { http, HttpResponse } from 'msw';

export type PortfolioMocksOptions = {
  /** Content the mocked API starts with, in the order it lists it. */
  projects?: Project[];
  experiences?: Experience[];
};

const fail = (status: number, code: PortfolioErrorCode) => HttpResponse.json({ code }, { status });

/**
 * Mocks of the portfolio API, for tests only (MSW `setupServer`). Content lives
 * in `projects` and `experiences`, which tests can read to check what was saved;
 * `adminCalls` lists the requests to the routes reserved for the owner.
 */
export function createPortfolioMocks(options: PortfolioMocksOptions = {}) {
  const projects = structuredClone(options.projects ?? []);
  const experiences = structuredClone(options.experiences ?? []);
  const adminCalls: string[] = [];
  let sequence = 0;
  const nextId = (prefix: string) => `${prefix}-mock-${++sequence}`;
  // Any origin: the server rendering the pages calls the API by its address.
  const api = '*/api/portfolio';

  const handlers = [
    http.all(`${api}/admin/*`, ({ request }) => {
      adminCalls.push(`${request.method} ${new URL(request.url).pathname}`);
      // Returning nothing lets the handlers below answer.
    }),

    http.get(`${api}/projects`, () =>
      HttpResponse.json(projects.map((project) => projectSummarySchema.parse(project))),
    ),
    http.get(`${api}/projects/:slug`, ({ params }) => {
      const project = projects.find(({ slug }) => slug === params['slug']);
      return project === undefined ? fail(404, 'PROJECT_NOT_FOUND') : HttpResponse.json(project);
    }),
    http.get(`${api}/experiences`, () => HttpResponse.json(experiences)),

    http.get(`${api}/admin/projects`, () => HttpResponse.json(projects)),
    http.get(`${api}/admin/projects/:id`, ({ params }) => {
      const project = projects.find(({ id }) => id === params['id']);
      return project === undefined ? fail(404, 'PROJECT_NOT_FOUND') : HttpResponse.json(project);
    }),
    http.post(`${api}/admin/projects`, async ({ request }) => {
      const body = projectInputSchema.safeParse(await request.json());
      if (!body.success) {
        return fail(400, 'INVALID_INPUT');
      }
      if (projects.some(({ slug }) => slug === body.data.slug)) {
        return fail(409, 'SLUG_TAKEN');
      }
      const project = { ...body.data, id: nextId('project') };
      projects.unshift(project);
      return HttpResponse.json(project, { status: 201 });
    }),
    http.put(`${api}/admin/projects/:id`, async ({ params, request }) => {
      const body = projectInputSchema.safeParse(await request.json());
      const project = projects.find(({ id }) => id === params['id']);
      if (project === undefined) {
        return fail(404, 'PROJECT_NOT_FOUND');
      }
      return body.success
        ? HttpResponse.json(Object.assign(project, body.data))
        : fail(400, 'INVALID_INPUT');
    }),
    http.delete(`${api}/admin/projects/:id`, ({ params }) => {
      const index = projects.findIndex(({ id }) => id === params['id']);
      if (index === -1) {
        return fail(404, 'PROJECT_NOT_FOUND');
      }
      projects.splice(index, 1);
      return new HttpResponse(null, { status: 204 });
    }),

    http.get(`${api}/admin/experiences/:id`, ({ params }) => {
      const experience = experiences.find(({ id }) => id === params['id']);
      return experience === undefined
        ? fail(404, 'EXPERIENCE_NOT_FOUND')
        : HttpResponse.json(experience);
    }),
    http.post(`${api}/admin/experiences`, async ({ request }) => {
      const body = experienceInputSchema.safeParse(await request.json());
      if (!body.success) {
        return fail(400, 'INVALID_INPUT');
      }
      const experience = { ...body.data, id: nextId('experience') };
      experiences.unshift(experience);
      return HttpResponse.json(experience, { status: 201 });
    }),
    http.put(`${api}/admin/experiences/:id`, async ({ params, request }) => {
      const body = experienceInputSchema.safeParse(await request.json());
      const experience = experiences.find(({ id }) => id === params['id']);
      if (experience === undefined) {
        return fail(404, 'EXPERIENCE_NOT_FOUND');
      }
      return body.success
        ? HttpResponse.json(Object.assign(experience, body.data))
        : fail(400, 'INVALID_INPUT');
    }),
    http.delete(`${api}/admin/experiences/:id`, ({ params }) => {
      const index = experiences.findIndex(({ id }) => id === params['id']);
      if (index === -1) {
        return fail(404, 'EXPERIENCE_NOT_FOUND');
      }
      experiences.splice(index, 1);
      return new HttpResponse(null, { status: 204 });
    }),

    http.post(`${api}/admin/images`, () =>
      HttpResponse.json({ id: nextId('image') }, { status: 201 }),
    ),
  ];

  return { handlers, projects, experiences, adminCalls };
}
