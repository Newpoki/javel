import { createFormHookContexts } from '@tanstack/react-form';

/** Gives the fields of a form access to the value they edit. */
export const { fieldContext, formContext, useFieldContext } = createFormHookContexts();
