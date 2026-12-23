import { useMutation, useQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams, useSearchParams } from 'react-router';
import type { FullStory } from '@cadavre/contract';
import { REACTIONS } from '@cadavre/domain';
import { ArrowIcon, ChevronDownIcon, ShareIcon, SpeakerIcon, StopIcon } from '../components/icons';
import { Avatar, ErrorNote, Loading, Page, TopBar, TopLinks } from '../components/ui';
import { api } from '../lib/api';
import { formatRelative } from '../lib/format';
import { useNow } from '../lib/hooks';
import { useLiveUpdates } from '../lib/live';
import { readAloud, speechSupported } from '../lib/speech';
import { StoryCreature } from '../components/creature/StoryCreature';

function Afterglow({ story, refetch }: { story: FullStory; refetch: () => void }) {
  const { t } = useTranslation();
  const now = useNow(30_000);
  const [comment, setComment] = useState('');
  const [picker, setPicker] = useState(false);
  const [shareMsg, setShareMsg] = useState('');

  const react = useMutation({
    mutationFn: (emoji: string) => api.post(`/api/stories/${story.id}/reactions`, { emoji }),
    onSuccess: () => {
      setPicker(false);
      refetch();
    },
  });
  const send = useMutation({
    mutationFn: () => api.post(`/api/stories/${story.id}/comments`, { body: comment }),
    onSuccess: () => {
      setComment('');
      refetch();
    },
  });
  const share = useMutation({
    mutationFn: () => api.post<{ url: string }>(`/api/stories/${story.id}/share`),
    onSuccess: async ({ url }) => {
      const text = t('story.shareText', { name: story.matchName });
      if (navigator.share) {
        await navigator.share({ title: text, text, url }).catch(() => undefined);
      } else {
        await navigator.clipboard?.writeText(url);
        setShareMsg(t('story.linkCopied'));
      }
    },
  });

  return (
    <section className="field" style={{ gap: 16, marginTop: 8 }}>
      <h2 style={{ fontSize: 22 }}>{t('story.afterglow')}</h2>
      <div>
        <p className="label">{t('story.reactions')}</p>
        <div className="reactions">
          {story.reactions.map((r) => (
            <button key={r.emoji} className={`reaction ${r.mine ? 'mine' : ''}`} onClick={() => react.mutate(r.emoji)}>
              <span className="emoji">{r.emoji}</span> {r.nicknames.join(', ')}
            </button>
          ))}
          <button className="icon-btn" aria-label={t('story.addReaction')} onClick={() => setPicker((v) => !v)}>
            +
          </button>
        </div>
        {picker && (
          <div className="emoji-picker" style={{ marginTop: 10 }}>
            {REACTIONS.map((e) => (
              <button key={e} onClick={() => react.mutate(e)}>
                {e}
              </button>
            ))}
          </div>
        )}
      </div>
      <div>
        <p className="label">{t('story.comments')}</p>
        {story.comments.length === 0 && <p className="muted">{t('story.noComments')}</p>}
        {story.comments.map((c) => (
          <div key={c.id} className="comment">
            <Avatar name={c.authorNickname} />
            <div>
              <div>
                <strong>{c.authorNickname}</strong> <span className="muted small">· {formatRelative(c.createdAt, now)}</span>
              </div>
              <div style={{ whiteSpace: 'pre-wrap' }}>{c.body}</div>
            </div>
          </div>
        ))}
      </div>
      <form
        className="comment-form"
        onSubmit={(e) => {
          e.preventDefault();
          if (comment.trim()) send.mutate();
        }}
      >
        <input
          className="input"
          value={comment}
          maxLength={500}
          placeholder={t('story.commentPlaceholder')}
          onChange={(e) => setComment(e.target.value)}
          aria-label={t('story.commentPlaceholder')}
        />
        <button className="send-btn" aria-label={t('story.send')} disabled={!comment.trim() || send.isPending}>
          <ArrowIcon />
        </button>
      </form>
      <ErrorNote error={send.error ?? react.error ?? share.error} />
      <button className="btn share" onClick={() => share.mutate()}>
        <ShareIcon /> {t('story.share')}
      </button>
      {shareMsg && <p className="notice ok">{shareMsg}</p>}
    </section>
  );
}

