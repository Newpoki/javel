import { AxiosError, AxiosHeaders } from 'axios';

import { isHttpError } from './http-error.ts';

function responseError(status: number) {
  return new AxiosError('Request failed', 'ERR_BAD_REQUEST', undefined, undefined, {
    status,
    statusText: '',
    data: null,
    headers: {},
    config: { headers: new AxiosHeaders() },
  });
}

describe('isHttpError', () => {
  it('matches API responses by status', () => {
    expect(isHttpError(responseError(404), 404)).toBe(true);
    expect(isHttpError(responseError(500), 404)).toBe(false);
  });

  it('ignores other errors', () => {
    expect(isHttpError(new Error('Network down'), 404)).toBe(false);
    expect(isHttpError(null, 404)).toBe(false);
  });
});
