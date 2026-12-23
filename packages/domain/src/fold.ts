/**
 * The "fold": the last sentence of a contribution, which is all the next
 * writer gets to see.
 *
 * This splitter is deliberately rule-based and deterministic, so the browser
 * (preview) and the server (authoritative value) always agree. Intl.Segmenter
 * is avoided because its results depend on the ICU version of each runtime.
 */
import { MAX_FOLD_CHARS } from './constants.js';

const TERMINALS = new Set(['.', '!', '?', '…']);
const CLOSERS = new Set(['"', "'", '”', '“', '’', '»', '«', ')', ']', '›', '‹']);

/** Abbreviations (lowercase, without the final dot) that do not end a sentence. */
const ABBREVIATIONS = new Set([
  // German
  'z.b', 'z', 'b', 'bzw', 'usw', 'ca', 'nr', 'str', 'dr', 'prof', 'hr', 'fr', 'frl', 'st', 'evtl',
  'ggf', 'inkl', 'zzgl', 'vgl', 'bspw', 'd.h', 'u.a', 'o.ä', 'u.ä', 's', 'jh', 'jhd', 'mio', 'mrd',
  'tel', 'abs', 'bzgl', 'ebd', 'gem', 'max', 'min', 'sog', 'u', 'v', 'chr',
  // English
  'mr', 'mrs', 'ms', 'jr', 'sr', 'vs', 'etc', 'e.g', 'i.e', 'approx', 'dept', 'no', 'mt', 'ft',
  'inc', 'ltd', 'co', 'gen', 'col', 'capt', 'lt', 'sgt', 'rev',
]);

const MONTHS = new Set([
  'januar', 'jänner', 'februar', 'märz', 'april', 'mai', 'juni', 'juli', 'august', 'september',
  'oktober', 'november', 'dezember',
]);

function isLowercaseLetter(ch: string): boolean {
  return ch.toLowerCase() === ch && ch.toUpperCase() !== ch;
}

function isWhitespace(ch: string | undefined): boolean {
  return ch !== undefined && /\s/.test(ch);
}

/** The word directly before position `dotIndex` (exclusive). */
function wordBefore(text: string, dotIndex: number): string {
  let i = dotIndex - 1;
  while (i >= 0 && !isWhitespace(text[i]) && !CLOSERS.has(text[i]!) && text[i] !== '(') i--;
  return text.slice(i + 1, dotIndex);
}

function nextWord(text: string, from: number): string {
  let i = from;
  while (i < text.length && isWhitespace(text[i])) i++;
  let j = i;
  while (j < text.length && /[\p{L}\p{N}]/u.test(text[j]!)) j++;
  return text.slice(i, j);
}

/**
 * Returns true if the terminal run that ends at `end` (exclusive, after closers)
 * really ends a sentence.
 */
function isBoundary(text: string, runStart: number, end: number): boolean {
  // Must be followed by whitespace or the end of the text.
  if (end < text.length && !isWhitespace(text[end])) return false;
  if (end >= text.length) return true;

  // Look at the first non-space character after the run.
  let k = end;
  while (k < text.length && isWhitespace(text[k])) k++;
  if (k >= text.length) return true;
  const next = text[k]!;
  // A lowercase continuation means no new sentence ("z. B. so", "Er sagte … und").
  if (isLowercaseLetter(next)) return false;

  const run = text.slice(runStart, end);
  const onlyDot = run.startsWith('.') && !run.startsWith('..') && !/[!?…]/.test(run);
  if (onlyDot) {
    const word = wordBefore(text, runStart);
    const bare = word.replace(/^[^\p{L}\p{N}]+/u, '');
    if (ABBREVIATIONS.has(bare.toLowerCase())) return false;
    // Initials such as "J. R. Tolkien".
    if (/^\p{Lu}$/u.test(bare)) return false;
    // German ordinals before a month: "am 3. Oktober".
    if (/^\d{1,2}$/.test(bare) && MONTHS.has(nextWord(text, end).toLowerCase())) return false;
  }
  return true;
}

export interface SentenceRange {
  start: number;
  end: number;
}

/** Splits text into sentence ranges (indices into the original string, trimmed). */
export function sentenceRanges(text: string): SentenceRange[] {
  const ranges: SentenceRange[] = [];
  let sentenceStart = 0;
  let i = 0;

  const push = (start: number, end: number) => {
    let s = start;
    let e = end;
    while (s < e && isWhitespace(text[s])) s++;
    while (e > s && isWhitespace(text[e - 1])) e--;
    if (e > s) ranges.push({ start: s, end: e });
  };

  while (i < text.length) {
    const ch = text[i]!;

    // A blank line always ends a sentence (paragraphs, lines of a poem block).
    if (ch === '\n') {
      let j = i + 1;
      while (j < text.length && (text[j] === ' ' || text[j] === '\t' || text[j] === '\r')) j++;
      if (text[j] === '\n') {
        push(sentenceStart, i);
        sentenceStart = j + 1;
        i = j + 1;
        continue;
      }
    }

    if (TERMINALS.has(ch)) {
      const runStart = i;
      let j = i;
      while (j < text.length && TERMINALS.has(text[j]!)) j++;
      while (j < text.length && CLOSERS.has(text[j]!)) j++;
      // A run that starts the sentence ("… und dann") is a leading ellipsis, not an end.
      const hasContentBefore = text.slice(sentenceStart, runStart).trim().length > 0;
      if (hasContentBefore && isBoundary(text, runStart, j)) {
        push(sentenceStart, j);
        sentenceStart = j;
      }
      i = j;
      continue;
    }
    i++;
  }
  push(sentenceStart, text.length);
  return ranges;
}

export function splitSentences(text: string): string[] {
  return sentenceRanges(text).map((r) => text.slice(r.start, r.end));
}

export interface Fold {
  /** The text the next writer sees. */
  text: string;
  /** Range of the last sentence in the original text, for highlighting. */
  range: SentenceRange | null;
  /** True if the last sentence was too long and was shortened. */
  shortened: boolean;
}

/** Computes the fold of a contribution. */
export function computeFold(body: string): Fold {
  const ranges = sentenceRanges(body);
  const last = ranges[ranges.length - 1];
  if (!last) return { text: '', range: null, shortened: false };
  const sentence = body.slice(last.start, last.end).replace(/\s+/g, ' ');
  if (sentence.length <= MAX_FOLD_CHARS) {
    return { text: sentence, range: last, shortened: false };
  }
  // Keep the end of a very long sentence, starting at a word boundary.
  let cut = sentence.length - (MAX_FOLD_CHARS - 2);
  const space = sentence.indexOf(' ', cut);
  if (space !== -1 && space < sentence.length - 20) cut = space + 1;
  const text = '… ' + sentence.slice(cut);
  // Highlight only the shortened tail in the original text.
  const tail = sentence.slice(cut);
  const idx = body.lastIndexOf(tail.split(' ')[0] ?? tail, last.end);
  const range = idx >= last.start ? { start: idx, end: last.end } : last;
  return { text, range, shortened: true };
}
