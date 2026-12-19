export { QueryClientProvider, type QueryClient, type QueryKey } from '@tanstack/react-query';

export { httpClient } from './lib/http-client.ts';
export { httpErrorBody, isHttpError } from './lib/http-error.ts';
export { createQueryClient } from './lib/query-client.ts';
export { useLiveEvents, type UseLiveEventsOptions } from './lib/use-live-events.ts';
