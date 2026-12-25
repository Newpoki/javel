import type { Authenticate } from '@javel/auth-api';
import { createInMemoryImageStorage } from '@javel/shared-api';
import type { Sharing } from '@javel/shared-utils/sharing';
import type { HistoryPage, TidyHouse, TidyRoom, TidyTask } from '@javel/tidy-utils';
import { createInMemoryTidy } from '@javel/tidy-utils/testing';
import Fastify, { type FastifyInstance } from 'fastify';

import { tidyRoutes } from './tidy-routes.ts';

const ada = { id: 'ada', name: 'Ada Lovelace', image: null };
const grace = { id: 'grace', name: 'Grace Hopper', image: null };

/** Tests sign requests in with an `x-user` header; `unverified` did not prove their email. */
const authenticate: Authenticate = async (request) => {
  const user = request.headers['x-user'];
  return typeof user === 'string'
    ? {
        id: user,
        email: user === 'unverified' ? null : `${user}@example.com`,
        isAdmin: false,
      }
    : null;
};

let app: FastifyInstance;
/** A house of Ada, with a room and a task. */
let house: TidyHouse;
let room: TidyRoom;
let task: TidyTask;

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

const call = (user: string, method: Method, path: string, payload?: object) =>
  app.inject({
    method,
    url: `/api/tidy${path}`,
    headers: { 'x-user': user },
    ...(payload === undefined ? {} : { payload }),
  });

const share = (...emails: string[]) =>
  call('ada', 'POST', `/houses/${house.id}/shares`, { emails });
const historyOf = async (user: string) =>
  (await call(user, 'GET', '/history')).json<HistoryPage>().items;
const complete = (user: string, doneAt?: Date) =>
  call(user, 'POST', `/tasks/${task.id}/completions`, { doneAt });
const sendImage = (user: string) =>
  app.inject({
    method: 'PUT',
    url: `/api/tidy/houses/${house.id}/image`,
    headers: { 'content-type': 'image/png', 'x-user': user },
    payload: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  });

beforeEach(async () => {
  app = Fastify();
  await app.register(tidyRoutes, {
    repository: createInMemoryTidy({
      people: [ada, grace].map((person) => ({ ...person, email: `${person.id}@example.com` })),
    }),
    images: createInMemoryImageStorage(),
    authenticate,
  });
  house = (await call('ada', 'POST', '/houses', { name: 'Maison' })).json<TidyHouse>();
  const created = await call('ada', 'POST', '/rooms', {
    houseId: house.id,
    roomTypeId: 'kitchen',
    name: 'Cuisine',
    locale: 'fr',
  });
  room = (
    await call('ada', 'POST', `/rooms/${created.json<TidyRoom>().id}/tasks`, {
      tasks: [
        { presetId: 'clean-oven', frequency: { every: 1, unit: 'WEEK' }, difficulty: 'HARD' },
      ],
    })
  ).json<TidyRoom>();
  const [added] = room.tasks;
  if (added === undefined) {
    throw new Error('The task was not added.');
  }
  task = added;
});
afterEach(async () => {
  await app.close();
});