export function StoryPage() {
  const { t } = useTranslation();
  const { id } = useParams();
  const [params] = useSearchParams();
  const q = useQuery({ queryKey: ['story', id], queryFn: () => api.get<FullStory>(`/api/stories/${id}`) });
  useLiveUpdates(q.data?.matchId);
  // Everything is unfolded by default; "step by step" folds it back for the ritual.
  const [shown, setShown] = useState(Number.POSITIVE_INFINITY);
  const [reading, setReading] = useState<number | null>(null);
  const stopRef = useRef<(() => void) | null>(null);
  const autoRead = useRef(params.get('read') === '1');

  const total = q.data?.contributions.length ?? 0;

  const startReading = () => {
    if (!q.data) return;
    stopRef.current?.();
    stopRef.current = readAloud(
      q.data.contributions.map((c) => c.body),
      q.data.language,
      (i) => {
        setReading(i);
        setShown((n) => Math.max(n, i + 1));
      },
      () => setReading(null),
    );
  };
  const stopReading = () => {
    stopRef.current?.();
    stopRef.current = null;
    setReading(null);
  };

  useEffect(() => () => stopRef.current?.(), []);
  useEffect(() => {
    if (q.data && autoRead.current && speechSupported()) {
      autoRead.current = false;
      startReading();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q.data]);

  if (!q.data) return <Loading error={q.error} />;
  const s = q.data;
  const all = shown >= total;
  const visible = Math.min(shown, total);

  return (
    <Page>
      <TopLinks roundsOf={s.matchId} />
      <TopBar title={t('story.title', { name: s.starterNickname })} back={`/m/${s.matchId}/r/${s.roundId}`} />
      <div className="story-companion">
        <StoryCreature kind={s.creature} size={96} nudge />
        <span className="muted small">
          {t('creatures.companionBy')}{' '}
          <Link to={`/wesen/${s.creature}`}>{t(`creatures.names.${s.creature}`)}</Link>
        </span>
      </div>
      {/* Always at hand while scrolling: read aloud (icon and word) and unfold everything. */}
      <div className="story-actions">
        {speechSupported() && (
          <button
            className={`btn small ${reading !== null ? 'active' : ''}`}
            aria-pressed={reading !== null}
            onClick={reading !== null ? stopReading : startReading}
          >
            {reading !== null ? <StopIcon /> : <SpeakerIcon />} {reading !== null ? t('story.stopReading') : t('story.readAloud')}
          </button>
        )}
        {all ? (
          total > 1 && (
            <button className="btn small" onClick={() => setShown(1)}>
              {t('story.stepByStep')}
            </button>
          )
        ) : (
          <button className="btn small" onClick={() => setShown(total)}>
            {t('story.showAll')}
          </button>
        )}
        {!all && <span className="muted small story-progress">{t('story.progress', { shown: visible, total })}</span>}
      </div>
      {/* One sheet of paper: the contributions run on as one story, separated only by fold lines. */}
      <div className="story-sheet" lang={s.language}>
        {s.contributions.slice(0, visible).map((c, i) => (
          <article key={c.id} className={`contribution ${reading === i ? 'reading' : ''}`}>
            {c.body}
            {/* The name sits at the end of the text, so the parts stay close together. */}
            <span className="by">— {c.authorNickname}</span>
          </article>
        ))}
        {!all && (
          <button className="folded" onClick={() => setShown((n) => n + 1)}>
            {t('story.folded', { n: shown + 1 })} <ChevronDownIcon />
          </button>
        )}
      </div>
      {!all && (
        <button className="btn primary" onClick={() => setShown((n) => Math.min(n, total) + 1)}>
          {t('story.unfoldNext')}
        </button>
      )}
      {/* Reactions and comments are always visible, also while parts are still folded. */}
      <Afterglow story={s} refetch={() => void q.refetch()} />
    </Page>
  );
}
