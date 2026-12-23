/**
 * Read-aloud with the device's speech synthesis (ADR 0012).
 *
 * Devices offer many voices per language, and the first one is often the
 * worst (a "compact" voice on Apple devices). We therefore rank the voices
 * and let people pick one per language on their device (settings page).
 */
export function speechSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

const LOCALE: Record<string, string> = { de: 'de-DE', en: 'en-GB', fr: 'fr-FR' };
const PREF_KEY = (lang: string) => `cadavre.voice.${lang}`;

// Apple's novelty voices: fun, but not for reading stories.
const NOVELTY =
  /\b(albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox|eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley|grand-?m[eè]re|grand-?p[eè]re|oma|opa)\b/i;

function score(v: SpeechSynthesisVoice, lang: string): number {
  let s = 0;
  const name = v.name.toLowerCase();
  if (/premium/.test(name)) s += 6;
  if (/enhanced|erweitert|amélioré|natural|neural|online/.test(name)) s += 4;
  if (/google|siri|microsoft/.test(name)) s += 2;
  if (v.lang.replace('_', '-').toLowerCase() === LOCALE[lang]?.toLowerCase()) s += 1;
  if (v.default) s += 1;
  if (/compact|kompakt/.test(name)) s -= 3;
  if (NOVELTY.test(name)) s -= 10;
  return s;
}

/** The device's voices for a language, best first. */
export function voicesFor(lang: string): SpeechSynthesisVoice[] {
  if (!speechSupported()) return [];
  return window.speechSynthesis
    .getVoices()
    .filter((v) => v.lang.toLowerCase().startsWith(lang))
    .sort((a, b) => score(b, lang) - score(a, lang));
}

export function getVoicePref(lang: string): string | null {
  try {
    return localStorage.getItem(PREF_KEY(lang));
  } catch {
    return null;
  }
}

/** Remembers a voice (by voiceURI) for a language on this device; null means automatic. */
export function setVoicePref(lang: string, uri: string | null): void {
  try {
    if (uri) localStorage.setItem(PREF_KEY(lang), uri);
    else localStorage.removeItem(PREF_KEY(lang));
  } catch {
    // Private mode: the choice just is not remembered.
  }
}

function voiceFor(lang: string): SpeechSynthesisVoice | undefined {
  const voices = voicesFor(lang);
  const pref = getVoicePref(lang);
  return voices.find((v) => v.voiceURI === pref) ?? voices[0];
}

function utterance(text: string, lang: string): SpeechSynthesisUtterance {
  const u = new SpeechSynthesisUtterance(text);
  const voice = voiceFor(lang);
  u.lang = voice?.lang ?? LOCALE[lang] ?? lang;
  if (voice) u.voice = voice;
  u.rate = 0.95;
  return u;
}

/** Speaks one short sample, e.g. to try a voice. */
export function speakSample(text: string, lang: string): void {
  const synth = window.speechSynthesis;
  synth.cancel();
  synth.speak(utterance(text, lang));
}

/** Reads the texts one after another; calls onIndex before each. Returns a stop function. */
export function readAloud(texts: string[], lang: string, onIndex: (i: number) => void, onDone: () => void): () => void {
  const synth = window.speechSynthesis;
  synth.cancel();
  let stopped = false;
  const speak = (i: number) => {
    if (stopped) return;
    if (i >= texts.length) {
      onDone();
      return;
    }
    onIndex(i);
    const u = utterance(texts[i], lang);
    u.onend = () => setTimeout(() => speak(i + 1), 450);
    u.onerror = () => onDone();
    synth.speak(u);
  };
  speak(0);
  return () => {
    stopped = true;
    synth.cancel();
  };
}
