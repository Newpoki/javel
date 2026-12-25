import type { AccountSummary } from '@javel/accountant-utils';
import { clickHiddenSwitch, LONG_PRESS_VIBRATION, vibrate } from '@javel/shared-ui/lib/haptics';
import { cn } from '@javel/shared-utils';
import { domMax, LazyMotion, MotionConfig, useDragControls } from 'motion/react';
import { Reorder } from 'motion/react-m';
import { useEffect, useMemo, useRef, useState } from 'react';

import { AccountCard } from './account-card.tsx';
import { useLongPress } from './use-long-press.ts';

export type ReorderableAccountsProps = {
  accounts: readonly AccountSummary[];
  /** The ids of the accounts in the order being chosen; undefined while they are not reordered. */
  order: readonly string[] | undefined;
  onOrderChange: (order: readonly string[]) => void;
};

/**
 * The accounts of the user. Holding one makes them all wiggle, as the icons of an iPhone: they can
 * then be dragged, the one held at once, or moved with the keyboard (Space, then the arrows).
 */
export function ReorderableAccounts({ accounts, order, onOrderChange }: ReorderableAccountsProps) {
  const reordering = order !== undefined;
  const list = useRef<HTMLUListElement>(null);

  // Accounts may come and go meanwhile, being shared.
  const ordered = useMemo(() => {
    if (order === undefined) {
      return accounts;
    }
    const placed = order.flatMap((id) => accounts.find((account) => account.id === id) ?? []);
    return [...placed, ...accounts.filter(({ id }) => !order.includes(id))];
  }, [accounts, order]);
  const ids = useMemo(() => ordered.map(({ id }) => id), [ordered]);

  // The finger that held an account goes on dragging it: the page must not scroll instead. Safari
  // only listens to handlers that were there when the finger came down, so this one always is.
  const isReordering = useRef(reordering);
  useEffect(() => {
    isReordering.current = reordering;
  }, [reordering]);
  useEffect(() => {
    const element = list.current;
    const keepStill = (event: TouchEvent) => {
      if (isReordering.current && event.cancelable) {
        event.preventDefault();
      }
    };
    element?.addEventListener('touchmove', keepStill, { passive: false });
    return () => {
      element?.removeEventListener('touchmove', keepStill);
    };
  }, []);

  return (
    <LazyMotion features={domMax} strict>
      <MotionConfig reducedMotion="user">
        <Reorder.Group
          ref={list}
          axis="xy"
          values={ids}
          onReorder={onOrderChange}
          className="grid grid-cols-1 gap-3 md:grid-cols-2"
        >
          {ordered.map((account) => (
            <ReorderableAccount
              key={account.id}
              account={account}
              reordering={reordering}
              onHold={() => {
                onOrderChange(ids);
              }}
            />
          ))}
        </Reorder.Group>
      </MotionConfig>
    </LazyMotion>
  );
}

type ReorderableAccountProps = {
  account: AccountSummary;
  reordering: boolean;
  /** Called when the account was held long enough to reorder them all. */
  onHold: () => void;
};

function ReorderableAccount({ account, reordering, onHold }: ReorderableAccountProps) {
  const dragControls = useDragControls();
  const [lifted, setLifted] = useState(false);
  const { onPointerDown, onContextMenu, ...longPress } = useLongPress((event) => {
    vibrate(LONG_PRESS_VIBRATION);
    clickHiddenSwitch();
    setLifted(true);
    onHold();
    dragControls.start(event);
  });

  useEffect(() => {
    if (!lifted) {
      return undefined;
    }
    const drop = () => {
      setLifted(false);
    };
    window.addEventListener('pointerup', drop);
    window.addEventListener('pointercancel', drop);
    return () => {
      window.removeEventListener('pointerup', drop);
      window.removeEventListener('pointercancel', drop);
    };
  }, [lifted]);

  return (
    <Reorder.Item
      value={account.id}
      layout="position"
      dragControls={dragControls}
      dragListener={reordering}
      // Out of this mode, only the link takes the focus.
      {...(reordering ? {} : { tabIndex: undefined })}
      {...longPress}
      onPointerDown={(event) => {
        if (reordering) {
          setLifted(true);
        } else {
          onPointerDown(event);
        }
      }}
      onContextMenu={(event) => {
        if (reordering) {
          event.preventDefault();
        } else {
          onContextMenu(event);
        }
      }}
      className={cn(
        'group/account rounded-xl outline-none select-none [-webkit-touch-callout:none] focus-visible:ring-3 focus-visible:ring-ring/50',
        reordering && 'cursor-grab active:cursor-grabbing',
      )}
    >
      {/* Apart from the item, whose own transform follows the finger. */}
      <div
        className={cn(
          'rounded-xl transition-[scale,box-shadow] duration-200 motion-reduce:transition-none',
          reordering && 'motion-reduce:ring-2 motion-reduce:ring-ring',
          reordering &&
            !lifted &&
            'animate-wiggle group-even/account:[animation-delay:-0.12s,-0.05s] group-even/account:[animation-duration:0.135s,0.15s] group-nth-[3n]/account:[animation-delay:-0.07s,-0.11s] group-nth-[3n]/account:[animation-duration:0.128s,0.16s] motion-reduce:animate-none',
          lifted && 'scale-103 shadow-lg',
        )}
      >
        <AccountCard account={account} reordering={reordering} />
      </div>
    </Reorder.Item>
  );
}
