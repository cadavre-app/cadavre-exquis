/**
 * Text editing with continuous autosave (server) and an immediate local
 * backup (localStorage), so no text is lost (ADR 0009).
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MAX_CONTRIBUTION_CHARS, charCount, computeFold } from '@cadavre/domain';

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'offline';

export interface LocalBackup {
  body: string;
  at: number;
}

export function readBackup(key: string): LocalBackup | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as LocalBackup) : null;
  } catch {
    return null;
  }
}

export function clearBackup(key: string): void {
  localStorage.removeItem(key);
}

/**
 * Keeps the editor text, saves it debounced and on page hide.
 * `save` receives the text and must persist it on the server.
 */
export function useAutosave(opts: {
  initial: string;
  backupKey: string;
  save: (body: string) => Promise<unknown>;
  onInput?: () => void;
  delayMs?: number;
}) {
  const { backupKey, save, onInput, delayMs = 1200 } = opts;
  const [body, setBodyState] = useState(opts.initial);
  const [status, setStatus] = useState<SaveStatus>('idle');
  const bodyRef = useRef(body);
  const savedRef = useRef(opts.initial);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saveRef = useRef(save);
  saveRef.current = save;

  const flush = useCallback(async () => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    const text = bodyRef.current;
    if (text === savedRef.current) return;
    setStatus('saving');
    try {
      await saveRef.current(text);
      savedRef.current = text;
      setStatus('saved');
    } catch (err) {
      setStatus(err instanceof TypeError ? 'offline' : 'idle');
      throw err;
    }
  }, []);

  const setBody = useCallback(
    (text: string) => {
      bodyRef.current = text;
      setBodyState(text);
      localStorage.setItem(backupKey, JSON.stringify({ body: text, at: Date.now() } satisfies LocalBackup));
      onInput?.();
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => void flush().catch(() => undefined), delayMs);
    },
    [backupKey, delayMs, flush, onInput],
  );

  /** Replace text from the server without triggering a save. */
  const reset = useCallback((text: string) => {
    bodyRef.current = text;
    savedRef.current = text;
    setBodyState(text);
  }, []);

  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === 'hidden') void flush().catch(() => undefined);
    };
    const onOnline = () => void flush().catch(() => undefined);
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('online', onOnline);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('online', onOnline);
      if (timer.current) clearTimeout(timer.current);
    };
  }, [flush]);

  return { body, setBody, status, flush, reset, dirty: body !== savedRef.current };
}

export function TextEditor({
  value,
  onChange,
  status,
  lang,
  label,
  autoFocus,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  status: SaveStatus;
  lang: string;
  label: string;
  autoFocus?: boolean;
  placeholder?: string;
}) {
  const { t } = useTranslation();
  const n = charCount(value);
  const ref = useRef<HTMLTextAreaElement>(null);

  return (
    <div className="field">
      <label className="label" htmlFor="editor">
        {label}
      </label>
      <textarea
        id="editor"
        ref={ref}
        className="textarea"
        value={value}
        lang={lang}
        autoFocus={autoFocus}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        spellCheck
      />
      <div className="editor-meta">
        <span className="muted small">{t('editor.dictationTip')}</span>
        <span className="muted small" aria-live="polite">
          {n > MAX_CONTRIBUTION_CHARS * 0.8 ? (
            <span style={{ color: n > MAX_CONTRIBUTION_CHARS ? 'var(--danger)' : undefined }}>
              {t('editor.chars', { count: n, max: MAX_CONTRIBUTION_CHARS })} ·{' '}
            </span>
          ) : null}
          {status === 'saving' ? t('editor.saving') : status === 'offline' ? t('editor.offline') : t('editor.autosaved')}
        </span>
      </div>
      {n > MAX_CONTRIBUTION_CHARS && (
        <div className="notice error">{t('editor.tooLong', { max: MAX_CONTRIBUTION_CHARS })}</div>
      )}
    </div>
  );
}

export function NextSees({ body }: { body: string }) {
  const { t } = useTranslation();
  const fold = computeFold(body);
  if (!fold.text) return null;
  return (
    <div className="next-sees">
      <div className="caption">{t('editor.nextSees')}</div>
      <div>{fold.text}</div>
      {fold.shortened && <div className="muted small" style={{ marginTop: 6 }}>{t('editor.foldShortened')}</div>}
    </div>
  );
}
