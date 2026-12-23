/**
 * Suggestion order "first visit before revisit" (game design document 3.4,
 * decision D-17).
 *
 * 1. Stories I never wrote in, fewest contributions first.
 * 2. Then stories with the most distinct other authors since my last contribution.
 * 3. On a tie, the story that has been waiting longest.
 */
export interface SuggestionCandidate {
  id: string;
  /** Authors of the final contributions, in order. */
  authorIds: string[];
  /** When the last contribution became final (epoch ms). */
  waitingSince: number;
}

export interface RankedSuggestion {
  id: string;
  neverWritten: boolean;
  contributionCount: number;
  othersSinceMine: number;
  waitingSince: number;
}

/** Whether a story may be suggested to the user at all (reservation and round checks are separate). */
export function isEligible(candidate: SuggestionCandidate, userId: string): boolean {
  const last = candidate.authorIds[candidate.authorIds.length - 1];
  return last !== undefined && last !== userId;
}

export function describeCandidate(candidate: SuggestionCandidate, userId: string): RankedSuggestion {
  const lastMine = candidate.authorIds.lastIndexOf(userId);
  const others = new Set(candidate.authorIds.slice(lastMine + 1).filter((a) => a !== userId));
  return {
    id: candidate.id,
    neverWritten: lastMine === -1,
    contributionCount: candidate.authorIds.length,
    othersSinceMine: others.size,
    waitingSince: candidate.waitingSince,
  };
}

export function compareSuggestions(a: RankedSuggestion, b: RankedSuggestion): number {
  if (a.neverWritten !== b.neverWritten) return a.neverWritten ? -1 : 1;
  if (a.neverWritten) {
    if (a.contributionCount !== b.contributionCount) return a.contributionCount - b.contributionCount;
  } else if (a.othersSinceMine !== b.othersSinceMine) {
    return b.othersSinceMine - a.othersSinceMine;
  }
  if (a.waitingSince !== b.waitingSince) return a.waitingSince - b.waitingSince;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

/** Returns eligible candidates in suggestion order. */
export function rankSuggestions(candidates: SuggestionCandidate[], userId: string): RankedSuggestion[] {
  return candidates
    .filter((c) => isEligible(c, userId))
    .map((c) => describeCandidate(c, userId))
    .sort(compareSuggestions);
}

/**
 * Picks the next suggestion, skipping stories the user dismissed with
 * "other story". When everything was skipped, it starts over from the top.
 */
export function pickSuggestion(ranked: RankedSuggestion[], skipIds: string[]): RankedSuggestion | null {
  if (ranked.length === 0) return null;
  const skip = new Set(skipIds);
  return ranked.find((r) => !skip.has(r.id)) ?? ranked[0]!;
}
