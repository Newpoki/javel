import type { Authenticate } from '@javel/auth-api';
import { createInMemoryImageStorage } from '@javel/shared-api';
import { IMAGE_MAX_SIZE } from '@javel/shared-utils/images';
import type { Catalog, HistoryPage, TidyHouse, TidyRoom, TidyTask } from '@javel/tidy-utils';
import { createInMemoryTidy } from '@javel/tidy-utils/testing';
import Fastify, { type FastifyInstance } from 'fastify';

import { tidyRoutes } from './tidy-routes.ts';

/** Tests sign requests in with an `x-user` header; `owner` is the administrator. */
const authenticate: Authenticate = async (request) => {
  const user = request.headers['x-user'];
  return typeof user === 'string'
    ? { id: user, email: `${user}@example.com`, isAdmin: user === 'owner' }
    : null;
};

const HOUR = 60 * 60 * 1000;
const ago = (hours: number) => new Date(Date.now() - hours * HOUR).toISOString();

let app: FastifyInstance;
let images: ReturnType<typeof createInMemoryImageStorage>;

beforeEach(async () => {
  app = Fastify();
  images = createInMemoryImageStorage();
  await app.register(tidyRoutes, { repository: createInMemoryTidy(), images, authenticate });
});
afterEach(async () => {
  await app.close();
});

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

const call = (user: string | null, method: Method, path: string, payload?: object) =>
  app.inject({
    method,
    url: `/api/tidy${path}`,
    headers: user === null ? {} : { 'x-user': user },
    ...(payload === undefined ? {} : { payload }),
  });

const housesOf = async (user = 'ada') => (await call(user, 'GET', '/houses')).json<TidyHouse[]>();

const createHouse = async (user = 'ada', name = 'Appartement') =>
  (await call(user, 'POST', '/houses', { name })).json<TidyHouse>();

/** In the first house of the user, created if needed, unless told otherwise. */
async function createRoom(
  user = 'ada',
  roomTypeId = 'kitchen',
  name = 'Cuisine',
  house?: TidyHouse,
) {
  const { id: houseId } = house ?? (await housesOf(user))[0] ?? (await createHouse(user));
  const body = { houseId, roomTypeId, name, locale: 'fr' };
  const response = await call(user, 'POST', '/rooms', body);
  expect(response.statusCode).toBe(201);
  return response.json<TidyRoom>();
}

async function createTask(user = 'ada'): Promise<{ room: TidyRoom; task: TidyTask }> {
  const { id } = await createRoom(user);
  const response = await call(user, 'POST', `/rooms/${id}/tasks`, {
    tasks: [{ presetId: 'clean-oven', frequency: { every: 3, unit: 'WEEK' }, difficulty: 'HARD' }],
  });
  const room = response.json<TidyRoom>();
  const [task] = room.tasks;
  if (task === undefined) {
    throw new Error('The task was not added.');
  }
  return { room, task };
}

const historyOf = async (user = 'ada') =>
  (await call(user, 'GET', '/history')).json<HistoryPage>().items;

/** How hard what was done was, the latest first. */
const difficultiesDone = async () => (await historyOf()).map(({ difficulty }) => difficulty);

const pointsEarned = async () => (await historyOf()).map(({ points }) => points);

/** Starts again without any data, the tasks then being added at `date`. */
async function restartAt(date: string) {
  await app.close();
  app = Fastify();
  const repository = createInMemoryTidy({ now: () => new Date(date) });
  await app.register(tidyRoutes, { repository, images, authenticate });
}

const complete = (taskId: string, doneAt?: string) =>
  call('ada', 'POST', `/tasks/${taskId}/completions`, { doneAt });

