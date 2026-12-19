import { createFileRoute } from '@tanstack/react-router';

/** Opens the actions of a task; the page of its room shows them. */
export const Route = createFileRoute('/_authenticated/houses/$houseId/rooms/$roomId/tasks/$taskId')(
  {},
);
