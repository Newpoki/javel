import { decodeCursor, encodeCursor } from './cursor.ts';

describe('page cursors', () => {
  it('round-trips', () => {
    const cursor = { createdAt: new Date('2026-12-17T10:00:00.000Z'), id: 'list-1' };

    expect(decodeCursor(encodeCursor(cursor))).toEqual(cursor);
  });

  it('rejects anything else', () => {
    expect(decodeCursor('not-a-cursor')).toBeNull();
    expect(decodeCursor(Buffer.from('{"id":1}').toString('base64url'))).toBeNull();
  });
});
