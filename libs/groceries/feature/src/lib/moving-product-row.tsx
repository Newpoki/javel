import { useIsPresent, type TargetAndTransition } from 'motion/react';
import * as m from 'motion/react-m';
import { useRef, type Ref, type RefObject } from 'react';

import { ProductRow, type ProductRowProps } from './product-row.tsx';

/** What a row needs to know as it leaves its part of the list; `custom` of `AnimatePresence`. */
export type RowDeparture = {
  /** Products now in the other part of the list; any other leaving row is of a deleted one. */
  moved: ReadonlySet<string>;
  /**
   * The folded part of the list the row goes to: not shown there, it flies to the button
   * unfolding it. Without it, the row disappears at once: it is animated where it arrives.
   */
  foldedPart: RefObject<HTMLElement | null> | undefined;
};

export type MovingProductRowProps = ProductRowProps & {
  productId: string;
  ref?: Ref<HTMLLIElement>;
};

/** Distance between the centres of two elements. */
function offsetBetween(from: HTMLElement, to: HTMLElement): { x: number; y: number } {
  const start = from.getBoundingClientRect();
  const end = to.getBoundingClientRect();
  return {
    x: end.left + end.width / 2 - (start.left + start.width / 2),
    y: end.top + end.height / 2 - (start.top + start.height / 2),
  };
}

/**
 * A product of a list, sliding from one part of the list to the other, and to its new place
 * when the rows around it change.
 */
export function MovingProductRow({ productId, ref, ...row }: MovingProductRowProps) {
  const content = useRef<HTMLDivElement>(null);
  const isPresent = useIsPresent();

  const leave = ({ moved, foldedPart }: RowDeparture): TargetAndTransition => {
    if (!moved.has(productId)) {
      return { opacity: 0, transition: { duration: 0.15 } };
    }
    // Looked up now: with the first product of that part, the button has only just appeared.
    const target = foldedPart?.current?.querySelector('button');
    if (target === null || target === undefined || content.current === null) {
      return { opacity: 0, transition: { duration: 0 } };
    }
    return {
      ...offsetBetween(content.current, target),
      scale: 0.4,
      opacity: 0,
      transition: {
        duration: 0.4,
        ease: 'easeInOut',
        // Stays visible for most of the way.
        opacity: { duration: 0.15, delay: 0.25 },
      },
    };
  };

  return (
    <m.li
      ref={ref}
      layout="position"
      layoutId={productId}
      // Moving to the other part, the row stays opaque instead of fading from one to the other.
      layoutCrossfade={false}
      variants={{ shown: { x: 0, y: 0, scale: 1, opacity: 1 }, leave }}
      initial={false}
      animate="shown"
      exit="leave"
      aria-hidden={!isPresent}
      // Flies over the other rows.
      className={
        isPresent ? undefined : 'pointer-events-none z-10 rounded-md bg-background shadow-md'
      }
    >
      <div ref={content}>
        <ProductRow {...row} />
      </div>
    </m.li>
  );
}
