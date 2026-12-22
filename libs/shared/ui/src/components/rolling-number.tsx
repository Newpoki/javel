import { cn } from 'cn';

/** How long the first digit rolls, then the last one, which ends the animation. */
const FIRST_STOP_MS = 600;
const LAST_STOP_MS = 1200;
/** Whole turns of a reel before its digit. */
const TURNS = 2;

const isDigit = (character: string) => /\d/u.test(character);

/** The digits of a reel from top to bottom: the one it stops on, then back to the 0 it starts on. */
const reelOf = (digit: number) =>
  Array.from({ length: digit + TURNS * 10 + 1 }, (_, row) => (digit + TURNS * 10 - row) % 10).join(
    '\n',
  );

/**
 * A formatted number whose digits roll as it appears, like the reels of a slot machine, stopping
 * from left to right. A change of the number afterwards shows at once.
 */
export function RollingNumber({ value, className }: { value: string; className?: string }) {
  const characters = Array.from(value);
  const digitCount = characters.filter(isDigit).length;

  return (
    <span data-slot="rolling-number" className={cn('relative inline-flex tabular-nums', className)}>
      {/* The only text: what rolls is drawn by the styles, for the eyes alone. */}
      <span className="sr-only">{value}</span>
      {characters.map((character, index) => {
        // Counted from the right, so that a digit keeps its reel when the number gets longer.
        const key = characters.length - index;
        if (!isDigit(character)) {
          return (
            <span
              key={key}
              aria-hidden
              data-character={character}
              className="whitespace-pre before:content-[attr(data-character)]"
            />
          );
        }
        const rank = characters.slice(0, index).filter(isDigit).length;
        const progress = digitCount > 1 ? rank / (digitCount - 1) : 1;
        return (
          <span key={key} aria-hidden className="h-[1lh] overflow-hidden">
            <span
              data-reel={reelOf(Number(character))}
              className="block animate-reel whitespace-pre before:content-[attr(data-reel)] motion-reduce:animate-none"
              style={{
                animationDuration: `${FIRST_STOP_MS + progress * (LAST_STOP_MS - FIRST_STOP_MS)}ms`,
              }}
            />
          </span>
        );
      })}
    </span>
  );
}
