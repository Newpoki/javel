import { isAxiosError } from 'axios';

/** Whether `error` is an API response with the given HTTP status. */
export function isHttpError(error: unknown, status: number): boolean {
  return isAxiosError(error) && error.response?.status === status;
}
