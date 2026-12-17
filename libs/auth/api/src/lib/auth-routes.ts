import { fromNodeHeaders } from 'better-auth/node';
import type { FastifyInstance } from 'fastify';

import type { Auth } from './create-auth.ts';

export type AuthRoutesOptions = {
  auth: Auth;
};

/** Fastify plugin forwarding every `/api/auth/*` request to Better Auth. */
export async function authRoutes(app: FastifyInstance, { auth }: AuthRoutesOptions): Promise<void> {
  app.route({
    method: ['GET', 'POST'],
    url: '/api/auth/*',
    handler: async (request, reply) => {
      const url = new URL(request.url, `${request.protocol}://${request.host}`);
      const body = request.body === undefined ? undefined : JSON.stringify(request.body);
      const response = await auth.handler(
        new Request(url, {
          method: request.method,
          headers: fromNodeHeaders(request.headers),
          ...(body === undefined ? {} : { body }),
        }),
      );

      reply.status(response.status);
      for (const [name, value] of response.headers) {
        if (name !== 'set-cookie') {
          reply.header(name, value);
        }
      }
      // Several cookies may be set at once; they must stay separate headers.
      const cookies = response.headers.getSetCookie();
      if (cookies.length > 0) {
        reply.header('set-cookie', cookies);
      }
      return reply.send(response.body === null ? null : await response.text());
    },
  });
}