describe('sharing a house', () => {
  it('shows it, its rooms and its image to those who sign in with the email', async () => {
    const { imageId } = (await sendImage('ada')).json<TidyHouse>();

    const response = await share(' Grace@Example.com ', 'grace@example.com', 'new@example.com');

    expect(response.json()).toMatchObject({
      role: 'owner',
      shared: true,
      owner: ada,
      members: [
        { email: 'grace@example.com', person: grace },
        { email: 'new@example.com', person: null },
      ],
    });
    expect((await call('ada', 'GET', '/houses')).json()).toMatchObject([
      { role: 'owner', shared: true },
    ]);
    expect((await call('grace', 'GET', '/houses')).json()).toEqual([
      { ...house, imageId, role: 'guest', shared: true },
    ]);
    expect((await call('grace', 'GET', '/rooms')).json()).toEqual([room]);
    const image = await call('grace', 'GET', `/houses/${house.id}/images/${String(imageId)}`);
    expect(image.statusCode).toBe(200);
  });

  it('tells a guest neither the emails nor who has not signed in yet', async () => {
    await share('grace@example.com', 'secret@example.com');

    const response = await call('grace', 'GET', `/houses/${house.id}/sharing`);

    expect(response.json()).toMatchObject({
      role: 'guest',
      owner: ada,
      members: [{ email: null, person: grace }],
    });
    expect(response.body).not.toContain('@example.com');
  });

  it('gives no access without the email, or when it is not verified', async () => {
    await share('grace@example.com', 'unverified@example.com');
    await complete('ada');

    for (const user of ['alan', 'unverified']) {
      expect((await call(user, 'GET', '/houses')).json()).toEqual([]);
      expect((await call(user, 'GET', '/rooms')).json()).toEqual([]);
      expect(await historyOf(user)).toEqual([]);
      const refused = await Promise.all([
        complete(user),
        call(user, 'GET', `/houses/${house.id}/sharing`),
        call(user, 'DELETE', `/houses/${house.id}/membership`),
      ]);
      expect(refused.map(({ statusCode }) => statusCode)).toEqual([404, 404, 404]);
    }
  });

  it('lets a guest do the tasks, and everybody know who did them', async () => {
    await share('grace@example.com');
    await complete('ada', new Date('2026-01-01T10:00:00.000Z'));

    const done = await complete('grace');

    expect(done.statusCode).toBe(200);
    for (const user of ['ada', 'grace']) {
      expect((await call(user, 'GET', '/rooms')).json()).toMatchObject([{ tasks: [done.json()] }]);
      expect(await historyOf(user)).toMatchObject([{ doneBy: grace }, { doneBy: ada }]);
    }
  });

  it('lets the owner alone delete from the history, whoever did it', async () => {
    await share('grace@example.com');
    await complete('grace');
    const [seen] = await historyOf('grace');
    const path = `/history/${seen?.id ?? ''}`;

    expect(seen?.canDelete).toBe(false);
    expect((await call('grace', 'GET', `${path}/deletion`)).statusCode).toBe(404);
    expect((await call('grace', 'DELETE', path)).statusCode).toBe(404);
    expect(await historyOf('ada')).toMatchObject([{ canDelete: true }]);

    const guest = await connect('grace');
    expect((await call('ada', 'DELETE', path)).statusCode).toBe(204);
    expect(await guest.received()).toEqual([{ houseId: house.id }]);
    expect(await historyOf('grace')).toEqual([]);
    expect((await call('grace', 'GET', '/rooms')).json()).toEqual([room]);
  });

  it('keeps the author of a cleaning whose date somebody else corrects', async () => {
    await share('grace@example.com');
    await complete('ada');

    await complete('grace', new Date('2026-01-01T10:00:00.000Z'));

    expect(await historyOf('ada')).toMatchObject([
      { doneAt: '2026-01-01T10:00:00.000Z', doneBy: ada, points: 3 },
    ]);
  });

  it('keeps everything else for the owner', async () => {
    const [member] = (await share('grace@example.com')).json<Sharing>().members;
    const home = `/houses/${house.id}`;
    const named = { name: 'Mine', locale: 'fr' };
    const settings = { frequency: { every: 1, unit: 'DAY' }, difficulty: 'EASY' };

    const refused = await Promise.all([
      call('grace', 'PATCH', home, { name: 'Mine' }),
      call('grace', 'DELETE', home),
      sendImage('grace'),
      call('grace', 'DELETE', `${home}/image`),
      call('grace', 'POST', `${home}/shares`, { emails: ['alan@example.com'] }),
      call('grace', 'DELETE', `${home}/shares/${member?.id ?? ''}`),
      call('grace', 'POST', '/rooms', { ...named, houseId: house.id, roomTypeId: 'garage' }),
      call('grace', 'PATCH', `/rooms/${room.id}`, named),
      call('grace', 'DELETE', `/rooms/${room.id}`),
      call('grace', 'POST', `/rooms/${room.id}/tasks`, { tasks: [{ name: 'Mine', ...settings }] }),
      call('grace', 'PUT', `/tasks/${task.id}`, { ...named, roomId: room.id, ...settings }),
      call('grace', 'DELETE', `/tasks/${task.id}`),
    ]);

    expect(refused.map(({ statusCode }) => statusCode)).toEqual(refused.map(() => 404));
    expect((await call('ada', 'GET', '/houses')).json()).toEqual([{ ...house, shared: true }]);
    expect((await call('ada', 'GET', '/rooms')).json()).toEqual([room]);
  });

  it('refuses invalid emails, the one of the owner and too many people', async () => {
    const many = Array.from({ length: 19 }, (_, index) => `user${String(index)}@example.com`);

    expect((await share('nope')).statusCode).toBe(400);
    expect((await share()).statusCode).toBe(400);
    expect((await share('ada@example.com')).json()).toEqual({ code: 'OWN_EMAIL' });
    expect((await share(...many)).statusCode).toBe(200);
    expect((await share('a@example.com', 'b@example.com')).json()).toEqual({
      code: 'TOO_MANY_MEMBERS',
    });
  });

  it('ends when the owner removes somebody, their work staying in the history', async () => {
    const [member] = (await share('grace@example.com')).json<Sharing>().members;
    await complete('grace');
    const path = `/houses/${house.id}/shares/${member?.id ?? ''}`;

    const removed = await call('ada', 'DELETE', path);

    expect(removed.json()).toMatchObject({ shared: false, members: [] });
    expect((await call('ada', 'DELETE', path)).json()).toEqual({ code: 'SHARE_NOT_FOUND' });
    expect((await call('grace', 'GET', '/houses')).json()).toEqual([]);
    expect(await historyOf('grace')).toEqual([]);
    expect(await historyOf('ada')).toMatchObject([{ doneBy: grace }]);
  });

  it('ends when a guest leaves, which the owner cannot do', async () => {
    await share('grace@example.com');
    const path = `/houses/${house.id}/membership`;

    expect((await call('ada', 'DELETE', path)).statusCode).toBe(404);
    expect((await call('grace', 'DELETE', path)).statusCode).toBe(204);
    expect((await call('grace', 'GET', '/houses')).json()).toEqual([]);
  });

  it('ends for everybody once the house is deleted, its owner keeping the history', async () => {
    await share('grace@example.com');
    await complete('grace');

    await call('ada', 'DELETE', `/houses/${house.id}`);

    expect(await historyOf('grace')).toEqual([]);
    expect(await historyOf('ada')).toMatchObject([{ doneBy: grace, house: { id: null } }]);
  });
});

