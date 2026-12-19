import type { Authenticate } from '@javel/auth-api';
import type { Project } from '@javel/portfolio-utils';
import { richText, testExperience, testProject } from '@javel/portfolio-utils/testing';
import { createInMemoryImageStorage } from '@javel/shared-api';
import { IMAGE_MAX_SIZE } from '@javel/shared-utils/images';
import Fastify, { type FastifyInstance, type InjectOptions } from 'fastify';

import { createInMemoryPortfolioRepository } from './in-memory-repository.ts';
import { portfolioRoutes } from './portfolio-routes.ts';
import type { PortfolioRepository } from './repository.ts';

type Who = 'visitor' | 'user' | 'owner';

/** Tests sign requests in with an `x-user` header. */
const authenticate: Authenticate = async (request) => {
  const user = request.headers['x-user'];
  return user === 'user' || user === 'owner'
    ? { id: user, email: `${user}@example.com`, isAdmin: user === 'owner' }
    : null;
};

const PNG = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.from('pixels'),
]);

let app: FastifyInstance;
let repository: PortfolioRepository;
let images: ReturnType<typeof createInMemoryImageStorage>;
let clock: Date;
/** Every admin route, as registered. */
let adminRouteList: { method: string; url: string }[];

beforeEach(async () => {
  clock = new Date();
  repository = createInMemoryPortfolioRepository({
    projects: [
      testProject({ id: 'old', slug: 'old', deployedOn: '2020-01-01' }),
      testProject({ id: 'recent', slug: 'recent', deployedOn: '2025-01-01' }),
      testProject({ id: 'favorite', slug: 'favorite', deployedOn: '2019-01-01', isFavorite: true }),
    ],
    experiences: [
      testExperience({ id: 'first', startedOn: '2018-01-01', endedOn: '2019-01-01' }),
      testExperience({ id: 'current', startedOn: '2024-01-01', endedOn: null }),
    ],
    now: () => clock,
  });
  images = createInMemoryImageStorage();
  adminRouteList = [];
  app = Fastify();
  app.addHook('onRoute', ({ method, url }) => {
    if (url.startsWith('/api/portfolio/admin')) {
      adminRouteList.push(...[method].flat().map((name) => ({ method: name, url })));
    }
  });
  await app.register(portfolioRoutes, { repository, images, authenticate });
});

afterEach(async () => {
  await app.close();
});

function send(
  method: 'GET' | 'POST' | 'PUT' | 'DELETE',
  path: string,
  { as = 'owner', ...options }: { as?: Who } & Pick<InjectOptions, 'payload' | 'headers'> = {},
) {
  return app.inject({
    method,
    url: `/api/portfolio${path}`,
    ...options,
    headers: { ...options.headers, ...(as === 'visitor' ? {} : { 'x-user': as }) },
  });
}

async function upload(content: Buffer = PNG, contentType = 'image/png') {
  const response = await send('POST', '/admin/images', {
    payload: content,
    headers: { 'content-type': contentType },
  });
  return { response, id: response.json<{ id: string }>().id };
}

const { id: _id, ...projectInput } = testProject({ slug: 'new' });
const { id: _experienceId, ...experienceInput } = testExperience();

describe('public portfolio routes', () => {
  it('lists the projects, favorites first then the latest, without their details', async () => {
    const response = await send('GET', '/projects', { as: 'visitor' });

    const projects = response.json<Partial<Project>[]>();
    expect(projects.map(({ slug }) => slug)).toEqual(['favorite', 'recent', 'old']);
    expect(projects[0]).not.toHaveProperty('description');
  });

  it('serves a project by its slug', async () => {
    const found = await send('GET', '/projects/recent', { as: 'visitor' });
    const missing = await send('GET', '/projects/missing', { as: 'visitor' });

    expect(found.json()).toMatchObject({ id: 'recent', description: projectInput.description });
    expect(missing.statusCode).toBe(404);
    expect(missing.json()).toEqual({ code: 'PROJECT_NOT_FOUND' });
  });

  it('lists the experiences, the latest first', async () => {
    const response = await send('GET', '/experiences', { as: 'visitor' });

    expect(response.json<{ id: string }[]>().map(({ id }) => id)).toEqual(['current', 'first']);
  });

  it('serves images, cached for good', async () => {
    const { id } = await upload();

    const image = await send('GET', `/images/${id}`, { as: 'visitor' });
    const missing = await send('GET', '/images/missing', { as: 'visitor' });

    expect(image.rawPayload.equals(PNG)).toBe(true);
    expect(image.headers['content-type']).toBe('image/png');
    expect(image.headers['cache-control']).toContain('immutable');
    expect(missing.statusCode).toBe(404);
  });
});

