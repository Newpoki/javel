import {
  accountantErrorSchema,
  activityPageSchema,
  activityQuerySchema,
  accountBodySchema,
  accountDetailSchema,
  accountListSchema,
  accountOrderBodySchema,
  accountParamsSchema,
  accountShareParamsSchema,
  accountsQuerySchema,
  cardBodySchema,
  cardListSchema,
  cardParamsSchema,
  cardPaymentBodySchema,
  cardSchema,
  createdCardSchema,
  exportBodySchema,
  exportFailureSchema,
  exportRefusalSchema,
  exportResultSchema,
  GOOGLE_EXPORT_SCOPE,
  latestMonth,
  recurrenceBodySchema,
  recurrenceListSchema,
  recurrenceParamsSchema,
  recurrenceSchema,
  recurrenceUpdateSchema,
  stopRecurrenceQuerySchema,
  tagBodySchema,
  tagListSchema,
  tagParamsSchema,
  tagSummarySchema,
  transactionBodySchema,
  transactionParamsSchema,
  transactionSchema,
  transferBodySchema,
  updateAccountBodySchema,
  type AccountantErrorCode,
  type AccountantEvent,
} from '@javel/accountant-utils';
import type { Authenticate, GoogleAccessToken } from '@javel/auth-api';
import { createLiveEvents, decodeCursor, EVENT_STREAM_HEADERS } from '@javel/shared-api';
import { shareBodySchema } from '@javel/shared-utils/sharing';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import {
  hasZodFastifySchemaValidationErrors,
  serializerCompiler,
  validatorCompiler,
  type ZodTypeProvider,
} from 'fastify-type-provider-zod';
import { z } from 'zod';

import {
  bearerToken,
  createCardToken,
  hashCardToken,
  localeOf,
  parisDay,
  paymentMessages,
  readCardPayment,
  REPEATED_PAYMENT_DELAY,
} from './card-payments.ts';
import {
  exportToGoogleSheets,
  ExportStepError,
  GooglePermissionError,
  type Fetch,
} from './google-sheets.ts';
import type {
  AccountantRepository,
  AccountantUser,
  AccountAudience,
  AudienceTarget,
  PayingCard,
} from './repository.ts';

export type AccountantRoutesOptions = {
  repository: AccountantRepository;
  authenticate: Authenticate;
  /** Gives access to the Google files of the user, for the exports. */
  googleAccessToken: GoogleAccessToken;
  /** Calls Google; tests replace it. */
  fetchGoogle?: Fetch;
  /** Waits before each new try to write a document that Google still holds as locked. */
  googleRetryDelays?: readonly number[];
  /** The time it is; tests set it. */
  now?: () => Date;
};

/** What a request may change, read from its parameters and its body. */
const targetSchema = z.object({
  params: z
    .object({
      accountId: z.string().optional(),
      transactionId: z.string().optional(),
      recurrenceId: z.string().optional(),
    })
    .catch({}),
  body: z
    .object({
      sourceAccountId: z.string().optional(),
      destinationAccountId: z.string().optional(),
    })
    .catch({}),
});

/** The accounts, transaction and recurrence a request may change. */
function targetOf(request: FastifyRequest): AudienceTarget {
  const { params, body } = targetSchema.parse({ params: request.params, body: request.body });
  return {
    accountIds: [params.accountId, body.sourceAccountId, body.destinationAccountId].filter(
      (id) => id !== undefined,
    ),
    ...(params.transactionId === undefined ? {} : { transactionId: params.transactionId }),
    ...(params.recurrenceId === undefined ? {} : { recurrenceId: params.recurrenceId }),
  };
}

const CHANGES = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/** Where phones add payments: the only route opened by the token of a card, not by a session. */
const CARD_PAYMENTS_URL = '/api/accountant/card-payments';

/** Room for years of transactions in a single export, in bytes. */
const EXPORT_BODY_LIMIT = 10 * 1024 * 1024;

const fail = (
  reply: FastifyReply,
  status: 400 | 401 | 404 | 409 | 502,
  code: AccountantErrorCode,
) => reply.status(status).send({ code });