describe('the home of a user', () => {
  it.each(['/catalog', '/houses', '/rooms', '/history'])(
    'requires to be signed in (%s)',
    async (path) => {
      const response = await call(null, 'GET', path);

      expect(response.statusCode).toBe(401);
      expect(response.json()).toEqual({ code: 'AUTH_REQUIRED' });
    },
  );

  it('creates rooms, whose names stay translated until changed', async () => {
    const kitchen = await createRoom();
    const renamed = await createRoom('ada', 'kitchen', '  Petite cuisine ');
    const { houseId } = kitchen;
    const invalid = await call('ada', 'POST', '/rooms', {
      houseId,
      roomTypeId: 'kitchen',
      name: ' ',
      locale: 'fr',
    });
    const unknown = await call('ada', 'POST', '/rooms', {
      houseId,
      roomTypeId: 'attic',
      name: 'Attic',
      locale: 'en',
    });

    expect(kitchen.name).toEqual({ fr: 'Cuisine', en: 'Kitchen' });
    expect(renamed.name).toEqual({ fr: 'Petite cuisine', en: 'Petite cuisine' });
    expect(invalid.json()).toEqual({ code: 'INVALID_INPUT' });
    expect(unknown.statusCode).toBe(400);
  });

  it('adds tasks with their frequency and difficulty, once each', async () => {
    const { room, task } = await createTask();
    const again = await call('ada', 'POST', `/rooms/${room.id}/tasks`, {
      tasks: [
        { presetId: 'clean-oven', frequency: { every: 1, unit: 'DAY' }, difficulty: 'EASY' },
        { presetId: 'deleted', frequency: { every: 1, unit: 'DAY' }, difficulty: 'EASY' },
      ],
    });

    expect(task).toMatchObject({ frequency: { every: 3, unit: 'WEEK' }, difficulty: 'HARD' });
    expect(again.json<TidyRoom>().tasks).toEqual([task]);
    // Adding a task is not cleaning.
    expect(await historyOf()).toEqual([]);
  });

  it('adds the tasks users name, in their room only', async () => {
    const { id } = await createRoom();
    const other = await createRoom();
    const catalog = (await call('ada', 'GET', '/catalog')).json<object>();
    const frequency = { every: 2, unit: 'MONTH' };
    const add = (name: string) =>
      call('ada', 'POST', `/rooms/${id}/tasks`, {
        tasks: [{ name, frequency, difficulty: 'EASY' }],
      });

    const room = (await add('  Détartrer la cafetière ')).json<TidyRoom>();
    const rejected = await Promise.all([add(' '), add('a'.repeat(41))]);

    expect(room.tasks).toMatchObject([
      {
        presetId: null,
        name: { fr: 'Détartrer la cafetière', en: 'Détartrer la cafetière' },
        frequency,
        difficulty: 'EASY',
      },
    ]);
    expect(rejected.map(({ statusCode }) => statusCode)).toEqual([400, 400]);
    const rooms = (await call('ada', 'GET', '/rooms')).json<TidyRoom[]>();
    expect(rooms.find((candidate) => candidate.id === other.id)?.tasks).toEqual([]);
    expect((await call('ada', 'GET', '/catalog')).json()).toEqual(catalog);
  });

  it.each([0, 1.5, 1000])('refuses a frequency of %d days', async (every) => {
    const { id } = await createRoom();

    const response = await call('ada', 'POST', `/rooms/${id}/tasks`, {
      tasks: [{ presetId: 'clean-oven', frequency: { every, unit: 'DAY' }, difficulty: 'EASY' }],
    });

    expect(response.statusCode).toBe(400);
  });

  it.each([undefined, 'IMPOSSIBLE'])('refuses the difficulty %s', async (difficulty) => {
    const { id } = await createRoom();

    const response = await call('ada', 'POST', `/rooms/${id}/tasks`, {
      tasks: [{ presetId: 'clean-oven', frequency: { every: 1, unit: 'DAY' }, difficulty }],
    });

    expect(response.statusCode).toBe(400);
  });

  it('keeps the homes of the users apart', async () => {
    const { room, task } = await createTask();
    const other = await createRoom('grace');
    const move = {
      name: 'Four',
      locale: 'fr',
      frequency: { every: 1, unit: 'DAY' },
      difficulty: 'EASY',
    };

    const refused = await Promise.all([
      call('grace', 'PATCH', `/rooms/${room.id}`, { name: 'Mine', locale: 'en' }),
      call('grace', 'DELETE', `/rooms/${room.id}`),
      call('grace', 'POST', `/rooms/${room.id}/tasks`, {
        tasks: [
          { presetId: 'vacuum-floor', frequency: { every: 1, unit: 'DAY' }, difficulty: 'EASY' },
        ],
      }),
      call('grace', 'PUT', `/tasks/${task.id}`, { ...move, roomId: other.id }),
      call('grace', 'DELETE', `/tasks/${task.id}`),
      call('grace', 'POST', `/tasks/${task.id}/completions`, {}),
      // Nor can a task be sent to the room of somebody else.
      call('ada', 'PUT', `/tasks/${task.id}`, { ...move, roomId: other.id }),
    ]);

    expect(refused.map(({ statusCode }) => statusCode)).toEqual(refused.map(() => 404));
    expect((await call('ada', 'GET', '/rooms')).json()).toEqual([room]);
    expect(await historyOf('grace')).toEqual([]);
  });

  it('creates, renames and deletes houses, each with its rooms', async () => {
    const home = await createHouse();
    const cabin = await createHouse('ada', ' Chalet ');
    const invalid = await call('ada', 'POST', '/houses', { name: ' ' });
    const kitchen = await createRoom('ada', 'kitchen', 'Cuisine', home);
    await createRoom('ada', 'garage', 'Garage', cabin);

    const renamed = await call('ada', 'PATCH', `/houses/${home.id}`, { name: 'Maison' });
    const deleted = await call('ada', 'DELETE', `/houses/${cabin.id}`);

    expect(cabin.name).toBe('Chalet');
    expect(invalid.statusCode).toBe(400);
    expect(deleted.statusCode).toBe(204);
    expect(await housesOf()).toEqual([renamed.json()]);
    expect(renamed.json()).toEqual({ ...home, name: 'Maison' });
    expect((await call('ada', 'GET', '/rooms')).json()).toEqual([kitchen]);
  });

  it('keeps the houses of the users apart', async () => {
    const home = await createHouse();
    const room = { houseId: home.id, roomTypeId: 'kitchen', name: 'Cuisine', locale: 'fr' };

    const refused = await Promise.all([
      call('grace', 'PATCH', `/houses/${home.id}`, { name: 'Mine' }),
      call('grace', 'DELETE', `/houses/${home.id}`),
      call('grace', 'POST', '/rooms', room),
    ]);

    expect(refused.map((response) => response.json<unknown>())).toEqual(
      refused.map(() => ({ code: 'HOUSE_NOT_FOUND' })),
    );
    expect(await housesOf()).toEqual([home]);
    expect(await housesOf('grace')).toEqual([]);
  });

  it('keeps a task in its house', async () => {
    const { task } = await createTask();
    const cabin = await createHouse('ada', 'Chalet');
    const garage = await createRoom('ada', 'garage', 'Garage', cabin);

    const response = await call('ada', 'PUT', `/tasks/${task.id}`, {
      name: 'Four',
      locale: 'fr',
      roomId: garage.id,
      frequency: task.frequency,
      difficulty: task.difficulty,
    });

    expect(response.statusCode).toBe(404);
    expect(response.json()).toEqual({ code: 'ROOM_NOT_FOUND' });
  });

  it('renames a task, changes its frequency and difficulty, and moves it', async () => {
    const { task } = await createTask();
    const garage = await createRoom('ada', 'garage', 'Garage');

    const response = await call('ada', 'PUT', `/tasks/${task.id}`, {
      name: 'Four du garage',
      locale: 'fr',
      roomId: garage.id,
      frequency: { every: 2, unit: 'DAY' },
      difficulty: 'EASY',
    });

    expect(response.json()).toMatchObject({
      name: { fr: 'Four du garage', en: 'Four du garage' },
      frequency: { every: 2, unit: 'DAY' },
      difficulty: 'EASY',
    });
    const rooms = (await call('ada', 'GET', '/rooms')).json<TidyRoom[]>();
    expect(rooms.map(({ tasks }) => tasks.length)).toEqual([0, 1]);
  });
});

