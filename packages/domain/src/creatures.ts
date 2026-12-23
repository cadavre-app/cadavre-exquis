/**
 * Companion creatures ("Hampelwesen", D-44): every story gets one, so players
 * recognise a story again like the paper of a folded sheet. The creature is
 * picked when the story starts and stored with it; stories from before that
 * get a stable one derived from their id.
 */
export const CREATURES = [
  'giraffenkaefer',
  'zyklopenmaus',
  'spinnenpferd',
  'krakeneule',
  'froschgerippe',
  'flaminggerippe',
  'scherenmaus',
  'taucherkrake',
  'zyklopenspinne',
  'kaeferleiche',
] as const;

export type CreatureKind = (typeof CREATURES)[number];

export function isCreature(value: unknown): value is CreatureKind {
  return typeof value === 'string' && (CREATURES as readonly string[]).includes(value);
}

/**
 * Picks a creature for a new story: one that no other story of the round has
 * yet, otherwise one of the least used. `random` returns a number in [0, 1).
 */
export function pickCreature(used: readonly string[], random: () => number = Math.random): CreatureKind {
  const counts = new Map<CreatureKind, number>(CREATURES.map((c) => [c, 0]));
  for (const u of used) if (isCreature(u)) counts.set(u, counts.get(u)! + 1);
  const least = Math.min(...counts.values());
  const candidates = CREATURES.filter((c) => counts.get(c) === least);
  return candidates[Math.floor(random() * candidates.length) % candidates.length]!;
}

/** The stored creature, or a stable one derived from the story id. */
export function creatureOf(story: { id: string; creature?: string | null }): CreatureKind {
  if (isCreature(story.creature)) return story.creature;
  let h = 0;
  for (const ch of story.id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return CREATURES[h % CREATURES.length]!;
}
