/** The size of a payment card, in tenths of a millimetre. */
const WIDTH = 856;
const HEIGHT = 540;
const CENTRE = { x: 440, y: 290 };

const PETALS = 6;
/** How far the centre of each petal is from the middle, and how large the petals are. */
const PETAL_DISTANCE = 66;
const PETAL_RADIUS = 92;
/** Between two lines. */
const GAP = 8;
/** Of the parts of the outline, in radians, for no seam to show between them. */
const OVERLAP = 0.004;
/** Far enough to reach the corners. */
const REACH = 560;

type Point = { x: number; y: number };

const at = (angle: number, distance: number): Point => ({
  x: CENTRE.x + distance * Math.cos(angle),
  y: CENTRE.y + distance * Math.sin(angle),
});
const write = ({ x, y }: Point) => `${x.toFixed(1)} ${y.toFixed(1)}`;

/** Circles around a point, closer and closer to it. */
function rings(centre: Point, from: number, to: number): string {
  const count = Math.floor((to - from) / GAP);
  return Array.from({ length: count + 1 }, (_, index) => {
    const radius = to - index * GAP;
    return `<circle cx="${centre.x.toFixed(1)}" cy="${centre.y.toFixed(1)}" r="${radius}"/>`;
  }).join('');
}

/** The part of the card seen from the middle between two angles. */
const wedge = (from: number, to: number) =>
  `<path d="M${write(CENTRE)}L${write(at(from, 2 * REACH))}L${write(at(to, 2 * REACH))}Z"/>`;

/**
 * The fine lines engraved on some cards, as a CSS background: petals woven around the middle, and
 * their outline repeated up to the edges.
 */
export function guilloche(paper: string, line: string): string {
  const step = (2 * Math.PI) / PETALS;
  const angles = Array.from({ length: PETALS }, (_, index) => index * step - Math.PI / 2);
  const petal = (angle: number) =>
    `<g fill="${paper}">${rings(at(angle, PETAL_DISTANCE), GAP, PETAL_RADIUS)}</g>`;
  const clips = angles
    .map(
      (angle, index) =>
        `<clipPath id="w${index}">${wedge(angle - step / 2 - OVERLAP, angle + step / 2 + OVERLAP)}</clipPath>`,
    )
    .join('');
  const outline = angles
    .map(
      (angle, index) =>
        `<g clip-path="url(#w${index})">${rings(at(angle, PETAL_DISTANCE), PETAL_RADIUS + GAP, REACH)}</g>`,
    )
    .join('');
  const [first = 0] = angles;
  // Each petal covers the one before; half of the first is drawn again to cover the last.
  const woven = `${angles.map(petal).join('')}<g clip-path="url(#half)">${petal(first)}</g>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${HEIGHT}"><defs>${clips}<clipPath id="half">${wedge(first - 2 * step, first)}</clipPath></defs><rect width="${WIDTH}" height="${HEIGHT}" fill="${paper}"/><g fill="none" stroke="${line}" stroke-width="1.8">${outline}${woven}</g></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}") center / cover`;
}