const getImage = (user: string | null, { id, imageId }: TidyHouse) =>
  call(user, 'GET', `/houses/${id}/images/${String(imageId)}`);

describe('the image of a house', () => {
  const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

  const sendImage = (user: string | null, houseId: string, payload = PNG, query = '') =>
    app.inject({
      method: 'PUT',
      url: `/api/tidy/houses/${houseId}/image${query}`,
      headers: { 'content-type': 'image/png', ...(user === null ? {} : { 'x-user': user }) },
      payload,
    });

  async function createIllustratedHouse() {
    const { id } = await createHouse();
    return (await sendImage('ada', id)).json<TidyHouse>();
  }

  it('is given to the owner of the house only', async () => {
    const house = await createIllustratedHouse();

    const image = await getImage('ada', house);
    const others = await Promise.all([getImage('grace', house), getImage(null, house)]);

    expect(image.rawPayload).toEqual(PNG);
    expect(image.headers['content-type']).toBe('image/png');
    expect(image.headers['cache-control']).toContain('private');
    expect(others.map(({ statusCode }) => statusCode)).toEqual([404, 401]);
    expect(await housesOf()).toEqual([house]);
  });

  it('is changed and removed by the owner only, without leaving any file', async () => {
    const house = await createIllustratedHouse();

    const refused = await Promise.all([
      sendImage('grace', house.id),
      call('grace', 'DELETE', `/houses/${house.id}/image`),
      sendImage(null, house.id),
    ]);
    expect(refused.map(({ statusCode }) => statusCode)).toEqual([404, 404, 401]);
    expect([...images.files.keys()]).toEqual([`${String(house.imageId)}.png`]);

    const replaced = (await sendImage('ada', house.id)).json<TidyHouse>();
    expect(replaced.imageId).not.toBe(house.imageId);
    expect([...images.files.keys()]).toEqual([`${String(replaced.imageId)}.png`]);
    expect((await getImage('ada', house)).statusCode).toBe(404);

    const removed = await call('ada', 'DELETE', `/houses/${house.id}/image`);
    expect(removed.json()).toEqual({ ...house, imageId: null });
    expect(images.files.size).toBe(0);
  });

  it('shows the part its owner chose, the middle by default', async () => {
    const house = await createIllustratedHouse();
    const move = (x: number) =>
      call('ada', 'PATCH', `/houses/${house.id}`, { name: 'Maison', imagePosition: { x, y: 10 } });

    expect(house.imagePosition).toEqual({ x: 50, y: 50 });
    expect((await move(101)).statusCode).toBe(400);
    expect((await move(30)).json()).toMatchObject({ imagePosition: { x: 30, y: 10 } });
    const renamed = await call('ada', 'PATCH', `/houses/${house.id}`, { name: 'Chalet' });
    expect(renamed.json()).toMatchObject({ imagePosition: { x: 30, y: 10 } });

    const replaced = await sendImage('ada', house.id, PNG, '?x=0&y=80');
    expect(replaced.json()).toMatchObject({ imagePosition: { x: 0, y: 80 } });
  });

  it('goes with its house', async () => {
    const house = await createIllustratedHouse();

    await call('ada', 'DELETE', `/houses/${house.id}`);

    expect(images.files.size).toBe(0);
  });

  it('is refused when it is not an image, or too large', async () => {
    const { id } = await createHouse();

    const text = await sendImage('ada', id, Buffer.from('not an image'));
    const large = await sendImage('ada', id, Buffer.concat([PNG, Buffer.alloc(IMAGE_MAX_SIZE)]));

    expect(text.json()).toEqual({ code: 'INVALID_IMAGE' });
    expect(large.statusCode).toBe(413);
    expect(images.files.size).toBe(0);
  });
});

