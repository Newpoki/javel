import {
  accountQueryOptions,
  accountsQueryOptions,
  isAccountNotFound,
  tagsQueryOptions,
} from '@javel/accountant-data';
import { EXPORT_NAME_MAX_LENGTH, exportChoicesSchema } from '@javel/accountant-utils';
import { localDay } from '@javel/shared-utils/days';
import { createFileRoute, notFound } from '@tanstack/react-router';
import { z } from 'zod';

/**
 * What the page shows, its dashboard when left out or the detail of its transactions. Then an
 * export waiting for the user to come back from Google, who asked them for access: what they
 * chose, then `error` if they refused. Anything else in the address is left out.
 */
const searchSchema = z.object({
  view: z.enum(['dashboard', 'operations']).optional().catch(undefined),
  export: exportChoicesSchema
    .extend({ documentName: z.string().max(EXPORT_NAME_MAX_LENGTH).optional() })
    .optional()
    .catch(undefined),
  error: z.string().optional().catch(undefined),
});

export const Route = createFileRoute('/_authenticated/accounts/$accountId')({
  validateSearch: searchSchema,
  loader: async ({ context, params }) => {
    try {
      await Promise.all([
        context.queryClient.ensureQueryData(accountQueryOptions(params.accountId)),
        // Where money can be transferred.
        context.queryClient.ensureQueryData(accountsQueryOptions(localDay(new Date()))),
        context.queryClient.ensureQueryData(tagsQueryOptions(params.accountId)),
      ]);
    } catch (error) {
      // Accounts of other users answer 404 too: they do not exist for this user.
      if (isAccountNotFound(error)) {
        throw notFound();
      }
      throw error;
    }
  },
});
