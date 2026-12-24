import { isDebited } from './debited-expenses.ts';

const TODAY = '2026-12-20';
const DEBITED_AT = '2026-12-20T09:30:00.000Z';

describe('isDebited', () => {
  it('is once told, and never before the day of the transaction', () => {
    expect(isDebited({ date: TODAY, debitedAt: DEBITED_AT }, TODAY)).toBe(true);
    expect(isDebited({ date: TODAY, debitedAt: null }, TODAY)).toBe(false);
    expect(isDebited({ date: '2026-12-21', debitedAt: DEBITED_AT }, TODAY)).toBe(false);
  });
});