describe('the history', () => {
  it('records what is done, latest first, one page at a time', async () => {
    const { task } = await createTask();
    await complete(task.id, ago(48));
    const done = await complete(task.id);

    const first = (await call('ada', 'GET', '/history?limit=1')).json<HistoryPage>();
    const second = (
      await call('ada', 'GET', `/history?limit=1&cursor=${String(first.nextCursor)}`)
    ).json<HistoryPage>();

    expect(first.items[0]).toMatchObject({
      doneAt: done.json<TidyTask>().lastDoneAt,
      taskName: { en: 'Clean oven' },
      roomName: { en: 'Kitchen' },
      doneBy: { id: 'ada' },
    });
    expect(second.items).toHaveLength(1);
    expect(second.nextCursor).toBeNull();
  });

  it('loses nothing between two pages, even of what was done at the same time', async () => {
    const { room } = await createTask();
    const frequency = { every: 1, unit: 'DAY' };
    const { tasks } = (
      await call('ada', 'POST', `/rooms/${room.id}/tasks`, {
        tasks: ['Sol', 'Vitres'].map((name) => ({ name, frequency, difficulty: 'EASY' })),
      })
    ).json<TidyRoom>();
    const doneAt = ago(1);
    await Promise.all(tasks.map(({ id }) => complete(id, doneAt)));

    const names: string[] = [];
    let cursor: string | null = '';
    while (cursor !== null) {
      const query: string = cursor === '' ? '' : `&cursor=${cursor}`;
      const page = (await call('ada', 'GET', `/history?limit=1${query}`)).json<HistoryPage>();
      names.push(...page.items.map(({ taskName }) => taskName.fr));
      cursor = page.nextCursor;
    }

    expect(names.toSorted()).toEqual(['Nettoyer le four', 'Sol', 'Vitres']);
    expect((await call('ada', 'GET', '/history?cursor=nope')).json()).toEqual({
      code: 'INVALID_CURSOR',
    });
  });

  it('keeps the points earned, whatever becomes of the task', async () => {
    const { room, task } = await createTask();
    await complete(task.id, ago(2));

    await call('ada', 'PUT', `/tasks/${task.id}`, {
      name: 'Four',
      locale: 'fr',
      roomId: room.id,
      frequency: task.frequency,
      difficulty: 'MEDIUM',
    });
    expect(await difficultiesDone()).toEqual(['HARD']);
    await complete(task.id);
    expect(await difficultiesDone()).toEqual(['MEDIUM', 'HARD']);

    for (const path of [`/tasks/${task.id}`, `/rooms/${room.id}`, `/houses/${room.houseId}`]) {
      // oxlint-disable-next-line no-await-in-loop -- one after the other.
      expect((await call('ada', 'DELETE', path)).statusCode).toBe(204);
      // oxlint-disable-next-line no-await-in-loop
      expect(await difficultiesDone()).toEqual(['MEDIUM', 'HARD']);
    }
  });

  it('earns points again after half of the frequency only', async () => {
    await restartAt(ago(60 * 24));
    const { task } = await createTask();
    // Every 3 weeks.
    const first = await complete(task.id, ago(40 * 24));
    await complete(task.id, ago(30 * 24));
    await complete(task.id, ago(29 * 24));

    expect(first.json<TidyTask>().pointsFrom).toBe(
      new Date(Date.parse(first.json<TidyTask>().lastDoneAt) + 10.5 * 24 * HOUR).toISOString(),
    );
    expect(await pointsEarned()).toEqual([3, 0, 3]);
  });

  it('earns points once, however many times the task is done in a row', async () => {
    const { task } = await createTask();
    await complete(task.id);
    // Nor by making room with an earlier date.
    await complete(task.id, ago(24 * 100));
    await complete(task.id);
    await complete(task.id);

    expect(await pointsEarned()).toEqual([0, 0, 3]);
  });

  it('earns nothing for what was done before the task was added', async () => {
    const { task } = await createTask();
    const before = await complete(task.id, ago(24));
    await complete(task.id);

    expect(before.json<TidyTask>().pointsFrom).toBe(task.pointsFrom);
    expect(await pointsEarned()).toEqual([3, 0]);
  });

  it('can earn its points again once they are deleted', async () => {
    const { task } = await createTask();
    await complete(task.id);
    const [entry] = await historyOf();
    await call('ada', 'DELETE', `/history/${entry?.id ?? ''}`);
    await complete(task.id);

    expect(await pointsEarned()).toEqual([3]);
  });

  it('corrects the latest cleaning with an earlier date', async () => {
    const { task } = await createTask();
    await complete(task.id);
    const yesterday = ago(24);

    const corrected = await complete(task.id, yesterday);

    expect(corrected.json<TidyTask>().lastDoneAt).toBe(yesterday);
    expect((await historyOf()).map(({ doneAt }) => doneAt)).toEqual([yesterday]);
  });

  it('refuses a date in the future', async () => {
    const { task } = await createTask();

    const response = await complete(task.id, ago(-24));

    expect(response.statusCode).toBe(400);
    expect(response.json()).toEqual({ code: 'DATE_IN_FUTURE' });
  });

  it('outlives the rooms and tasks, under their last names', async () => {
    const { room, task } = await createTask();
    await complete(task.id);
    await call('ada', 'PATCH', `/rooms/${room.id}`, { name: 'Coin repas', locale: 'fr' });
    await call('ada', 'DELETE', `/rooms/${room.id}`);

    expect(await historyOf()).toMatchObject([
      { roomId: null, roomName: { fr: 'Coin repas' }, taskName: { fr: 'Nettoyer le four' } },
    ]);
  });

  it('outlives the houses, under their last names', async () => {
    const { room, task } = await createTask();
    await complete(task.id);
    const { houseId } = room;
    await call('ada', 'PATCH', `/houses/${houseId}`, { name: 'Chalet' });
    expect(await historyOf()).toMatchObject([{ house: { id: houseId, name: 'Chalet' } }]);

    await call('ada', 'DELETE', `/houses/${houseId}`);

    expect(await historyOf()).toMatchObject([
      { roomId: null, roomName: { fr: 'Cuisine' }, house: { id: null, name: 'Chalet' } },
    ]);
  });
});

