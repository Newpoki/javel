import { AxiosError, AxiosHeaders } from 'axios';

import { httpErrorBody, isHttpError } from './http-error.ts';

function responseError(status: number) {
  return new AxiosError('Request failed', 'ERR_BAD_REQUEST', undefined, undefined, {
    status,
    statusText: '',
    data: { code: 'OOPS' },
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

describe('httpErrorBody', () => {
  it('returns the body of API responses only', () => {
    expect(httpErrorBody(responseError(400))).toEqual({ code: 'OOPS' });
    expect(httpErrorBody(new Error('Network down'))).toBeUndefined();
  });
});
