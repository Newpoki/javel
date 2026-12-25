import type { Authenticate } from '@javel/auth-api';
import {
  createGroceryListBodySchema,
  groceryListDetailSchema,
  groceryListOrderBodySchema,
  groceryListPageSchema,
  groceryListParamsSchema,
  groceryListShareParamsSchema,
  groceryListsQuerySchema,
  groceryListSummarySchema,
  groceryProductParamsSchema,
  groceryProductSchema,
  renameGroceryListBodySchema,
  saveGroceryProductsBodySchema,
  setAllProductsCheckedBodySchema,
  setProductCheckedBodySchema,
  updateGroceryProductBodySchema,
  type GroceryListEvent,
} from '@javel/groceries-utils';
import { createLiveEvents, decodeCursor, EVENT_STREAM_HEADERS } from '@javel/shared-api';
import { shareBodySchema, type Audience } from '@javel/shared-utils/sharing';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import {
  serializerCompiler,
  validatorCompiler,
  type ZodTypeProvider,
} from 'fastify-type-provider-zod';
import { z } from 'zod';

import type { GroceryRepository, GroceryUser } from './repository.ts';

export type GroceryRoutesOptions = {
  repository: GroceryRepository;
  authenticate: Authenticate;
};

/** Error bodies carry a code only: the web application translates it. */
const errorSchema = z.object({
  code: z.enum([
    'AUTH_REQUIRED',
    'GROCERY_LIST_NOT_FOUND',
    'PRODUCT_NOT_FOUND',
    'PRODUCT_LABEL_TAKEN',
    'INVALID_CURSOR',
    'OWN_EMAIL',
    'TOO_MANY_MEMBERS',
    'SHARE_NOT_FOUND',
  ]),
});
type ErrorCode = z.infer<typeof errorSchema>['code'];

const fail = (reply: FastifyReply, status: 400 | 401 | 404 | 409, code: ErrorCode) =>
  reply.status(status).send({ code });

