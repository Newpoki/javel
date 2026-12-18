import { isAxiosError } from 'axios';

/** Whether `error` is an API response with the given HTTP status. */
export function isHttpError(error: unknown, status: number): boolean {
  return isAxiosError(error) && error.response?.status === status;
}

/** The body of the API response behind `error`, if it is one. */
export function httpErrorBody(error: unknown): unknown {
  return isAxiosError<unknown>(error) ? error.response?.data : undefined;
}
