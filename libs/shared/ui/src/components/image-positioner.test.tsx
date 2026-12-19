import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';

import { CENTERED, ImagePositioner } from './image-positioner.tsx';

/** Shows an image of this size in a box of 200 by 200 pixels, jsdom having no layout. */
function renderImage(naturalWidth: number, naturalHeight: number) {
  const onChange = vi.fn();
  function Example() {
    const [position, setPosition] = useState(CENTERED);
    return (
      <ImagePositioner
        url="/house.jpg"
        alt="House"
        aspectRatio={2}
        position={position}
        onChange={(next) => {
          onChange(next);
          setPosition(next);
        }}
        label="Frame"
      />
    );
  }
  render(<Example />);
  const image = screen.getByRole('img', { name: 'House' });
  Object.defineProperties(image, {
    naturalWidth: { value: naturalWidth },
    naturalHeight: { value: naturalHeight },
  });
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(0, 0, 200, 200),
  );
  fireEvent.load(image);
  return { frame: screen.getByRole('slider', { name: 'Frame' }), onChange };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('ImagePositioner', () => {
  it('moves the frame up and down a tall image', () => {
    const { frame, onChange } = renderImage(1000, 1000);
    // Half of the image shows: the frame starts a quarter from the top.
    expect(frame).toHaveStyle({ top: '25%', height: '50%' });

    fireEvent.pointerDown(frame, { pointerId: 1, clientX: 100, clientY: 100 });
    fireEvent.pointerMove(frame, { pointerId: 1, clientX: 180, clientY: 125 });
    // 25 of the 100 pixels left.
    expect(onChange).toHaveBeenLastCalledWith({ x: 50, y: 75 });
    expect(frame).toHaveStyle({ top: '37.5%' });

    fireEvent.pointerMove(frame, { pointerId: 1, clientX: 100, clientY: 900 });
    expect(onChange).toHaveBeenLastCalledWith({ x: 50, y: 100 });

    fireEvent.pointerUp(frame, { pointerId: 1 });
    fireEvent.pointerMove(frame, { pointerId: 1, clientX: 100, clientY: 0 });
    expect(onChange).toHaveBeenCalledTimes(2);
  });

  it('moves the frame sideways on a wide image, with the keyboard too', () => {
    const { frame, onChange } = renderImage(4000, 1000);
    expect(frame).toHaveAttribute('aria-orientation', 'horizontal');

    fireEvent.keyDown(frame, { key: 'ArrowLeft' });

    expect(onChange).toHaveBeenCalledExactlyOnceWith({ x: 45, y: 50 });
    expect(frame).toHaveAttribute('aria-valuenow', '45');
  });
});
