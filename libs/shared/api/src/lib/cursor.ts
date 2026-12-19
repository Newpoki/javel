import { z } from 'zod';

/** Where a page starts: after what has this date and, among those with the same one, this id. */
export type PageCursor = {
  date: Date;
  id: string;
};

const cursorSchema = z.object({ date: z.iso.datetime(), id: z.string().min(1) });

/** Encodes a page cursor as an opaque, URL-safe string. */
export function encodeCursor({ date, id }: PageCursor): string {
  return Buffer.from(JSON.stringify({ date: date.toISOString(), id })).toString('base64url');
}

/** Decodes a cursor made by {@link encodeCursor}; `null` when it is not one. */
export function decodeCursor(cursor: string): PageCursor | null {
  try {
    const parsed = cursorSchema.safeParse(
      JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8')),
    );
    return parsed.success ? { date: new Date(parsed.data.date), id: parsed.data.id } : null;
  } catch {
    return null;
  }
}
