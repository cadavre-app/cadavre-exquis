import { MAX_CONTRIBUTION_CHARS } from './constants.js';

/** Normalizes a contribution before storing it: unified line breaks, trimmed. */
export function normalizeBody(body: string): string {
  return body.replace(/\r\n?/g, '\n').replace(/[ \t]+\n/g, '\n').trim();
}

/** Number of characters as users perceive them (emoji count as one). */
export function charCount(text: string): number {
  return Array.from(text).length;
}

export type BodyProblem = 'empty' | 'too_long';

export function validateBody(body: string): BodyProblem | null {
  const n = charCount(normalizeBody(body));
  if (n === 0) return 'empty';
  if (n > MAX_CONTRIBUTION_CHARS) return 'too_long';
  return null;
}

/** Start inspirations end with "…"; the editor prefills them without it. */
export function inspirationPrefill(inspiration: string): string {
  return inspiration.replace(/\s*(…|\.\.\.)\s*$/u, '').trimEnd() + ' ';
}

/** First words of a story for list views (after the reveal). */
export function teaser(text: string, maxWords = 5): string {
  const words = text.trim().split(/\s+/);
  if (words.length <= maxWords) return text.trim();
  return words.slice(0, maxWords).join(' ').replace(/[,;:.!?]+$/, '') + ' …';
}
