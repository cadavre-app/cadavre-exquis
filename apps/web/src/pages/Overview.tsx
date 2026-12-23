import { useMutation, useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import type { TFunction } from 'i18next';
import type { ActivityItem, Overview, OverviewStory, SuggestionResponse } from '@cadavre/contract';
import { DevPanel } from '../components/DevPanel';
import { GearIcon, PersonPlusIcon } from '../components/icons';
import { Corpse } from '../components/Corpse';
import { StoryCreature } from '../components/creature/StoryCreature';
import { Countdown, ErrorNote, Loading, Page, TopLinks } from '../components/ui';
import { api, isApiError } from '../lib/api';
import { formatRelative, formatShort, formatTime, rhythmLabel } from '../lib/format';
import { useNow } from '../lib/hooks';
import { useLiveUpdates } from '../lib/live';

/** Navigation state after sending a contribution: shown once as a notice in the overview. */
export interface SentState {
  sent: { fold: string; ownStory?: boolean };
}

function SentNotice({ sent, onClose }: { sent: SentState['sent']; onClose: () => void }) {
  const { t } = useTranslation();
  return (
    <div className="notice ok sent-notice" role="status">
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
        <strong style={{ flex: 1 }}>{sent.ownStory ? t('overview.sent.ownStory') : t('overview.sent.contribution')}</strong>
        <button className="link-btn small" onClick={onClose} aria-label={t('common.close')}>
          ✕
        </button>
      </div>
      {sent.fold && (
        <p className="small" style={{ margin: '6px 0 0' }}>
          {t('overview.sent.passedOn')} <span className="quote">{sent.fold}</span>
        </p>
      )}
    </div>
  );
}

export function useOverview(id: string | undefined) {
  return useQuery({
    queryKey: ['overview', id],
    queryFn: () => api.get<Overview>(`/api/matches/${id}`),
    refetchInterval: 30_000,
  });
}

function StoryBadge({ s }: { s: OverviewStory }) {
  const { t } = useTranslation();
  switch (s.status) {
    case 'free':
      return <span className="badge">{t('overview.status.free')}</span>;
    case 'writing':
      return (
        <span className="badge writing">
          {s.holderIsMe ? t('overview.status.writingMe') : t('overview.status.writing', { name: s.holderNickname })}
        </span>
      );
    case 'paused':
      return (
        <span className="badge paused">
          {s.holderIsMe ? t('overview.status.pausedMe') : t('overview.status.paused', { name: s.holderNickname })}
        </span>
      );
    case 'sending':
      return <span className="badge writing">{t('overview.status.sending')}</span>;
    default:
      return null;
  }
}

function activityText(a: ActivityItem, t: TFunction): string {
  const me = a.actorIsMe ? '_me' : '';
  switch (a.type) {
    case 'round_started':
      return t('overview.feed.round_started', { number: a.roundNumber });
    case 'member_joined':
    case 'story_started':
    case 'contribution_added':
      return t(`overview.feed.${a.type}${me}`, { name: a.actorNickname });
    case 'story_paused':
      return t('overview.feed.story_paused', { story: a.storyStarterNickname });
    case 'round_revealed':
      return t('overview.feed.round_revealed', { number: a.roundNumber });
    case 'stories_carried_over':
      return t('overview.feed.stories_carried_over', { count: a.count ?? 0 });
    default:
      return '';
  }
}

function ActionCard({ ov }: { ov: Overview }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [skip, setSkip] = useState<string[]>([]);
  const { round, ownStory, activeReservation } = ov;
  const canSuggest = !!round && round.status === 'open' && ownStory.started && !activeReservation;

  const suggestion = useQuery({
    queryKey: ['suggestion', ov.match.id, skip.join(',')],
    queryFn: () => api.get<SuggestionResponse>(`/api/matches/${ov.match.id}/suggestion?skip=${skip.join(',')}`),
    enabled: canSuggest,
  });

  const reserve = useMutation({
    mutationFn: (storyId: string) => api.post<{ reservationId: string }>(`/api/stories/${storyId}/reserve`),
    onSuccess: (r) => navigate(`/m/${ov.match.id}/write/${r.reservationId}`),
    onError: (err) => {
      if (isApiError(err, 'has_reservation') && err.data.reservationId) {
        navigate(`/m/${ov.match.id}/write/${err.data.reservationId as string}`);
      } else {
        void suggestion.refetch();
      }
    },
  });

  if (!round) {
    const last = ov.revealedRounds[0];
    return (
      <div className="card soft">
        <Corpse className="corpse-hero" width={150} label={t('write.corpse')} />
        <h3>{t('overview.finished.title')}</h3>
        <p>{t('overview.finished.text')}</p>
        {last && (
          <Link className="btn primary" to={`/m/${ov.match.id}/r/${last.id}`}>
            {t('overview.revealedBannerButton')}
          </Link>
        )}
        <Link className="btn" to="/new" style={{ marginTop: 10 }}>
          {t('start.newMatch')}
        </Link>
      </div>
    );
  }

  if (activeReservation) {
    const stateText =
      activeReservation.state === 'running'
        ? t('overview.active.running')
        : activeReservation.state === 'submitted'
          ? t('overview.active.submitted')
          : t('overview.active.paused');
    return (
      <div className="card soft">
        {activeReservation.creature && <StoryCreature kind={activeReservation.creature} size={84} className="corpse-hero" nudge />}
        <h3 style={{ fontSize: 22 }}>{t('overview.active.title', { name: activeReservation.starterNickname })}</h3>
        <p>{stateText}</p>
        <Link className="btn primary" to={`/m/${ov.match.id}/write/${activeReservation.id}`}>
          {t('overview.active.button')}
        </Link>
      </div>
    );
  }

  if (round.status === 'grace') {
    return (
      <div className="card warn">
        <h3>{t('overview.grace.title')}</h3>
        <p>{t('overview.grace.text', { time: round.graceUntil ? formatTime(round.graceUntil) : '' })}</p>
      </div>
    );
  }

  if (!ownStory.started) {
    const s = ov.match.settings;
    const insp =
      s.inspirationMode === 'predefined'
        ? t('overview.begin.predefined')
        : ownStory.inspirationLabel
          ? t('overview.begin.theme', { pack: ownStory.inspirationLabel })
          : t('overview.begin.base');
    return (
      <div className="card soft">
        <h3 style={{ fontSize: 24 }}>{t('overview.begin.title')}</h3>
        <p>{t('overview.begin.text')}</p>
        <Link className="btn primary" to={`/m/${ov.match.id}/begin`}>
          {ownStory.hasDraft ? t('overview.begin.continue') : t('overview.begin.button')}
        </Link>
        <p className="small">{insp}</p>
      </div>
    );
  }

  if (ownStory.pending) {
    return (
      <div className="card soft">
        <p>{t('overview.begin.pending')}</p>
      </div>
    );
  }

  const sug = suggestion.data?.suggestion;
  if (sug) {
    return (
      <div className="card soft">
        <StoryCreature kind={sug.creature} size={96} className="corpse-hero" pokeKey={sug.storyId} nudge hint />
        <h3 style={{ fontSize: 24 }}>{t('overview.waiting.title')}</h3>
        <p>
          {sug.neverWritten
            ? t('overview.waiting.never')
            : t('overview.waiting.revisit', { count: sug.othersSinceMine })}
        </p>
        <button className="btn primary" disabled={reserve.isPending} onClick={() => reserve.mutate(sug.storyId)}>
          {t('overview.waiting.button')}
        </button>
        {sug.total > 1 && (
          <button className="link-btn accent" onClick={() => setSkip((prev) => (prev.length + 1 >= sug.total ? [] : [...prev, sug.storyId]))}>
            {t('overview.waiting.other')}
          </button>
        )}
        <ErrorNote error={reserve.error} />
      </div>
    );
  }

  if (suggestion.isLoading) return <div className="card soft" style={{ minHeight: 120 }} />;

  return (
    <div className="card gray">
      <h3>{t('overview.none.title')}</h3>
      <p className="muted">{t('overview.none.text')}</p>
    </div>
  );
}

export function OverviewPage() {
  const { t } = useTranslation();
  const { id } = useParams();
  const ov = useOverview(id);
  const now = useNow(15_000);
  const location = useLocation();
  const navigate = useNavigate();
  const sent = (location.state as SentState | null)?.sent;
  useLiveUpdates(id);
  // Coming back from the editor: start at the top so the confirmation is visible.
  useEffect(() => {
    if (sent) window.scrollTo({ top: 0 });
  }, [sent]);

  if (!ov.data) return <Loading error={ov.error} onRetry={() => void ov.refetch()} />;
  const d = ov.data;
  const lastRevealed = d.revealedRounds[0];
  const recentReveal = lastRevealed && now - new Date(lastRevealed.revealedAt).getTime() < 6 * 86400_000;

  return (
    <Page>
      <TopLinks roundsOf={d.round || lastRevealed ? d.match.id : undefined} />
      <header className="topbar" style={{ alignItems: 'flex-start', marginTop: -8 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <h1 style={{ fontSize: 26, whiteSpace: 'normal' }}>{d.match.name}</h1>
          {d.round && (
            <p className="muted small">
              {t('overview.roundLine', { number: d.round.number, rhythm: rhythmLabel(d.match.settings) })}
            </p>
          )}
        </div>
        <Link to={`/m/${d.match.id}/invite`} className="icon-btn" aria-label={t('overview.invite')}>
          <PersonPlusIcon />
        </Link>
        <Link to={`/m/${d.match.id}/settings`} className="icon-btn" aria-label={t('overview.settings')}>
          <GearIcon />
        </Link>
      </header>

      {sent && <SentNotice sent={sent} onClose={() => void navigate('.', { replace: true, state: null })} />}

      {d.round && d.round.status === 'open' && (
        <Countdown
          label={t('overview.revealIn')}
          sub={formatShort(d.round.revealAt, d.match.settings.timeZone)}
          ms={new Date(d.round.revealAt).getTime() - now}
        />
      )}

      {recentReveal && lastRevealed && d.round && (
        <Link to={`/m/${d.match.id}/r/${lastRevealed.id}`} className="card match-card" style={{ borderColor: 'var(--accent-line)' }}>
          <strong>{t('overview.revealedBanner', { number: lastRevealed.number })}</strong>
          <span className="badge writing">{t('overview.revealedBannerButton')} ›</span>
        </Link>
      )}

      <ActionCard ov={d} />

      {d.round && (
        <section>
          <p className="label">{t('overview.stories')}</p>
          <div className="rows">
            {d.stories.map((s) => (
              <div key={s.id ?? 'me'} className={`row story-row ${s.status === 'not_started' ? 'me-not-started' : ''}`}>
                {s.creature ? <StoryCreature kind={s.creature} size={44} /> : <span className="creature-placeholder" aria-hidden="true" />}
                <span className="story-row-text">
                  <span className="who">{s.isMine ? t('common.youSuffix', { name: s.starterNickname }) : s.starterNickname}</span>
                  <span className="count">
                    {' · '}
                    {s.status === 'not_started'
                      ? t('overview.notStarted')
                      : t('overview.contributions', { count: s.contributionCount })}
                  </span>
                </span>
                <StoryBadge s={s} />
              </div>
            ))}
          </div>
          <p className="muted small" style={{ marginTop: 8 }}>
            {d.ownStory.started ? t('overview.hiddenHint') : t('overview.hiddenHintStart')}
          </p>
        </section>
      )}

      <section className="feed">
        <p className="label">{t('overview.activity')}</p>
        {d.activity.length === 0 ? (
          <p className="muted">{t('overview.noActivity')}</p>
        ) : (
          <div className="rows">
            {d.activity.slice(0, 8).map((a) => (
              <div key={a.id} className="row">
                <span>{activityText(a, t)}</span>
                <span className="when small">{formatRelative(a.at, now)}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="bottom">
        <Link to={`/m/${d.match.id}/drafts`} className="btn">
          {t('overview.drafts', { count: d.savedDraftCount })}
        </Link>
        <DevPanel matchId={d.match.id} />
      </div>
    </Page>
  );
}
