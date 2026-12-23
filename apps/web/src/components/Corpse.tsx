/**
 * "Die vorzügliche Leiche": the app's mascot, a stitched-together puppet that
 * jumps around like a jumping jack when it is tapped or a new story arrives.
 * It is the original creature of the kit and uses the shared engine (D-44).
 */
import { Creature } from './creature/Creature';

export function Corpse({
  width = 128,
  pokeKey,
  label,
  className = '',
  hint,
}: {
  width?: number;
  /** Extra class names for the tap target, e.g. "corpse-hero" for a centred, large puppet. */
  className?: string;
  /** Changing this value makes the puppet move (e.g. a new story). */
  pokeKey?: string | number;
  /** Accessible name of the tap target. */
  label: string;
  /** Speech bubble until the first tap. */
  hint?: string;
}) {
  // The old puppet was drawn 240 x 352; the creature view is square and leaves room for jumps.
  return <Creature kind="leiche" size={Math.round(width * 1.3)} pokeKey={pokeKey} label={label} className={`corpse ${className}`} hint={hint} />;
}
