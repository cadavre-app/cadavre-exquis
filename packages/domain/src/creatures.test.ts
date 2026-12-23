import { describe, expect, it } from 'vitest';
import { CREATURES, creatureOf, pickCreature } from './creatures.js';

describe('pickCreature', () => {
  it('never repeats a creature within a round while unused ones are left', () => {
    const used: string[] = [];
    for (let i = 0; i < CREATURES.length; i++) used.push(pickCreature(used));
    expect(new Set(used).size).toBe(CREATURES.length);
  });

  it('falls back to the least used creatures once all are taken', () => {
    const used = [...CREATURES, ...CREATURES.slice(0, 9)];
    expect(pickCreature(used, () => 0)).toBe(CREATURES[9]);
  });

  it('ignores unknown values', () => {
    expect(CREATURES).toContain(pickCreature(['leiche', 'nonsense']));
  });
});

describe('creatureOf', () => {
  it('uses the stored creature', () => {
    expect(creatureOf({ id: 'x', creature: 'krakeneule' })).toBe('krakeneule');
  });

  it('derives a stable creature for old stories', () => {
    const id = '7b4b1d5e-8f0a-4c4e-9a59-1f1f2d3c4b5a';
    expect(creatureOf({ id, creature: null })).toBe(creatureOf({ id }));
    expect(CREATURES).toContain(creatureOf({ id }));
  });
});
