import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams } from 'react-router';
import type { ReservationView, SavedDraft, SubmitResponse } from '@cadavre/contract';
import { HEARTBEAT_INTERVAL_MS, RESERVATION_IDLE_MS, computeFold, validateBody } from '@cadavre/domain';
import { NextSees, TextEditor, clearBackup, readBackup, useAutosave } from '../components/editor';
import { PauseIcon, PlayIcon } from '../components/icons';
import type { SentState } from './Overview';
import { StoryCreature } from '../components/creature/StoryCreature';
import { ErrorNote, LengthTip, Loading, Page, TopBar } from '../components/ui';
import { api, isApiError, serverNow } from '../lib/api';
import { formatClock, formatTime } from '../lib/format';
import { useNow, useProviders } from '../lib/hooks';
import { useLiveUpdates } from '../lib/live';
import { pushCapable } from '../lib/push';

function useReservation(rid: string | undefined) {
  return useQuery({
    queryKey: ['reservation', rid],
    queryFn: () => api.get<ReservationView>(`/api/reservations/${rid}`),
    refetchOnWindowFocus: true,
  });
}

function TimerCard({
  view,
  localExpiresAt,
  empty,
  onToggle,
  busy,
}: {
  view: ReservationView;
  localExpiresAt: number | null;
  empty: boolean;
  onToggle: () => void;
  busy: boolean;
}) {
  const { t } = useTranslation();
  const now = useNow(500);
  const paused = view.state === 'paused';
  const remaining = paused ? (view.pausedRemainingMs ?? RESERVATION_IDLE_MS) : Math.max(0, (localExpiresAt ?? now) - now);
  const label = paused
    ? t('write.timerPaused')
    : empty
      ? t('write.timerReturn')
      : t('write.timerSend');
  const pct = Math.min(100, (remaining / RESERVATION_IDLE_MS) * 100);
  return (
    <section className={`timer ${paused ? 'paused' : ''}`} aria-live="polite">
      <div className="muted small">{label}</div>
      <div className="head">
        <span className="clock" role="timer">
          {formatClock(remaining)}
        </span>
        <button className="btn small pill" onClick={onToggle} disabled={busy} aria-pressed={paused}>
          {paused ? <PlayIcon /> : <PauseIcon />} {paused ? t('write.resume') : t('write.pause')}
        </button>
      </div>
      <div className="progress">
        <div style={{ width: `${pct}%` }} />
      </div>
      <p className="muted small">
        {paused ? t('write.pausedHint') : `${t('write.hint')} ${pushCapable() ? '' : t('write.hintNoPush')}`.trim()}
      </p>
    </section>
  );
}

