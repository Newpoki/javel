import {
  accountantErrorSchema,
  accountBodySchema,
  accountDetailSchema,
  accountListSchema,
  accountParamsSchema,
  accountsQuerySchema,
  transactionBodySchema,
  transactionParamsSchema,
  transactionSchema,
  transferBodySchema,
  updateAccountBodySchema,
  type AccountantErrorCode,
} from '@javel/accountant-utils';
import type { Authenticate } from '@javel/auth-api';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import {
  hasZodFastifySchemaValidationErrors,
  serializerCompiler,
  validatorCompiler,
  type ZodTypeProvider,
} from 'fastify-type-provider-zod';
import { z } from 'zod';

import type { AccountantRepository, AccountantUser } from './repository.ts';

export type AccountantRoutesOptions = {
  repository: AccountantRepository;
  authenticate: Authenticate;
};

const fail = (reply: FastifyReply, status: 400 | 401 | 404, code: AccountantErrorCode) =>
  reply.status(status).send({ code });

/** Answers every route may give, besides its own. */
const errors = {
  400: accountantErrorSchema,
  401: accountantErrorSchema,
  404: accountantErrorSchema,
};

/** Fastify plugin serving the accounts of the signed-in user under `/api/accountant`. */
export async function accountantRoutes(
  fastify: FastifyInstance,
  { repository, authenticate }: AccountantRoutesOptions,
): Promise<void> {
  const app = fastify.withTypeProvider<ZodTypeProvider>();
  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);
  app.setErrorHandler((error, _request, reply) => {
    if (hasZodFastifySchemaValidationErrors(error)) {
      return fail(reply, 400, 'INVALID_INPUT');
    }
    // The other errors are Fastify's to answer.
    throw error;
  });

  // Every route needs a signed-in user; handlers read it from here.
  const users = new WeakMap<FastifyRequest, AccountantUser>();
  app.addHook('onRequest', async (request, reply) => {
    const user = await authenticate(request);
    if (user === null) {
      return fail(reply, 401, 'AUTH_REQUIRED');
    }
    users.set(request, { id: user.id });
    return undefined;
  });
  const userOf = (request: FastifyRequest): AccountantUser => {
    const user = users.get(request);
    if (user === undefined) {
      throw new Error('The request went through without authentication.');
    }
    return user;
  };

  app.get(
    '/api/accountant/accounts',
    {
      schema: { querystring: accountsQuerySchema, response: { 200: accountListSchema, ...errors } },
    },
    (request) => repository.listAccounts(userOf(request), request.query.today),
  );

  app.post(
    '/api/accountant/accounts',
    { schema: { body: accountBodySchema, response: { 201: accountDetailSchema, ...errors } } },
    async (request, reply) =>
      reply.status(201).send(await repository.createAccount(userOf(request), request.body)),
  );

  app.get(
    '/api/accountant/accounts/:accountId',
    { schema: { params: accountParamsSchema, response: { 200: accountDetailSchema, ...errors } } },
    async (request, reply) =>
      (await repository.getAccount(userOf(request), request.params.accountId)) ??
      fail(reply, 404, 'ACCOUNT_NOT_FOUND'),
  );

  app.patch(
    '/api/accountant/accounts/:accountId',
    {
      schema: {
        params: accountParamsSchema,
        body: updateAccountBodySchema,
        response: { 200: accountDetailSchema, ...errors },
      },
    },
    async (request, reply) =>
      (await repository.updateAccount(userOf(request), request.params.accountId, request.body)) ??
      fail(reply, 404, 'ACCOUNT_NOT_FOUND'),
  );

  app.delete(
    '/api/accountant/accounts/:accountId',
    { schema: { params: accountParamsSchema, response: { 204: z.null(), ...errors } } },
    async (request, reply) =>
      (await repository.deleteAccount(userOf(request), request.params.accountId))
        ? reply.status(204).send(null)
        : fail(reply, 404, 'ACCOUNT_NOT_FOUND'),
  );

  app.post(
    '/api/accountant/accounts/:accountId/transactions',
    {
      schema: {
        params: accountParamsSchema,
        body: transactionBodySchema,
        response: { 201: transactionSchema, ...errors },
      },
    },
    async (request, reply) => {
      const transaction = await repository.addTransaction(
        userOf(request),
        request.params.accountId,
        request.body,
      );
      return transaction === null
        ? fail(reply, 404, 'ACCOUNT_NOT_FOUND')
        : reply.status(201).send(transaction);
    },
  );

  app.post(
    '/api/accountant/transfers',
    { schema: { body: transferBodySchema, response: { 204: z.null(), ...errors } } },
    async (request, reply) =>
      (await repository.transfer(userOf(request), request.body))
        ? reply.status(204).send(null)
        : fail(reply, 404, 'ACCOUNT_NOT_FOUND'),
  );

  app.put(
    '/api/accountant/accounts/:accountId/transactions/:transactionId',
    {
      schema: {
        params: transactionParamsSchema,
        body: transactionBodySchema,
        response: { 200: transactionSchema, ...errors },
      },
    },
    async (request, reply) =>
      (await repository.updateTransaction(
        userOf(request),
        request.params.accountId,
        request.params.transactionId,
        request.body,
      )) ?? fail(reply, 404, 'TRANSACTION_NOT_FOUND'),
  );

  app.delete(
    '/api/accountant/accounts/:accountId/transactions/:transactionId',
    { schema: { params: transactionParamsSchema, response: { 204: z.null(), ...errors } } },
    async (request, reply) =>
      (await repository.deleteTransaction(
        userOf(request),
        request.params.accountId,
        request.params.transactionId,
      ))
        ? reply.status(204).send(null)
        : fail(reply, 404, 'TRANSACTION_NOT_FOUND'),
  );
}