/** Connects a user; `received` empties what they were told since the last call. */
async function connect(user: string) {
  const response = await app.inject({
    method: 'GET',
    url: '/api/tidy/events',
    headers: { 'x-user': user },
    payloadAsStream: true,
  });
  let text = '';
  response.stream().on('data', (chunk: Buffer) => {
    text += chunk.toString();
  });
  const received = async () => {
    // Lets what was just written reach the stream.
    await new Promise((resolve) => {
      setTimeout(resolve, 5);
    });
    const events = text
      .split('\n\n')
      .filter((event) => event.startsWith('data: '))
      .map((event): unknown => JSON.parse(event.slice('data: '.length)));
    text = '';
    return events;
  };
  return { response, received };
}

describe('the order of the houses', () => {
  it('is that of each person, the houses never placed coming last', async () => {
    const namesOf = async (user: string) =>
      (await call(user, 'GET', '/houses')).json<TidyHouse[]>().map(({ name }) => name);
    const cabin = (await call('ada', 'POST', '/houses', { name: 'Chalet' })).json<TidyHouse>();
    await share('grace@example.com');
    await call('ada', 'POST', `/houses/${cabin.id}/shares`, { emails: ['grace@example.com'] });

    const houseIds = [cabin.id, 'missing', house.id];
    expect((await call('ada', 'PUT', '/house-order', { houseIds })).statusCode).toBe(204);
    await call('ada', 'POST', '/houses', { name: 'Studio' });

    expect(await namesOf('ada')).toEqual(['Chalet', 'Maison', 'Studio']);
    expect(await namesOf('grace')).toEqual(['Maison', 'Chalet']);
  });

  it('refuses a house placed twice', async () => {
    const houseIds = [house.id, house.id];
    expect((await call('ada', 'PUT', '/house-order', { houseIds })).statusCode).toBe(400);
  });
});

