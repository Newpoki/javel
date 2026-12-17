import { httpClient } from '@javel/shared-data';
import { queryOptions, useQuery } from '@tanstack/react-query';
import { z } from 'zod';

const userSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.email(),
  image: z.string().nullish(),
});

const sessionSchema = z
  .object({
    user: userSchema,
    session: z.object({
      id: z.string(),
      expiresAt: z.coerce.date(),
    }),
  })
  .nullable();

export type User = z.infer<typeof userSchema>;
export type Session = z.infer<typeof sessionSchema>;

/** Fetches the current session; `null` when nobody is signed in. */
export async function fetchSession(): Promise<Session> {
  const response = await httpClient.get<unknown>('/auth/get-session');
  return sessionSchema.parse(response.data);
}

export const sessionQueryOptions = queryOptions({
  queryKey: ['auth', 'session'],
  queryFn: fetchSession,
});

/** Current session, `null` while loading or when nobody is signed in. */
export function useSession(): Session {
  const { data } = useQuery(sessionQueryOptions);
  return data ?? null;
}
