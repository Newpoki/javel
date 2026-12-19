import { shrinkImage } from './shrink-image.ts';

const JPEG = new Blob(['jpeg'], { type: 'image/jpeg' });
const photo = new Blob(['photo'], { type: 'image/png' });

/** jsdom decodes and draws nothing: only the size of the drawing is checked. */
function mockImage(width: number, height: number) {
  const close = vi.fn();
  vi.stubGlobal(
    'createImageBitmap',
    vi.fn(async () => ({ width, height, close })),
  );
  const context = { fillStyle: '', fillRect: vi.fn(), drawImage: vi.fn() };
  Object.assign(HTMLCanvasElement.prototype, {
    getContext: () => context,
    toBlob: (done: BlobCallback) => {
      done(JPEG);
    },
  });
  return { close, drawImage: context.drawImage };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('shrinkImage', () => {
  it.each([
    { name: 'a large photo', size: [4000, 3000], drawn: [1600, 1200] },
    { name: 'a tall photo', size: [1000, 3200], drawn: [500, 1600] },
    { name: 'a small image, left as large', size: [320, 200], drawn: [320, 200] },
  ])('draws $name', async ({ size: [width = 0, height = 0], drawn }) => {
    const { close, drawImage } = mockImage(width, height);

    expect(await shrinkImage(photo, 1600)).toBe(JPEG);
    expect(drawImage).toHaveBeenCalledWith(expect.anything(), 0, 0, ...drawn);
    expect(close).toHaveBeenCalledOnce();
  });
});
