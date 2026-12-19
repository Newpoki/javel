import { IMAGE_MAX_SIZE, IMAGE_TYPES, type ImageType } from '@javel/shared-utils/images';
import type { FastifyInstance } from 'fastify';

import { detectImageType } from './image-type.ts';

/** Lets the routes of a plugin take an image as the body of their requests, as is. */
export function acceptImages(app: Pick<FastifyInstance, 'addContentTypeParser'>): void {
  app.addContentTypeParser(
    Object.keys(IMAGE_TYPES),
    { parseAs: 'buffer', bodyLimit: IMAGE_MAX_SIZE },
    (_request, body, done) => {
      done(null, body);
    },
  );
}

/** The image a request carries, whatever type it claims to be; null when it is not one. */
export function readImage(body: unknown): { content: Buffer; contentType: ImageType } | null {
  const contentType = Buffer.isBuffer(body) ? detectImageType(body) : null;
  return Buffer.isBuffer(body) && contentType !== null ? { content: body, contentType } : null;
}