const lastDoneAt = async () => {
  const [room] = (await call('ada', 'GET', '/rooms')).json<TidyRoom[]>();
  return room?.tasks[0]?.lastDoneAt;
};
const preview = async (entryId = '') =>
  (await call('ada', 'GET', `/history/${entryId}/deletion`)).json<unknown>();
const remove = (entryId = '', user = 'ada') => call(user, 'DELETE', `/history/${entryId}`);

describe('deleting from the history', () => {
  it('puts the task back to when it was done before, then to when it was added', async () => {
    const { task } = await createTask();
    const before = ago(48);
    // Done before it was added to the application.
    await complete(task.id, before);
    await complete(task.id);
    const [latest, first] = await historyOf();

    expect(latest?.canDelete).toBe(true);
    expect(await preview(latest?.id)).toEqual({ task: 'REVERTED', lastDoneAt: before });
    expect((await remove(latest?.id)).statusCode).toBe(204);
    expect(await lastDoneAt()).toBe(before);

    expect(await preview(first?.id)).toEqual({ task: 'REVERTED', lastDoneAt: task.lastDoneAt });
    await remove(first?.id);
    expect(await lastDoneAt()).toBe(task.lastDoneAt);
    expect(await historyOf()).toEqual([]);
  });

  it('leaves a task done again since as it is', async () => {
    const { task } = await createTask();
    await complete(task.id, ago(48));
    const done = (await complete(task.id)).json<TidyTask>();
    const [, first] = await historyOf();

    expect(await preview(first?.id)).toEqual({ task: 'UNCHANGED' });
    await remove(first?.id);

    expect(await lastDoneAt()).toBe(done.lastDoneAt);
    expect(await historyOf()).toHaveLength(1);
  });

  it('deletes what was done in places that are gone', async () => {
    const { room, task } = await createTask();
    await complete(task.id);
    await call('ada', 'DELETE', `/houses/${room.houseId}`);
    const [entry] = await historyOf();

    expect(await preview(entry?.id)).toEqual({ task: 'GONE' });
    expect((await remove(entry?.id)).statusCode).toBe(204);
    expect(await historyOf()).toEqual([]);
  });

  it('is refused to anybody else', async () => {
    const { task } = await createTask();
    await complete(task.id);
    const [entry] = await historyOf();

    expect((await remove(entry?.id, 'grace')).json()).toEqual({ code: 'HISTORY_ENTRY_NOT_FOUND' });
    expect((await call('grace', 'GET', `/history/${entry?.id ?? ''}/deletion`)).statusCode).toBe(
      404,
    );
    expect(await historyOf()).toHaveLength(1);
  });

  it('does not stop the next page from loading', async () => {
    const { task } = await createTask();
    await complete(task.id, ago(48));
    await complete(task.id);
    const page = (await call('ada', 'GET', '/history?limit=1')).json<HistoryPage>();

    await remove(page.items[0]?.id);
    const next = await call('ada', 'GET', `/history?cursor=${String(page.nextCursor)}`);

    expect(next.json<HistoryPage>().items).toHaveLength(1);
  });
});