describe('access to the admin routes', () => {
  it('is the owner’s only, on every route', async () => {
    const listProjects = vi.spyOn(repository, 'listProjects');
    const deleteProject = vi.spyOn(repository, 'deleteProject');
    const routes = adminRouteList.filter(({ method }) => method !== 'HEAD');
    expect(routes.length).toBeGreaterThanOrEqual(10);

    const statuses = await Promise.all(
      adminRouteList.map(async ({ method, url }) => {
        const request = { method, url: url.replace(':id', 'recent') } as InjectOptions;
        const visitor = await app.inject(request);
        const user = await app.inject({ ...request, headers: { 'x-user': 'user' } });
        return [method, url, visitor.statusCode, user.statusCode];
      }),
    );
    expect(statuses).toEqual(adminRouteList.map(({ method, url }) => [method, url, 401, 403]));
    expect(listProjects).not.toHaveBeenCalled();
    expect(deleteProject).not.toHaveBeenCalled();
    expect((await send('GET', '/admin/projects')).statusCode).toBe(200);
  });

  it('is checked before the body is read', async () => {
    const response = await send('POST', '/admin/projects', { as: 'user', payload: { bad: true } });

    expect(response.json()).toEqual({ code: 'FORBIDDEN' });
  });
});

describe('admin of the projects', () => {
  it('creates, updates and deletes a project along with its image', async () => {
    const { id: imageId } = await upload();
    const created = await send('POST', '/admin/projects', {
      payload: { ...projectInput, imageId },
    });
    expect(created.statusCode).toBe(201);
    const { id } = created.json<Project>();

    const { id: otherImageId } = await upload();
    const updated = await send('PUT', `/admin/projects/${id}`, {
      payload: { ...projectInput, name: 'Renamed', imageId: otherImageId },
    });
    expect(updated.json()).toMatchObject({ id, name: 'Renamed' });
    expect([...images.files.keys()]).toEqual([`${otherImageId}.png`]);

    expect((await send('DELETE', `/admin/projects/${id}`)).statusCode).toBe(204);
    expect(images.files.size).toBe(0);
    expect((await send('GET', `/admin/projects/${id}`)).statusCode).toBe(404);
    expect((await send('DELETE', `/admin/projects/${id}`)).statusCode).toBe(404);
  });

  it('rejects a slug already taken, an unknown image and invalid fields', async () => {
    const { id: imageId } = await upload();
    const create = (overrides: object) =>
      send('POST', '/admin/projects', { payload: { ...projectInput, imageId, ...overrides } });

    const taken = await create({ slug: 'recent' });
    expect(taken.statusCode).toBe(409);
    expect(taken.json()).toEqual({ code: 'SLUG_TAKEN' });
    const unknownImage = await create({ imageId: 'missing' });
    expect(unknownImage.statusCode).toBe(400);
    expect(unknownImage.json()).toEqual({ code: 'IMAGE_NOT_FOUND' });
    const unsafeLink = await create({ websiteUrl: 'javascript:alert(1)' });
    expect(unsafeLink.statusCode).toBe(400);
    expect(unsafeLink.json()).toEqual({ code: 'INVALID_INPUT' });
  });
});

describe('admin of the experiences', () => {
  it('creates, updates and deletes an experience', async () => {
    const created = await send('POST', '/admin/experiences', { payload: experienceInput });
    expect(created.statusCode).toBe(201);
    const { id } = created.json<{ id: string }>();

    const updated = await send('PUT', `/admin/experiences/${id}`, {
      payload: { ...experienceInput, endedOn: null },
    });
    expect(updated.json()).toEqual({ ...experienceInput, id, endedOn: null });

    expect((await send('DELETE', `/admin/experiences/${id}`)).statusCode).toBe(204);
    expect((await send('GET', `/admin/experiences/${id}`)).statusCode).toBe(404);
  });

  it('rejects a rich text with an unsafe link', async () => {
    const unsafe = {
      type: 'doc',
      content: [
        {
          type: 'text',
          text: 'here',
          marks: [{ type: 'link', attrs: { href: 'javascript:alert(1)' } }],
        },
      ],
    };
    const response = await send('POST', '/admin/experiences', {
      payload: { ...experienceInput, content: { fr: unsafe, en: richText('Fine') } },
    });

    expect(response.statusCode).toBe(400);
  });
});

describe('upload of images', () => {
  it('only trusts the content of the file', async () => {
    const { response } = await upload(Buffer.from('<svg onload="alert(1)"/>'));
    const svg = await upload(Buffer.from('<svg/>'), 'image/svg+xml');

    expect(response.statusCode).toBe(400);
    expect(response.json()).toEqual({ code: 'INVALID_IMAGE' });
    expect(svg.response.statusCode).toBe(415);
    expect(images.files.size).toBe(0);
  });

  it('limits their size', async () => {
    const { response } = await upload(Buffer.concat([PNG, Buffer.alloc(IMAGE_MAX_SIZE)]));

    expect(response.statusCode).toBe(413);
  });

  it('forgets the ones never used after a day', async () => {
    clock = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);
    const { id: abandoned } = await upload();
    clock = new Date();
    const { id: recent } = await upload();
    await upload();

    expect(images.files.has(`${abandoned}.png`)).toBe(false);
    expect(images.files.has(`${recent}.png`)).toBe(true);
  });
});
