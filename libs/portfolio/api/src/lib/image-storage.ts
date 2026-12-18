import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

/** Where the files of the uploaded images are kept. */
export type ImageStorage = {
  save(fileName: string, content: Buffer): Promise<void>;
  /** The content of a file; null when it does not exist. */
  read(fileName: string): Promise<Buffer | null>;
  remove(fileName: string): Promise<void>;
};

/** Names given by the API: an identifier and an extension, never a path. */
const FILE_NAME = /^[\w-]+\.[a-z]+$/u;

function isMissingFile(error: unknown): boolean {
  return error instanceof Error && 'code' in error && error.code === 'ENOENT';
}

/** Keeps the images in a folder of the server, created when needed. */
export function createDiskImageStorage(directory: string): ImageStorage {
  const pathOf = (fileName: string) => {
    if (!FILE_NAME.test(fileName)) {
      throw new Error(`Invalid image file name: ${fileName}`);
    }
    return join(directory, fileName);
  };

  return {
    async save(fileName, content) {
      const path = pathOf(fileName);
      await mkdir(directory, { recursive: true });
      await writeFile(path, content);
    },
    async read(fileName) {
      try {
        return await readFile(pathOf(fileName));
      } catch (error) {
        if (isMissingFile(error)) {
          return null;
        }
        throw error;
      }
    },
    async remove(fileName) {
      await rm(pathOf(fileName), { force: true });
    },
  };
}

/** Keeps the images in memory, for tests; `files` lets them see what is stored. */
export function createInMemoryImageStorage(): ImageStorage & { files: Map<string, Buffer> } {
  const files = new Map<string, Buffer>();
  return {
    files,
    async save(fileName, content) {
      files.set(fileName, content);
    },
    async read(fileName) {
      return files.get(fileName) ?? null;
    },
    async remove(fileName) {
      files.delete(fileName);
    },
  };
}
