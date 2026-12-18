import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { createDiskImageStorage } from './image-storage.ts';

let directory: string;

beforeEach(async () => {
  directory = await mkdtemp(join(tmpdir(), 'portfolio-images-'));
});
afterEach(async () => {
  await rm(directory, { recursive: true });
});

describe('disk image storage', () => {
  it('saves, reads and removes files, creating its folder', async () => {
    const storage = createDiskImageStorage(join(directory, 'uploads'));

    await storage.save('a-1.png', Buffer.from('content'));
    expect((await storage.read('a-1.png'))?.toString()).toBe('content');

    await storage.remove('a-1.png');
    expect(await storage.read('a-1.png')).toBeNull();
    await expect(storage.remove('a-1.png')).resolves.toBeUndefined();
  });

  it('never leaves its folder', async () => {
    const storage = createDiskImageStorage(directory);

    await expect(storage.save('../escaped.png', Buffer.from(''))).rejects.toThrow(/Invalid/u);
    await expect(storage.read('../../etc/passwd')).rejects.toThrow(/Invalid/u);
  });
});