/** Fastify plugin serving the grocery lists of the signed-in user under `/api/grocery-lists`. */
export async function groceryRoutes(
  fastify: FastifyInstance,
  { repository, authenticate }: GroceryRoutesOptions,
): Promise<void> {
  const app = fastify.withTypeProvider<ZodTypeProvider>();
  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);

  // Every route needs a signed-in user; handlers read it from here.
  const users = new WeakMap<FastifyRequest, GroceryUser>();
  app.addHook('preHandler', async (request, reply) => {
    const user = await authenticate(request);
    if (user === null) {
      return fail(reply, 401, 'AUTH_REQUIRED');
    }
    users.set(request, { id: user.id, email: user.email });
    return undefined;
  });
  const userOf = (request: FastifyRequest): GroceryUser => {
    const user = users.get(request);
    if (user === undefined) {
      throw new Error('The request went through without authentication.');
    }
    return user;
  };

  const events = createLiveEvents<GroceryListEvent>();
  app.addHook('preClose', async () => {
    events.close();
  });
  /**
   * Tells the people of a list that it changed. Those who could access it before are given when
   * the change takes it away from some of them.
   */
  const announce = async (
    request: FastifyRequest,
    groceryListId: string,
    before?: Audience | null,
  ) => {
    try {
      const audience = before ?? (await repository.getAudience(groceryListId));
      if (audience !== null) {
        events.publish(audience, { groceryListId });
      }
    } catch (error) {
      // The change is saved: failing to tell the others must not make it look refused.
      request.log.error(error);
    }
  };

  app.get(
    '/api/grocery-lists/events',
    // A HEAD request would open a stream nobody reads.
    { exposeHeadRoute: false },
    (request, reply) => reply.headers(EVENT_STREAM_HEADERS).send(events.connect(userOf(request))),
  );

  app.get(
    '/api/grocery-lists',
    {
      schema: {
        querystring: groceryListsQuerySchema,
        response: { 200: groceryListPageSchema, 400: errorSchema, 401: errorSchema },
      },
    },
    async (request, reply) => {
      const { cursor, limit } = request.query;
      const decoded = cursor === undefined ? undefined : decodeCursor(cursor);
      if (decoded === null) {
        return fail(reply, 400, 'INVALID_CURSOR');
      }
      return repository.listGroceryLists(userOf(request), { cursor: decoded, limit });
    },
  );

  app.post(
    '/api/grocery-lists',
    {
      schema: {
        body: createGroceryListBodySchema,
        response: { 201: groceryListSummarySchema, 401: errorSchema },
      },
    },
    async (request, reply) => {
      const list = await repository.createGroceryList(userOf(request), request.body.name);
      return reply.status(201).send(list);
    },
  );

  // The order is personal: nobody else is told.
  app.put(
    '/api/grocery-lists/order',
    { schema: { body: groceryListOrderBodySchema, response: { 204: z.null(), 401: errorSchema } } },
    async (request, reply) => {
      await repository.reorderGroceryLists(userOf(request), request.body.groceryListIds);
      return reply.status(204).send(null);
    },
  );

  app.get(
    '/api/grocery-lists/:groceryListId',
    {
      schema: {
        params: groceryListParamsSchema,
        response: { 200: groceryListDetailSchema, 401: errorSchema, 404: errorSchema },
      },
    },
    async (request, reply) => {
      const list = await repository.getGroceryList(userOf(request), request.params.groceryListId);
      return list ?? fail(reply, 404, 'GROCERY_LIST_NOT_FOUND');
    },
  );

  app.patch(
    '/api/grocery-lists/:groceryListId',
    {
      schema: {
        params: groceryListParamsSchema,
        body: renameGroceryListBodySchema,
        response: { 200: groceryListDetailSchema, 401: errorSchema, 404: errorSchema },
      },
    },
    async (request, reply) => {
      const list = await repository.renameGroceryList(
        userOf(request),
        request.params.groceryListId,
        request.body.name,
      );
      if (list === null) {
        return fail(reply, 404, 'GROCERY_LIST_NOT_FOUND');
      }
      await announce(request, request.params.groceryListId);
      return list;
    },
  );

  app.delete(
    '/api/grocery-lists/:groceryListId',
    {
      schema: {
        params: groceryListParamsSchema,
        response: { 204: z.null(), 401: errorSchema, 404: errorSchema },
      },
    },
    async (request, reply) => {
      const audience = await repository.getAudience(request.params.groceryListId);
      const deleted = await repository.deleteGroceryList(
        userOf(request),
        request.params.groceryListId,
      );
      if (!deleted) {
        return fail(reply, 404, 'GROCERY_LIST_NOT_FOUND');
      }
      await announce(request, request.params.groceryListId, audience);
      return reply.status(204).send(null);
    },
  );

  app.patch(
    '/api/grocery-lists/:groceryListId/products',
    {
      schema: {
        params: groceryListParamsSchema,
        body: setAllProductsCheckedBodySchema,
        response: { 200: groceryListDetailSchema, 401: errorSchema, 404: errorSchema },
      },
    },
    async (request, reply) => {
      const list = await repository.setAllProductsChecked(
        userOf(request),
        request.params.groceryListId,
        request.body.checked,
      );
      if (list === null) {
        return fail(reply, 404, 'GROCERY_LIST_NOT_FOUND');
      }
      await announce(request, request.params.groceryListId);
      return list;
    },
  );

  app.put(
    '/api/grocery-lists/:groceryListId/products',
    {
      schema: {
        params: groceryListParamsSchema,
        body: saveGroceryProductsBodySchema,
        response: { 200: groceryListDetailSchema, 401: errorSchema, 404: errorSchema },
      },
    },
    async (request, reply) => {
      const list = await repository.saveProducts(
        userOf(request),
        request.params.groceryListId,
        request.body,
      );
      if (list === null) {
        return fail(reply, 404, 'GROCERY_LIST_NOT_FOUND');
      }
      await announce(request, request.params.groceryListId);
      return list;
    },
  );

  app.delete(
    '/api/grocery-lists/:groceryListId/products/:productId',
    {
      schema: {
        params: groceryProductParamsSchema,
        response: { 204: z.null(), 401: errorSchema, 404: errorSchema },
      },
    },
    async (request, reply) => {
      const deleted = await repository.deleteProduct(
        userOf(request),
        request.params.groceryListId,
        request.params.productId,
      );
      if (!deleted) {
        return fail(reply, 404, 'PRODUCT_NOT_FOUND');
      }
      await announce(request, request.params.groceryListId);
      return reply.status(204).send(null);
    },
  );

  app.put(
    '/api/grocery-lists/:groceryListId/products/:productId',
    {
      schema: {
        params: groceryProductParamsSchema,
        body: updateGroceryProductBodySchema,
        response: {
          200: groceryProductSchema,
          401: errorSchema,
          404: errorSchema,
          409: errorSchema,
        },
      },
    },
    async (request, reply) => {
      const product = await repository.updateProduct(
        userOf(request),
        request.params.groceryListId,
        request.params.productId,
        request.body,
      );
      if (product === 'LABEL_TAKEN') {
        return fail(reply, 409, 'PRODUCT_LABEL_TAKEN');
      }
      if (product === null) {
        return fail(reply, 404, 'PRODUCT_NOT_FOUND');
      }
      await announce(request, request.params.groceryListId);
      return product;
    },
  );

  app.patch(
    '/api/grocery-lists/:groceryListId/products/:productId',
    {
      schema: {
        params: groceryProductParamsSchema,
        body: setProductCheckedBodySchema,
        response: { 200: groceryProductSchema, 401: errorSchema, 404: errorSchema },
      },
    },
    async (request, reply) => {
      const product = await repository.setProductChecked(
        userOf(request),
        request.params.groceryListId,
        request.params.productId,
        request.body.checked,
      );
      if (product === null) {
        return fail(reply, 404, 'PRODUCT_NOT_FOUND');
      }
      await announce(request, request.params.groceryListId);
      return product;
    },
  );

  app.post(
    '/api/grocery-lists/:groceryListId/shares',
    {
      schema: {
        params: groceryListParamsSchema,
        body: shareBodySchema,
        response: {
          200: groceryListDetailSchema,
          401: errorSchema,
          404: errorSchema,
          409: errorSchema,
        },
      },
    },
    async (request, reply) => {
      const list = await repository.shareGroceryList(
        userOf(request),
        request.params.groceryListId,
        request.body.emails,
      );
      if (typeof list === 'string') {
        return fail(reply, 409, list);
      }
      if (list === null) {
        return fail(reply, 404, 'GROCERY_LIST_NOT_FOUND');
      }
      await announce(request, request.params.groceryListId);
      return list;
    },
  );

  app.delete(
    '/api/grocery-lists/:groceryListId/shares/:shareId',
    {
      schema: {
        params: groceryListShareParamsSchema,
        response: { 200: groceryListDetailSchema, 401: errorSchema, 404: errorSchema },
      },
    },
    async (request, reply) => {
      const audience = await repository.getAudience(request.params.groceryListId);
      const list = await repository.removeShare(
        userOf(request),
        request.params.groceryListId,
        request.params.shareId,
      );
      if (list === null) {
        return fail(reply, 404, 'SHARE_NOT_FOUND');
      }
      await announce(request, request.params.groceryListId, audience);
      return list;
    },
  );

  // The user leaves a list shared with them.
  app.delete(
    '/api/grocery-lists/:groceryListId/membership',
    {
      schema: {
        params: groceryListParamsSchema,
        response: { 204: z.null(), 401: errorSchema, 404: errorSchema },
      },
    },
    async (request, reply) => {
      const audience = await repository.getAudience(request.params.groceryListId);
      const left = await repository.leaveGroceryList(userOf(request), request.params.groceryListId);
      if (!left) {
        return fail(reply, 404, 'GROCERY_LIST_NOT_FOUND');
      }
      await announce(request, request.params.groceryListId, audience);
      return reply.status(204).send(null);
    },
  );
}
