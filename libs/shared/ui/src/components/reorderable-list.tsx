import { useTranslation } from '@javel/shared-i18n';
import { cn } from 'cn';
import { domMax, LazyMotion, MotionConfig, useDragControls } from 'motion/react';
import { Reorder } from 'motion/react-m';
import { useEffect, useMemo, useRef, useState, type ReactNode, type SyntheticEvent } from 'react';

import { useLongPress } from '../hooks/use-long-press.ts';
import type { Reordering } from '../hooks/use-reordering.ts';
import { LONG_PRESS_VIBRATION, vibrate } from '../lib/haptics.ts';
import { FloatingActionButton } from './floating-action-button.tsx';

export type ReorderableListProps<T extends { id: string }> = {
  items: readonly T[];
  /** From `useReordering`. */
  reordering: Reordering;
  /**
   * Shows an item, a card with rounded corners. While they are reordered, taps on it do nothing:
   * it should take neither the focus nor a see-through background, which would show the items it
   * passes over. What a finger may hold must stay, or the gesture would end.
   */
  renderItem: (item: T, reordering: boolean) => ReactNode;
  className?: string;
  /** Shown after the items, in `<li>` elements. */
  children?: ReactNode;
};

/**
 * A list whose items the user can reorder. Holding one makes them all wiggle, as the icons of an
 * iPhone: they can then be dragged, the one held at once, or moved with the keyboard (Space, then
 * the arrows). Show a {@link SaveOrderButton} meanwhile.
 */
export function ReorderableList<T extends { id: string }>({
  items,
  reordering: { order, setOrder },
  renderItem,
  className,
  children,
}: ReorderableListProps<T>) {
  const { t } = useTranslation('common');
  const reordering = order !== undefined;
  const list = useRef<HTMLUListElement>(null);

  // Items may come and go meanwhile, being shared or loaded as the page scrolls.
  const ordered = useMemo(() => {
    if (order === undefined) {
      return items;
    }
    const placed = order.flatMap((id) => items.find((item) => item.id === id) ?? []);
    return [...placed, ...items.filter(({ id }) => !order.includes(id))];
  }, [items, order]);
  const ids = useMemo(() => ordered.map(({ id }) => id), [ordered]);

  // The finger that held an item goes on dragging it: the page must not scroll instead. Safari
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
        <Reorder.Group ref={list} axis="xy" values={ids} onReorder={setOrder} className={className}>
          {ordered.map((item) => (
            <ReorderableItem
              key={item.id}
              id={item.id}
              reordering={reordering}
              onHold={() => {
                setOrder(ids);
              }}
            >
              {renderItem(item, reordering)}
            </ReorderableItem>
          ))}
          {children}
        </Reorder.Group>
        <p role="status" className="sr-only">
          {reordering && t('reordering.help')}
        </p>
      </MotionConfig>
    </LazyMotion>
  );
}

/** Saves the order of a {@link ReorderableList}, in place of the main action of the page. */
export function SaveOrderButton({ reordering: { save, saving } }: { reordering: Reordering }) {
  const { t } = useTranslation('common');

  return (
    <FloatingActionButton className="px-5" data-reorder-control disabled={saving} onClick={save}>
      {t('reordering.save')}
    </FloatingActionButton>
  );
}

type ReorderableItemProps = {
  id: string;
  reordering: boolean;
  /** Called when the item was held long enough to reorder them all. */
  onHold: () => void;
  children: ReactNode;
};

/** Whether an event comes from the item itself: React also sends it those of the dialogs it opens. */
const isWithin = ({ currentTarget, target }: SyntheticEvent) =>
  target instanceof Node && currentTarget.contains(target);

function ReorderableItem({ id, reordering, onHold, children }: ReorderableItemProps) {
  const dragControls = useDragControls();
  const [lifted, setLifted] = useState(false);
  const { onPointerDown, onContextMenu, ...longPress } = useLongPress((event) => {
    vibrate(LONG_PRESS_VIBRATION);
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
      data-reorder-control
      value={id}
      layout="position"
      dragControls={dragControls}
      dragListener={reordering}
      // Out of this mode, only what the item holds takes the focus.
      {...(reordering ? {} : { tabIndex: undefined })}
      {...longPress}
      onPointerDown={(event) => {
        if (!isWithin(event)) {
          return;
        }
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
      onClickCapture={(event) => {
        if (reordering) {
          event.preventDefault();
          event.stopPropagation();
        }
      }}
      className={cn(
        'group/item rounded-xl outline-none select-none [-webkit-touch-callout:none] focus-visible:ring-3 focus-visible:ring-ring/50 [&_a]:[-webkit-user-drag:none] [&_img]:[-webkit-user-drag:none]',
        reordering && 'cursor-grab active:cursor-grabbing',
      )}
    >
      {/* Apart from the item, whose own transform follows the finger. */}
      <div
        // Browsers would drag a link or an image by itself.
        onDragStart={(event) => {
          if (isWithin(event)) {
            event.preventDefault();
          }
        }}
        className={cn(
          'rounded-xl transition-[scale,box-shadow] duration-200 motion-reduce:transition-none',
          reordering && 'motion-reduce:ring-2 motion-reduce:ring-ring',
          reordering &&
            !lifted &&
            'animate-wiggle group-even/item:[animation-delay:-0.12s,-0.05s] group-even/item:[animation-duration:0.135s,0.15s] group-nth-[3n]/item:[animation-delay:-0.07s,-0.11s] group-nth-[3n]/item:[animation-duration:0.128s,0.16s] motion-reduce:animate-none',
          lifted && 'scale-103 shadow-lg',
        )}
      >
        {children}
      </div>
    </Reorder.Item>
  );
}