function DraftPicker({ matchId, onPick }: { matchId: string; onPick: (text: string) => void }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const drafts = useQuery({
    queryKey: ['drafts', matchId],
    queryFn: () => api.get<SavedDraft[]>(`/api/matches/${matchId}/drafts`),
  });
  if (!drafts.data?.length) return null;
  return (
    <div>
      <button className="link-btn accent" onClick={() => setOpen((v) => !v)}>
        {t('editor.insertDraft')} ({drafts.data.length})
      </button>
      {open && (
        <div className="field">
          {drafts.data.map((d) => (
            <button
              key={d.id}
              className="card"
              style={{ textAlign: 'left', cursor: 'pointer' }}
              onClick={async () => {
                onPick(d.body);
                setOpen(false);
                await api.del(`/api/drafts/${d.id}`).catch(() => undefined);
                void drafts.refetch();
              }}
            >
              {d.body}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * What came before: the story's creature (D-44) next to the folded earlier
 * contributions, which stay hidden until the reveal, and the visible last sentence.
 * The blurred lines are filler text; real texts never reach the browser (ADR 0010).
 */
function FoldedStory({ view }: { view: ReservationView }) {
  const { t } = useTranslation();
  const before = Math.max(1, view.contributionNumber - 1);
  const sheets =
    before <= 2
      ? Array.from({ length: before }, (_, i) => t('write.folded.one', { n: i + 1 }))
      : [t('write.folded.one', { n: 1 }), t('write.folded.range', { from: 2, to: before })];
  return (
    <section className="folded-story">
      <StoryCreature kind={view.creature} pokeKey={view.id} size={140} hint />
      <div className="folded-column">
        <p className="visually-hidden">{t('write.folded.hidden', { count: before })}</p>
        {sheets.map((label, i) => (
          <div key={label} className="folded-sheet" aria-hidden="true">
            <div className="folded-label">{label}</div>
            <p className="folded-filler">{t(i % 2 ? 'write.folded.filler2' : 'write.folded.filler1')}</p>
          </div>
        ))}
        <div className="last-sentence">
          <div className="caption">{t('write.lastSentence')}</div>
          {view.fold}
        </div>
      </div>
    </section>
  );
}

function Editor({ view, refetch }: { view: ReservationView; refetch: () => void }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const providers = useProviders();
  const backupKey = `ce:res:${view.id}`;
  const lastSaved = useRef(view.draft.body);
  const [foldNotice, setFoldNotice] = useState(false);
  const [localExpiresAt, setLocalExpiresAt] = useState<number | null>(view.expiresAt ? Date.parse(view.expiresAt) : null);
  const stateRef = useRef(view.state);
  stateRef.current = view.state;

  useEffect(() => {
    setLocalExpiresAt(view.expiresAt ? Date.parse(view.expiresAt) : null);
  }, [view.expiresAt]);

  const initial = (() => {
    const backup = readBackup(backupKey);
    if (backup && backup.body !== view.draft.body && backup.at > Date.parse(view.draft.updatedAt)) return backup.body;
    return view.draft.body;
  })();

  const onInput = useCallback(() => {
    // Every input restarts the visible timer at once; the server follows with the next save.
    if (stateRef.current === 'running') setLocalExpiresAt(serverNow() + RESERVATION_IDLE_MS);
  }, []);

  const editor = useAutosave({
    initial,
    backupKey,
    onInput,
    save: async (body) => {
      const res = await api.put<{ state?: string; expiresAt?: string | null }>(`/api/reservations/${view.id}/draft`, {
        body,
        revision: view.draft.revision,
        pushCapable: pushCapable(),
      });
      lastSaved.current = body;
      if (res.state !== stateRef.current) refetch();
      else if (res.expiresAt) setLocalExpiresAt(Date.parse(res.expiresAt));
      return res;
    },
  });

  // Heartbeat while visible. The timer keeps running when the app is left; the
  // server only needs to know whether the countdown can be seen (ADR 0009).
  useEffect(() => {
    const beat = () => {
      if (document.visibilityState === 'visible') {
        void api.post(`/api/reservations/${view.id}/heartbeat`, { pushCapable: pushCapable() }).catch(() => undefined);
      }
    };
    beat();
    const id = setInterval(beat, HEARTBEAT_INTERVAL_MS);
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        if (stateRef.current === 'running') {
          void api.beacon(`/api/reservations/${view.id}/heartbeat`, { pushCapable: pushCapable(), visible: false });
        }
      } else {
        beat();
        refetch();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [view.id, refetch]);

  // When the timer runs out, ask the server what happened.
  const now = useNow(1000);
  useEffect(() => {
    if (view.state === 'running' && localExpiresAt && now > localExpiresAt + 1500) refetch();
  }, [now, localExpiresAt, view.state, refetch]);

  const toggle = useMutation({
    mutationFn: async () => {
      if (view.state === 'running') return api.post(`/api/reservations/${view.id}/pause`, {});
      return api.post(`/api/reservations/${view.id}/resume`);
    },
    onSuccess: () => refetch(),
  });

  const giveBack = useMutation({
    mutationFn: async () => {
      await editor.flush().catch(() => undefined);
      return api.post(`/api/reservations/${view.id}/return`);
    },
    onSuccess: () => {
      clearBackup(backupKey);
      navigate(`/m/${view.matchId}`);
    },
  });

  const submit = useMutation({
    mutationFn: async () => {
      await editor.flush().catch(() => undefined);
      return api.post<SubmitResponse>(`/api/reservations/${view.id}/submit`, {
        body: editor.body,
        fold: computeFold(editor.body).text,
      });
    },
    onSuccess: (res) => {
      clearBackup(backupKey);
      // Sent is final (D-33): back to the match, where a notice confirms it.
      void qc.invalidateQueries({ queryKey: ['overview', view.matchId] });
      navigate(`/m/${view.matchId}`, { state: { sent: { fold: res.fold } } satisfies SentState });
    },
    onError: (err) => {
      if (isApiError(err, 'fold_mismatch')) setFoldNotice(true);
      else refetch();
    },
  });

  const lang = document.documentElement.lang;

  return (
    <>
      <TopBar
        title={t('write.storyOf', { name: view.starterNickname })}
        back={`/m/${view.matchId}`}
        aside={t('write.number', { n: view.contributionNumber })}
      />
      {view.roundStatus === 'grace' && view.graceUntil && (
        <div className="notice">{t('write.grace', { time: formatTime(view.graceUntil) })}</div>
      )}
      <TimerCard
        view={view}
        localExpiresAt={localExpiresAt}
        empty={!editor.body.trim()}
        onToggle={() => toggle.mutate()}
        busy={toggle.isPending}
      />
      <FoldedStory view={view} />
      <LengthTip />
      <TextEditor value={editor.body} onChange={editor.setBody} status={editor.status} lang={lang} label={t('write.howContinues')} />
      {/* Inline fold preview: the sentence the next writer will see (no extra confirmation step, D-35). */}
      <NextSees body={editor.body} />
      {foldNotice && <div className="notice">{t('preview.foldChanged')}</div>}
      <DraftPicker matchId={view.matchId} onPick={(text) => editor.setBody(editor.body ? `${editor.body} ${text}` : text)} />
      {providers.data?.devLogin && view.state === 'running' && (
        <button
          className="link-btn"
          style={{ alignSelf: 'flex-start', fontSize: 13 }}
          onClick={() => void api.post(`/api/dev/reservations/${view.id}/expire-soon`).then(refetch)}
        >
          {t('write.devExpire')}
        </button>
      )}
      <ErrorNote
        error={giveBack.error ?? toggle.error ?? (submit.error && !isApiError(submit.error, 'fold_mismatch') ? submit.error : null)}
      />
      <div className="bottom">
        <div className="btn-row">
          <button
            className="btn"
            disabled={giveBack.isPending}
            onClick={() => {
              if (!editor.body.trim() || window.confirm(t('write.returnConfirm'))) giveBack.mutate();
            }}
          >
            {t('write.return')}
          </button>
          <button
            className="btn primary"
            disabled={!!validateBody(editor.body) || submit.isPending}
            onClick={() => {
              setFoldNotice(false);
              submit.mutate();
            }}
          >
            {t('write.send')}
          </button>
        </div>
      </div>
    </>
  );
}

function Ended({ view }: { view: ReservationView }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const saved = useRef(false);
  const backupKey = `ce:res:${view.id}`;
  const [kept, setKept] = useState(false);

  // Text that only existed on this device (e.g. typed offline) goes to "My drafts".
  useEffect(() => {
    if (saved.current) return;
    saved.current = true;
    const backup = readBackup(backupKey);
    if (backup && backup.body.trim() && view.endReason !== 'sent' && backup.body.trim() !== view.draft.body.trim()) {
      void api.post(`/api/matches/${view.matchId}/drafts`, { body: backup.body }).then(() => setKept(true));
    }
    clearBackup(backupKey);
  }, [backupKey, view]);

  const pickUp = useMutation({
    mutationFn: () =>
      api.post<{ reservationId: string }>(`/api/stories/${view.storyId}/reserve`, { fromDraftId: view.keptDraft?.id }),
    onSuccess: (res) => navigate(`/m/${view.matchId}/write/${res.reservationId}`, { replace: true }),
  });

  const reason = view.endReason ?? 'sent';
  // Time ran out while the writer was away: nothing was sent, the text was kept.
  const heading = reason === 'auto_returned' && view.keptDraft ? t('write.ended.auto_returned_kept') : t(`write.ended.${reason}`);
  return (
    <>
      <TopBar title={t('write.storyOf', { name: view.starterNickname })} back={`/m/${view.matchId}`} />
      <h2 style={{ marginTop: 20 }}>{heading}</h2>
      {(kept || view.keptDraft) && reason !== 'released' && <p className="muted">{t('write.draftKept')}</p>}
      {view.keptDraft && (
        <div className="card gray" style={{ whiteSpace: 'pre-wrap' }}>
          {view.keptDraft.body}
        </div>
      )}
      {view.keptDraft && !view.canContinue && reason === 'auto_returned' && (
        <p className="muted small">{t('write.storyNotFree')}</p>
      )}
      <ErrorNote error={pickUp.error} />
      <div className="bottom">
        {view.keptDraft && view.canContinue && (
          <button className="btn primary" disabled={pickUp.isPending} onClick={() => pickUp.mutate()}>
            {t('write.pickUp')}
          </button>
        )}
        <Link to={`/m/${view.matchId}`} className={view.keptDraft && view.canContinue ? 'btn' : 'btn primary'}>
          {t('common.toMatch')}
        </Link>
      </div>
    </>
  );
}

export function WritePage() {
  const { t } = useTranslation();
  const { id, rid } = useParams();
  const qc = useQueryClient();
  const q = useReservation(rid);
  useLiveUpdates(id);
  const refetch = useCallback(() => {
    void q.refetch();
    void qc.invalidateQueries({ queryKey: ['overview', id] });
  }, [q, qc, id]);

  if (!q.data) return <Loading error={q.error} onRetry={() => void q.refetch()} />;
  const view = q.data;

  return (
    <Page>
      {view.state === 'ended' || view.state === 'submitted' ? (
        <Ended view={view} />
      ) : (
        <Editor key={view.id} view={view} refetch={refetch} />
      )}
    </Page>
  );
}
