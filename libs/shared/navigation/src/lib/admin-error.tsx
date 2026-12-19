import { ForbiddenError, type ErrorComponentProps } from '@javel/shared-router';

import { AdminForbidden } from './admin-forbidden.tsx';
import { PageError } from './page-error.tsx';

/** Error page of an admin area: tells those who are not administrators that it is not for them. */
export function AdminError(props: ErrorComponentProps) {
  return props.error instanceof ForbiddenError ? <AdminForbidden /> : <PageError {...props} />;
}
