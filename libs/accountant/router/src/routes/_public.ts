import { createFileRoute } from '@tanstack/react-router';

/** Pathless layout wrapping the pages reachable without being signed in. */
export const Route = createFileRoute('/_public')({});