/** Answers every route may give, besides its own. */
const errors = {
  400: accountantErrorSchema,
  401: accountantErrorSchema,
  404: accountantErrorSchema,
  409: accountantErrorSchema,
};

/**
 * Fastify plugin serving the accounts of the signed-in user, and those shared with them, under
 * `/api/accountant`.
 */
export async function accountantRoutes(
  fastify: FastifyInstance,
  {
    repository,
    authenticate,
    googleAccessToken,
    fetchGoogle = fetch,
    googleRetryDelays,
    now = () => new Date(),
  }: AccountantRoutesOptions,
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

  // Every route but the one of the cards needs a signed-in user; handlers read it from here.
  const users = new WeakMap<FastifyRequest, AccountantUser>();
  app.addHook('onRequest', async (request, reply) => {
    if (request.routeOptions.url === CARD_PAYMENTS_URL) {
      return undefined;
    }
    const user = await authenticate(request);
    if (user === null) {
      return fail(reply, 401, 'AUTH_REQUIRED');
    }
    users.set(request, { id: user.id, email: user.email });
    return undefined;
  });
  const userOf = (request: FastifyRequest): AccountantUser => {
    const user = users.get(request);
    if (user === undefined) {
      throw new Error('The request went through without authentication.');
    }
    return user;
  };
  /**
   * Live updates: before a change, who can access what it may touch, for those who lose access to
   * be told too; once it went through, they are told, the user among them on their other devices.
   */
  const events = createLiveEvents<AccountantEvent>();
  app.addHook('preClose', async () => {
    events.close();
  });
  const audiences = new WeakMap<FastifyRequest, AccountAudience[]>();
  app.addHook('preHandler', async (request) => {
    if (CHANGES.has(request.method)) {
      try {
        audiences.set(request, await repository.getAudience(targetOf(request)));
      } catch (error) {
        // A problem telling the others about a change must not make it look refused.
        request.log.error(error, 'Could not find who to tell about a change');
      }
    }
  });
  app.addHook('onResponse', async (request, reply) => {
    if (reply.statusCode < 300) {
      for (const { accountId, ...audience } of audiences.get(request) ?? []) {
        events.publish(audience, { accountId });
      }
    }
  });

  app.get(
    '/api/accountant/events',
    // A HEAD request would open a stream nobody reads.
    { exposeHeadRoute: false },
    (request, reply) => reply.headers(EVENT_STREAM_HEADERS).send(events.connect(userOf(request))),
  );

  /** Adds the transactions that recurrences owe, before reading accounts. */
  const catchUp = (request: FastifyRequest) =>
    repository.catchUp(userOf(request), latestMonth(now()));

  app.get(
    '/api/accountant/accounts',
    {
      schema: { querystring: accountsQuerySchema, response: { 200: accountListSchema, ...errors } },
    },
    async (request) => {
      await catchUp(request);
      return repository.listAccounts(userOf(request), request.query.today);
    },
  );

  app.post(
    '/api/accountant/accounts',
    { schema: { body: accountBodySchema, response: { 201: accountDetailSchema, ...errors } } },
    async (request, reply) =>
      reply.status(201).send(await repository.createAccount(userOf(request), request.body)),
  );

  // The order is personal: nobody else is told.
  app.put(
    '/api/accountant/account-order',
    { schema: { body: accountOrderBodySchema, response: { 204: z.null(), ...errors } } },
    async (request, reply) => {
      await repository.reorderAccounts(userOf(request), request.body.accountIds);
      return reply.status(204).send(null);
    },
  );

  app.get(
    '/api/accountant/accounts/:accountId',
    { schema: { params: accountParamsSchema, response: { 200: accountDetailSchema, ...errors } } },
    async (request, reply) => {
      await catchUp(request);
      return (
        (await repository.getAccount(userOf(request), request.params.accountId)) ??
        fail(reply, 404, 'ACCOUNT_NOT_FOUND')
      );
    },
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
    '/api/accountant/accounts/:accountId/shares',
    {
      schema: {
        params: accountParamsSchema,
        body: shareBodySchema,
        response: { 200: accountDetailSchema, ...errors },
      },
    },
    async (request, reply) => {
      const account = await repository.shareAccount(
        userOf(request),
        request.params.accountId,
        request.body.emails,
      );
      if (typeof account === 'string') {
        return fail(reply, 409, account);
      }
      return account ?? fail(reply, 404, 'ACCOUNT_NOT_FOUND');
    },
  );

  app.delete(
    '/api/accountant/accounts/:accountId/shares/:shareId',
    {
      schema: {
        params: accountShareParamsSchema,
        response: { 200: accountDetailSchema, ...errors },
      },
    },
    async (request, reply) =>
      (await repository.removeAccountShare(
        userOf(request),
        request.params.accountId,
        request.params.shareId,
      )) ?? fail(reply, 404, 'SHARE_NOT_FOUND'),
  );

  // The user leaves an account shared with them.
  app.delete(
    '/api/accountant/accounts/:accountId/membership',
    { schema: { params: accountParamsSchema, response: { 204: z.null(), ...errors } } },
    async (request, reply) =>
      (await repository.leaveAccount(userOf(request), request.params.accountId))
        ? reply.status(204).send(null)
        : fail(reply, 404, 'ACCOUNT_NOT_FOUND'),
  );

  app.post(
    '/api/accountant/accounts/:accountId/export',
    {
      bodyLimit: EXPORT_BODY_LIMIT,
      schema: {
        params: accountParamsSchema,
        body: exportBodySchema,
        response: {
          200: exportResultSchema,
          ...errors,
          403: exportRefusalSchema,
          409: exportRefusalSchema,
          502: exportFailureSchema,
        },
      },
    },
    async (request, reply) => {
      const user = userOf(request);
      const { accountId } = request.params;
      const document = await repository.getExportDocument(user, accountId);
      if (document === null) {
        return reply.status(404).send({ code: 'ACCOUNT_NOT_FOUND' as const });
      }
      try {
        const token = await googleAccessToken(request, GOOGLE_EXPORT_SCOPE);
        if (token === null) {
          return await reply.status(403).send({ code: 'GOOGLE_PERMISSION_REQUIRED' as const });
        }
        const outcome = await exportToGoogleSheets({
          fetchGoogle,
          token,
          spreadsheetId: document.spreadsheetId,
          body: request.body,
          onCreated: (spreadsheetId) =>
            repository.setExportDocument(user, accountId, spreadsheetId),
          onWarning: (error) => {
            request.log.warn(error);
          },
          ...(googleRetryDelays === undefined ? {} : { retryDelays: googleRetryDelays }),
        });
        if ('code' in outcome) {
          return await reply.status(409).send(outcome);
        }
        await repository.recordExport(user, accountId, [...outcome.added, ...outcome.replaced]);
        return outcome;
      } catch (error) {
        if (error instanceof GooglePermissionError) {
          return reply.status(403).send({ code: 'GOOGLE_PERMISSION_REQUIRED' as const });
        }
        request.log.error(error);
        return reply.status(502).send({
          code: 'EXPORT_FAILED' as const,
          ...(error instanceof ExportStepError
            ? { step: error.step, ...(error.reason === null ? {} : { reason: error.reason }) }
            : {}),
        });
      }
    },
  );

  app.get(
    '/api/accountant/accounts/:accountId/activity',
    {
      schema: {
        params: accountParamsSchema,
        querystring: activityQuerySchema,
        response: { 200: activityPageSchema, ...errors },
      },
    },
    async (request, reply) => {
      const { cursor, limit } = request.query;
      const decoded = cursor === undefined ? undefined : decodeCursor(cursor);
      if (decoded === null) {
        return fail(reply, 400, 'INVALID_CURSOR');
      }
      return (
        (await repository.listActivity(userOf(request), request.params.accountId, {
          cursor: decoded,
          limit,
        })) ?? fail(reply, 404, 'ACCOUNT_NOT_FOUND')
      );
    },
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

  app.get(
    '/api/accountant/accounts/:accountId/recurrences',
    {
      schema: {
        params: accountParamsSchema,
        response: { 200: recurrenceListSchema, ...errors },
      },
    },
    async (request, reply) =>
      (await repository.listRecurrences(userOf(request), request.params.accountId)) ??
      fail(reply, 404, 'ACCOUNT_NOT_FOUND'),
  );

  app.post(
    '/api/accountant/accounts/:accountId/recurrences',
    {
      schema: {
        params: accountParamsSchema,
        body: recurrenceBodySchema,
        response: { 201: recurrenceSchema, ...errors },
      },
    },
    async (request, reply) => {
      const { accountId } = request.params;
      const { body } = request;
      if (body.kind === 'TRANSFER' && body.destinationAccountId === accountId) {
        return fail(reply, 400, 'INVALID_INPUT');
      }
      const recurrence = await repository.createRecurrence(userOf(request), accountId, body);
      if (recurrence === null) {
        return fail(reply, 404, 'ACCOUNT_NOT_FOUND');
      }
      await catchUp(request);
      return reply.status(201).send(recurrence);
    },
  );

  app.put(
    '/api/accountant/recurrences/:recurrenceId',
    {
      schema: {
        params: recurrenceParamsSchema,
        body: recurrenceUpdateSchema,
        response: { 200: recurrenceSchema, ...errors },
      },
    },
    async (request, reply) => {
      const recurrence = await repository.updateRecurrence(
        userOf(request),
        request.params.recurrenceId,
        request.body,
      );
      if (recurrence === 'INVALID') {
        return fail(reply, 400, 'INVALID_INPUT');
      }
      if (recurrence === null) {
        return fail(reply, 404, 'RECURRENCE_NOT_FOUND');
      }
      // A later last month makes months due again.
      await catchUp(request);
      return recurrence;
    },
  );

  app.delete(
    '/api/accountant/recurrences/:recurrenceId',
    {
      schema: {
        params: recurrenceParamsSchema,
        querystring: stopRecurrenceQuerySchema,
        response: { 204: z.null(), ...errors },
      },
    },
    async (request, reply) =>
      (await repository.stopRecurrence(
        userOf(request),
        request.params.recurrenceId,
        request.query.today,
      ))
        ? reply.status(204).send(null)
        : fail(reply, 404, 'RECURRENCE_NOT_FOUND'),
  );

  app.get(
    '/api/accountant/accounts/:accountId/tags',
    { schema: { params: accountParamsSchema, response: { 200: tagListSchema, ...errors } } },
    async (request, reply) =>
      (await repository.listTags(userOf(request), request.params.accountId)) ??
      fail(reply, 404, 'ACCOUNT_NOT_FOUND'),
  );

  app.post(
    '/api/accountant/accounts/:accountId/tags',
    {
      schema: {
        params: accountParamsSchema,
        body: tagBodySchema,
        response: { 201: tagSummarySchema, ...errors },
      },
    },
    async (request, reply) => {
      const tag = await repository.createTag(
        userOf(request),
        request.params.accountId,
        request.body,
      );
      if (tag === null) {
        return fail(reply, 404, 'ACCOUNT_NOT_FOUND');
      }
      return tag === 'TAKEN' ? fail(reply, 409, 'TAG_NAME_TAKEN') : reply.status(201).send(tag);
    },
  );

  app.put(
    '/api/accountant/accounts/:accountId/tags/:tagId',
    {
      schema: {
        params: tagParamsSchema,
        body: tagBodySchema,
        response: { 200: tagSummarySchema, ...errors },
      },
    },
    async (request, reply) => {
      const { accountId, tagId } = request.params;
      const tag = await repository.updateTag(userOf(request), accountId, tagId, request.body);
      if (tag === 'TAKEN') {
        return fail(reply, 409, 'TAG_NAME_TAKEN');
      }
      return tag ?? fail(reply, 404, 'TAG_NOT_FOUND');
    },
  );

  app.delete(
    '/api/accountant/accounts/:accountId/tags/:tagId',
    { schema: { params: tagParamsSchema, response: { 204: z.null(), ...errors } } },
    async (request, reply) =>
      (await repository.deleteTag(userOf(request), request.params.accountId, request.params.tagId))
        ? reply.status(204).send(null)
        : fail(reply, 404, 'TAG_NOT_FOUND'),
  );

  app.get(
    '/api/accountant/accounts/:accountId/cards',
    { schema: { params: accountParamsSchema, response: { 200: cardListSchema, ...errors } } },
    async (request, reply) =>
      (await repository.listCards(userOf(request), request.params.accountId)) ??
      fail(reply, 404, 'ACCOUNT_NOT_FOUND'),
  );

  app.post(
    '/api/accountant/accounts/:accountId/cards',
    {
      schema: {
        params: accountParamsSchema,
        body: cardBodySchema,
        response: { 201: createdCardSchema, ...errors },
      },
    },
    async (request, reply) => {
      const token = createCardToken();
      const card = await repository.createCard(
        userOf(request),
        request.params.accountId,
        request.body,
        hashCardToken(token),
      );
      return card === null
        ? fail(reply, 404, 'ACCOUNT_NOT_FOUND')
        : reply.status(201).send({ card, token });
    },
  );

  app.put(
    '/api/accountant/accounts/:accountId/cards/:cardId',
    {
      schema: {
        params: cardParamsSchema,
        body: cardBodySchema,
        response: { 200: cardSchema, ...errors },
      },
    },
    async (request, reply) => {
      const { accountId, cardId } = request.params;
      return (
        (await repository.updateCard(userOf(request), accountId, cardId, request.body)) ??
        fail(reply, 404, 'CARD_NOT_FOUND')
      );
    },
  );

  app.delete(
    '/api/accountant/accounts/:accountId/cards/:cardId',
    { schema: { params: cardParamsSchema, response: { 204: z.null(), ...errors } } },
    async (request, reply) =>
      (await repository.deleteCard(
        userOf(request),
        request.params.accountId,
        request.params.cardId,
      ))
        ? reply.status(204).send(null)
        : fail(reply, 404, 'CARD_NOT_FOUND'),
  );

  /** The card of each payment, found by its token before reading anything else. */
  const payingCards = new WeakMap<FastifyRequest, PayingCard>();
  app.post(
    CARD_PAYMENTS_URL,
    {
      schema: { body: cardPaymentBodySchema },
      // Answers are sentences, which the phone shows as they are.
      onRequest: async (request, reply) => {
        const token = bearerToken(request.headers.authorization);
        const card =
          token === null ? null : await repository.findCardByTokenHash(hashCardToken(token));
        if (card === null) {
          return reply
            .status(401)
            .send(paymentMessages[localeOf(request.headers['accept-language'])].unknownCard);
        }
        payingCards.set(request, card);
        return undefined;
      },
    },
    async (request, reply) => {
      const card = payingCards.get(request);
      if (card === undefined) {
        throw new Error('The payment went through without its card.');
      }
      const { account, user } = card;
      const messages = paymentMessages[localeOf(request.headers['accept-language'])];
      const { amount, merchant } = readCardPayment(request.body);
      if (amount === null) {
        return reply.status(422).send(messages.noAmount(merchant, account.name));
      }
      const label = merchant || messages.label(card.lastDigits);
      const moment = now();
      const isRepeated = await repository.hasCardPayment(
        card.id,
        { label, amount },
        new Date(moment.getTime() - REPEATED_PAYMENT_DELAY),
      );
      const transaction = await repository.addTransaction(
        user,
        account.id,
        { kind: 'EXPENSE', label, amount, date: parisDay(moment), tags: [] },
        card.id,
      );
      if (transaction === null) {
        // The user no longer reaches the account.
        return reply.status(401).send(messages.unknownCard);
      }
      audiences.set(request, await repository.getAudience({ accountIds: [account.id] }));
      return reply
        .status(201)
        .send((isRepeated ? messages.repeated : messages.added)(amount, merchant, account.name));
    },
  );
}
