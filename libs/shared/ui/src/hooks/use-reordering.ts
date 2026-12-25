import { useTranslation } from '@javel/shared-i18n';
import { useEffect, useState } from 'react';

import { toast } from '../components/sonner.tsx';
import { useTapOutside } from './use-tap-outside.ts';

export type ReorderingOptions = {
  /** Whether there is anything to reorder. */
  enabled: boolean;
  /** Saves the order, given the ids of the items; the page shows them in that order once done. */
  onSave: (ids: readonly string[]) => Promise<unknown>;
};

export type Reordering = {
  /** The ids of the items in the order being chosen; undefined while they are not reordered. */
  order: readonly string[] | undefined;
  setOrder: (order: readonly string[]) => void;
  saving: boolean;
  save: () => void;
};

/**
 * The order that the user is giving to the items of a `ReorderableList`. A `SaveOrderButton` saves
 * it, as does a tap anywhere but on an item; leaving the page another way or pressing Escape gives
 * it up.
 */
export function useReordering({ enabled, onSave }: ReorderingOptions): Reordering {
  const { t } = useTranslation('common');
  const [chosen, setOrder] = useState<readonly string[]>();
  const [saving, setSaving] = useState(false);
  const order = enabled ? chosen : undefined;
  const editable = order !== undefined && !saving;

  useEffect(() => {
    if (!editable) {
      return undefined;
    }
    const cancel = (event: KeyboardEvent) => {
      // Escape first drops the item moved with the keyboard.
      if (event.key === 'Escape' && !event.defaultPrevented) {
        setOrder(undefined);
      }
    };
    document.addEventListener('keydown', cancel);
    return () => {
      document.removeEventListener('keydown', cancel);
    };
  }, [editable]);

  const saveOrder = async (ids: readonly string[]) => {
    setSaving(true);
    try {
      await onSave(ids);
      setOrder(undefined);
    } catch {
      toast.error(t('reordering.failed'));
    }
    setSaving(false);
  };
  const save = () => {
    if (order !== undefined && !saving) {
      void saveOrder(order);
    }
  };

  useTapOutside({
    enabled: editable,
    // Closing the message of a failure must not try again.
    inside: '[data-reorder-control], [data-sonner-toaster]',
    onTap: save,
  });

  return { order, setOrder, saving, save };
}
