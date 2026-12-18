import { httpClient } from '@javel/shared-data';

/**
 * The browser calls the API on the origin of the page. The server rendering the
 * pages has no such origin: it calls the API directly, at `API_ORIGIN`.
 */
export function setApiOrigin(): void {
  if (typeof window === 'undefined') {
    const origin = process.env['API_ORIGIN'] ?? 'http://localhost:3000';
    httpClient.defaults.baseURL = `${origin}/api`;
  }
}
