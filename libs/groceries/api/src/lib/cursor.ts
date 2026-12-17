import { z } from 'zod';

import type { GroceryListCursor } from './repository.ts';

const cursorSchema = z.object({ createdAt: z.iso.datetime(), id: z.string().min(1) });

/** Encodes a page cursor as an opaque, URL-safe string. */
export function encodeCursor({ createdAt, id }: GroceryListCursor): string {
  return Buffer.from(JSON.stringify({ createdAt: createdAt.toISOString(), id })).toString(
    'base64url',
  );
}

/** Decodes a cursor made by {@link encodeCursor}; `null` when it is not one. */
export function decodeCursor(cursor: string): GroceryListCursor | null {
  try {
    const parsed = cursorSchema.safeParse(
      JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8')),
    );
    return parsed.success
      ? { createdAt: new Date(parsed.data.createdAt), id: parsed.data.id }
      : null;
  } catch {
    return null;
  }
}
