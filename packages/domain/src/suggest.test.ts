import { describe, expect, it } from 'vitest';
import { pickSuggestion, rankSuggestions } from './suggest.js';

const me = 'me';

describe('rankSuggestions', () => {
  it('excludes stories whose last contribution is mine', () => {
    const ranked = rankSuggestions([{ id: 'a', authorIds: ['x', me], waitingSince: 1 }], me);
    expect(ranked).toEqual([]);
  });

  it('allows revisits once someone else wrote in between', () => {
    const ranked = rankSuggestions([{ id: 'a', authorIds: [me, 'x'], waitingSince: 1 }], me);
    expect(ranked.map((r) => r.id)).toEqual(['a']);
    expect(ranked[0]!.neverWritten).toBe(false);
  });

  it('puts first visits before revisits, fewest contributions first', () => {
    const ranked = rankSuggestions(
      [
        { id: 'revisit', authorIds: [me, 'x', 'y', 'z'], waitingSince: 1 },
        { id: 'long', authorIds: ['x', 'y', 'z'], waitingSince: 1 },
        { id: 'short', authorIds: ['late'], waitingSince: 5 },
      ],
      me,
    );
    expect(ranked.map((r) => r.id)).toEqual(['short', 'long', 'revisit']);
  });

  it('orders revisits by distinct other authors since my last contribution, then waiting time', () => {
    const ranked = rankSuggestions(
      [
        { id: 'one', authorIds: [me, 'x', 'x'], waitingSince: 1 },
        { id: 'two-new', authorIds: ['x', me, 'y', 'z'], waitingSince: 9 },
        { id: 'two-old', authorIds: [me, 'y', 'z'], waitingSince: 3 },
      ],
      me,
    );
    expect(ranked.map((r) => r.id)).toEqual(['two-old', 'two-new', 'one']);
  });
});

describe('pickSuggestion', () => {
  const ranked = rankSuggestions(
    [
      { id: 'a', authorIds: ['x'], waitingSince: 1 },
      { id: 'b', authorIds: ['x', 'y'], waitingSince: 1 },
    ],
    me,
  );
  it('skips dismissed stories and wraps around', () => {
    expect(pickSuggestion(ranked, [])!.id).toBe('a');
    expect(pickSuggestion(ranked, ['a'])!.id).toBe('b');
    expect(pickSuggestion(ranked, ['a', 'b'])!.id).toBe('a');
    expect(pickSuggestion([], [])).toBeNull();
  });
});
