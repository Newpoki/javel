import { create, type AxiosInstance } from 'axios';

/**
 * HTTP client for the Javel API.
 *
 * Requests target the same origin (`/api`, proxied to the API in development)
 * and carry cookies, which hold the session.
 */
export const httpClient: AxiosInstance = create({
  baseURL: '/api',
  withCredentials: true,
  headers: {
    Accept: 'application/json',
  },
});
