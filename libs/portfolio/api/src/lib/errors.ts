import type { PortfolioErrorCode } from '@javel/portfolio-utils';
import type { FastifyReply } from 'fastify';

/** Answers an error the web application can translate. */
export const fail = (
  reply: FastifyReply,
  status: 400 | 401 | 403 | 404 | 409,
  code: PortfolioErrorCode,
) => reply.status(status).send({ code });
