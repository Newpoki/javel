import { createFileRoute } from '@tanstack/react-router';

/** Settings are open to everyone: the language and theme apply before signing in too. */
export const Route = createFileRoute('/_public/settings')({});
