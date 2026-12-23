import { describe, expect, it } from 'vitest';
import { BASE_SET, THEME_PACKS } from './index.js';

describe('content packs', () => {
  const packs = [BASE_SET, ...THEME_PACKS];

  it('has six theme packs, 50 base inspirations and 13 per theme pack', () => {
    expect(THEME_PACKS).toHaveLength(6);
    expect(BASE_SET.inspirations).toHaveLength(50);
    for (const pack of THEME_PACKS) {
      expect(pack.inspirations, pack.id).toHaveLength(13);
    }
  });

  it('has unique ids', () => {
    const ids = packs.flatMap((p) => p.inspirations.map((i) => i.id));
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('has a text in every language', () => {
    for (const pack of packs) {
      expect(pack.name.de && pack.name.en && pack.name.fr).toBeTruthy();
      for (const insp of pack.inspirations) {
        expect(insp.text.de.trim(), insp.id).not.toBe('');
        expect(insp.text.en.trim(), insp.id).not.toBe('');
        expect(insp.text.de.endsWith('…'), insp.id).toBe(true);
        expect(insp.text.en.endsWith('…'), insp.id).toBe(true);
        expect(insp.text.fr.trim(), insp.id).not.toBe('');
        expect(insp.text.fr.endsWith('…'), insp.id).toBe(true);
      }
    }
  });
});