describe('live updates', () => {
  it('is for signed-in users', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/tidy/events' });

    expect(response.statusCode).toBe(401);
  });

  it('tells the people of a shared house, and nobody else, about every change', async () => {
    const [owner, guest, stranger, unverified] = await Promise.all(
      ['ada', 'grace', 'alan', 'unverified'].map(connect),
    );
    const named = { name: 'Four', locale: 'fr' };
    const settings = { frequency: { every: 1, unit: 'DAY' }, difficulty: 'EASY' };
    const changes = [
      () => share('grace@example.com', 'unverified@example.com'),
      () => complete('grace'),
      () => complete('ada'),
      () => call('ada', 'PATCH', `/houses/${house.id}`, { name: 'Chalet' }),
      () => sendImage('ada'),
      () => call('ada', 'DELETE', `/houses/${house.id}/image`),
      () => call('ada', 'POST', '/rooms', { ...named, houseId: house.id, roomTypeId: 'garage' }),
      () => call('ada', 'PATCH', `/rooms/${room.id}`, named),
      () =>
        call('ada', 'POST', `/rooms/${room.id}/tasks`, { tasks: [{ name: 'Sol', ...settings }] }),
      () => call('ada', 'PUT', `/tasks/${task.id}`, { ...named, roomId: room.id, ...settings }),
      () => call('ada', 'DELETE', `/tasks/${task.id}`),
      () => call('ada', 'DELETE', `/rooms/${room.id}`),
      () => call('ada', 'DELETE', `/houses/${house.id}`),
    ];

    expect(owner?.response.headers['content-type']).toBe('text/event-stream');
    for (const change of changes) {
      expect((await change()).statusCode).toBeLessThan(300);
      expect(await owner?.received()).toEqual([{ houseId: house.id }]);
      expect(await guest?.received()).toEqual([{ houseId: house.id }]);
    }
    expect(await stranger?.received()).toEqual([]);
    expect(await unverified?.received()).toEqual([]);
  });

  it('says nothing about a house that is not shared, nor about refused changes', async () => {
    const owner = await connect('ada');
    await complete('ada');
    expect(await owner.received()).toEqual([]);

    await share('grace@example.com');
    await owner.received();
    await call('grace', 'PATCH', `/houses/${house.id}`, { name: 'Mine' });
    await share('ada@example.com');
    expect(await owner.received()).toEqual([]);
  });

  it('tells those who lose access once, then nothing more', async () => {
    const { members } = (await share('grace@example.com', 'alan@example.com')).json<Sharing>();
    const [owner, guest, other] = await Promise.all(['ada', 'grace', 'alan'].map(connect));

    await call('ada', 'DELETE', `/houses/${house.id}/shares/${members[0]?.id ?? ''}`);
    expect(await guest?.received()).toHaveLength(1);
    await complete('ada');
    expect(await guest?.received()).toEqual([]);

    await owner?.received();
    await other?.received();
    await call('alan', 'DELETE', `/houses/${house.id}/membership`);
    expect(await owner?.received()).toHaveLength(1);
    expect(await other?.received()).toHaveLength(1);
  });
});
