import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';

/** Where a cropped image is held, in percent, as in the `object-position` of CSS. */
export type ImagePosition = { x: number; y: number };

export const CENTERED: ImagePosition = { x: 50, y: 50 };

const KEYBOARD_STEP = 5;
const STEPS: Partial<Record<string, number>> = {
  ArrowLeft: -KEYBOARD_STEP,
  ArrowUp: -KEYBOARD_STEP,
  ArrowRight: KEYBOARD_STEP,
  ArrowDown: KEYBOARD_STEP,
};

const toPercent = (value: number) => Math.round(Math.min(100, Math.max(0, value)));

export type ImagePositionerProps = {
  url: string;
  /** Describes the image. */
  alt: string;
  /** Width over height of where the image will show, filling it (`object-cover`). */
  aspectRatio: number;
  position: ImagePosition;
  onChange: (position: ImagePosition) => void;
  /** Names the frame, for screen readers. */
  label: string;
};

/**
 * A whole image under a frame of the shape it will show in, to drag over the part to keep. The
 * frame is as large as the image allows, so it moves along one axis: the one to be cropped.
 */
export function ImagePositioner({
  url,
  alt,
  aspectRatio,
  position,
  onChange,
  label,
}: ImagePositionerProps) {
  const container = useRef<HTMLDivElement>(null);
  const drag = useRef<{ pointer: number; start: number; from: number }>(null);
  const [loaded, setLoaded] = useState<{ url: string; ratio: number }>();

  const ratio = loaded?.url === url ? loaded.ratio : undefined;
  const isWide = ratio !== undefined && ratio > aspectRatio;
  const axis = isWide ? 'x' : 'y';
  /** Part of the image in the frame, along its axis. */
  const visible = ratio === undefined ? 1 : Math.min(ratio / aspectRatio, aspectRatio / ratio);
  const offset = position[axis] * (1 - visible);

  const move = (value: number) => {
    const percent = toPercent(value);
    if (percent !== position[axis]) {
      onChange({ ...position, [axis]: percent });
    }
  };

  const pointerAt = (event: PointerEvent) => (isWide ? event.clientX : event.clientY);

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = {
      pointer: event.pointerId,
      start: pointerAt(event),
      from: position[axis],
    };
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const box = container.current?.getBoundingClientRect();
    if (drag.current?.pointer !== event.pointerId || box === undefined) {
      return;
    }
    const room = (isWide ? box.width : box.height) * (1 - visible);
    if (room > 0) {
      move(drag.current.from + ((pointerAt(event) - drag.current.start) / room) * 100);
    }
  };

  const stopDragging = () => {
    drag.current = null;
  };

  const handleKeyDown = (event: KeyboardEvent) => {
    const step = STEPS[event.key];
    if (step !== undefined) {
      // Rather than scrolling.
      event.preventDefault();
      move(position[axis] + step);
    }
  };

  return (
    <div
      ref={container}
      className="relative mx-auto w-fit max-w-full overflow-hidden rounded-md select-none"
    >
      <img
        src={url}
        alt={alt}
        draggable={false}
        className="block max-h-72 max-w-full"
        onLoad={({ currentTarget: { naturalWidth, naturalHeight } }) => {
          if (naturalWidth > 0 && naturalHeight > 0) {
            setLoaded({ url, ratio: naturalWidth / naturalHeight });
          }
        }}
      />
      {ratio !== undefined && (
        <div
          role="slider"
          tabIndex={0}
          aria-label={label}
          aria-orientation={isWide ? 'horizontal' : 'vertical'}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={position[axis]}
          // Dragging it must move neither the page nor the drawer it may be in.
          data-vaul-no-drag
          className="absolute cursor-move touch-none rounded-sm border-2 border-white shadow-[0_0_0_100vmax_rgb(0_0_0/0.55)] outline-none focus-visible:border-ring"
          style={
            isWide
              ? { top: 0, bottom: 0, left: `${offset}%`, width: `${visible * 100}%` }
              : { left: 0, right: 0, top: `${offset}%`, height: `${visible * 100}%` }
          }
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={stopDragging}
          onPointerCancel={stopDragging}
          onKeyDown={handleKeyDown}
        />
      )}
    </div>
  );
}
