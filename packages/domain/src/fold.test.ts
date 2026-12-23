import { describe, expect, it } from 'vitest';
import { computeFold, splitSentences } from './fold.js';

describe('splitSentences', () => {
  it('splits simple German sentences', () => {
    expect(splitSentences('Meiner Tante war das recht. Leider kannte der Kühlschrank nur Wörter für Käse.')).toEqual([
      'Meiner Tante war das recht.',
      'Leider kannte der Kühlschrank nur Wörter für Käse.',
    ]);
  });

  it('keeps abbreviations inside a sentence', () => {
    expect(splitSentences('Er kaufte z. B. Äpfel, Birnen usw. und ging heim. Dann schlief er.')).toEqual([
      'Er kaufte z. B. Äpfel, Birnen usw. und ging heim.',
      'Dann schlief er.',
    ]);
    expect(splitSentences('Mr. Smith met Dr. Who. They laughed.')).toEqual(['Mr. Smith met Dr. Who.', 'They laughed.']);
  });

  it('handles German ordinals before months', () => {
    expect(splitSentences('Am 3. Oktober regnete es. Dann nicht mehr.')).toEqual([
      'Am 3. Oktober regnete es.',
      'Dann nicht mehr.',
    ]);
  });

  it('handles closing quotes and mixed punctuation', () => {
    expect(splitSentences('Er rief: „Hilfe!“ Niemand kam?! Dann ging er.')).toEqual([
      'Er rief: „Hilfe!“',
      'Niemand kam?!',
      'Dann ging er.',
    ]);
  });

  it('does not split on an ellipsis followed by lowercase', () => {
    expect(splitSentences('Er sagte … und dann war Ruhe. Ende')).toEqual(['Er sagte … und dann war Ruhe.', 'Ende']);
  });

  it('treats a leading ellipsis as part of the sentence', () => {
    expect(splitSentences('… und seitdem spricht der Kühlschrank nur noch Französisch.')).toEqual([
      '… und seitdem spricht der Kühlschrank nur noch Französisch.',
    ]);
  });

  it('splits on blank lines', () => {
    expect(splitSentences('Erste Zeile ohne Punkt\n\nZweite Zeile')).toEqual(['Erste Zeile ohne Punkt', 'Zweite Zeile']);
  });

  it('keeps initials together', () => {
    expect(splitSentences('J. R. R. Tolkien schrieb viel. Ich nicht.')).toEqual(['J. R. R. Tolkien schrieb viel.', 'Ich nicht.']);
  });
});

describe('computeFold', () => {
  it('returns the last sentence', () => {
    const body = 'Unter dem Mistelzweig wartete ein Pinguin. Er stellte sich als Herbert vor und hielt einen Brief in der Flosse.';
    const fold = computeFold(body);
    expect(fold.text).toBe('Er stellte sich als Herbert vor und hielt einen Brief in der Flosse.');
    expect(body.slice(fold.range!.start, fold.range!.end)).toBe(fold.text);
  });

  it('returns a trailing fragment (half a thought) as the fold', () => {
    expect(computeFold('Es war still. Und dann').text).toBe('Und dann');
  });

  it('returns the whole text without punctuation', () => {
    expect(computeFold('ein text ganz ohne satzzeichen').text).toBe('ein text ganz ohne satzzeichen');
  });

  it('shortens very long sentences', () => {
    const long = 'Wort '.repeat(120) + 'Ende.';
    const fold = computeFold(long);
    expect(fold.shortened).toBe(true);
    expect(fold.text.startsWith('… ')).toBe(true);
    expect(fold.text.endsWith('Ende.')).toBe(true);
    expect(fold.text.length).toBeLessThanOrEqual(280);
  });

  it('collapses inner whitespace', () => {
    expect(computeFold('Erster Satz.  Zweiter\nSatz.').text).toBe('Zweiter Satz.');
  });

  it('is empty for empty text', () => {
    expect(computeFold('   ').text).toBe('');
  });
});