describe('the catalogue', () => {
  const preset = {
    name: { fr: 'Dégivrer', en: 'Defrost' },
    frequency: { every: 6, unit: 'MONTH' },
    difficulty: 'HARD',
    roomTypeIds: ['kitchen', 'garage'],
  };

  it.each([
    ['POST', '/admin/room-types'],
    ['PUT', '/admin/room-types/kitchen'],
    ['DELETE', '/admin/room-types/kitchen'],
    ['POST', '/admin/task-presets'],
    ['PUT', '/admin/task-presets/clean-oven'],
    ['DELETE', '/admin/task-presets/clean-oven'],
  ] as const)('is changed by administrators only (%s %s)', async (method, path) => {
    expect((await call(null, method, path)).statusCode).toBe(401);
    expect((await call('ada', method, path)).statusCode).toBe(403);
  });

  it('creates, changes and deletes tasks', async () => {
    const created = await call('owner', 'POST', '/admin/task-presets', preset);
    const { id } = created.json<{ id: string }>();
    const updated = await call('owner', 'PUT', `/admin/task-presets/${id}`, {
      ...preset,
      difficulty: 'MEDIUM',
      roomTypeIds: ['garage'],
    });
    const deleted = await call('owner', 'DELETE', `/admin/task-presets/${id}`);

    expect(created.statusCode).toBe(201);
    expect(updated.json()).toMatchObject({ difficulty: 'MEDIUM', roomTypeIds: ['garage'] });
    expect(deleted.statusCode).toBe(204);
  });

  it('refuses a task without any room, or with an unknown one', async () => {
    const none = await call('owner', 'POST', '/admin/task-presets', { ...preset, roomTypeIds: [] });
    const unknown = await call('owner', 'POST', '/admin/task-presets', {
      ...preset,
      roomTypeIds: ['attic'],
    });

    expect(none.json()).toEqual({ code: 'INVALID_INPUT' });
    expect(unknown.json()).toEqual({ code: 'ROOM_TYPE_NOT_FOUND' });
  });

  it('keeps the custom room and those some tasks only have', async () => {
    const custom = await call('owner', 'DELETE', '/admin/room-types/custom');
    const used = await call('owner', 'DELETE', '/admin/room-types/garage');
    await call('owner', 'DELETE', '/admin/task-presets/clean-car');
    const freed = await call('owner', 'DELETE', '/admin/room-types/garage');

    expect(custom.json()).toEqual({ code: 'ROOM_TYPE_IS_CUSTOM' });
    expect(used.json()).toEqual({ code: 'ROOM_TYPE_IN_USE' });
    expect(freed.statusCode).toBe(204);
  });

  it('leaves the rooms and tasks of the users as they are', async () => {
    const { room } = await createTask();
    await call('owner', 'PUT', '/admin/room-types/kitchen', { name: { fr: 'A', en: 'B' } });
    await call('owner', 'DELETE', '/admin/task-presets/clean-oven');

    const [after] = (await call('ada', 'GET', '/rooms')).json<TidyRoom[]>();
    const catalog = (await call('ada', 'GET', '/catalog')).json<Catalog>();
    expect(after).toEqual({
      ...room,
      tasks: room.tasks.map((task) => Object.assign(task, { presetId: null })),
    });
    expect(catalog.roomTypes[0]?.name).toEqual({ fr: 'A', en: 'B' });
  });
});
