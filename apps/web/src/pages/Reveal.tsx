import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router';
import type { Overview, RevealedRound } from '@cadavre/contract';
import { StoryCreature } from '../components/creature/StoryCreature';
import { SpeakerIcon } from '../components/icons';
import { Loading, Page, TopBar, TopLinks } from '../components/ui';
import { api } from '../lib/api';
import { formatShort } from '../lib/format';
import { speechSupported } from '../lib/speech';

export function RevealPage() {
  const { t } = useTranslation();
  const { id, roundId } = useParams();
  const [showAll, setShowAll] = useState(false);
  const q = useQuery({
    queryKey: ['round', roundId],
    queryFn: () => api.get<RevealedRound>(`/api/matches/${id}/rounds/${roundId}`),
  });
  const ov = useQuery({ queryKey: ['overview', id], queryFn: () => api.get<Overview>(`/api/matches/${id}`) });
  if (!q.data) return <Loading error={q.error} />;
  const d = q.data;
  const tz = ov.data?.match.settings.timeZone;
  const once = ov.data?.match.settings.rhythm === 'once';
  // Revealed rounds are listed newest first: the previous round is the next entry.
  const rounds = ov.data?.revealedRounds ?? [];
  const at = rounds.findIndex((r) => r.id === roundId);
  const prev = at >= 0 ? rounds[at + 1] : undefined;
  const next = at > 0 ? rounds[at - 1] : undefined;
  const visible = showAll ? d.stories : d.stories.slice(0, 3);

  return (
    <Page>
      <TopLinks roundsOf={id} />
      <TopBar
        back={`/m/${id}`}
        title={
          <span style={{ display: 'block' }}>
            {d.matchName}
            <span className="muted small" style={{ display: 'block', fontWeight: 400 }}>
              {t('reveal.roundLine', { number: d.round.number, date: d.round.revealedAt ? formatShort(d.round.revealedAt, tz) : '' })}
            </span>
          </span>
        }
      />
      <div>
        {(prev || next) && (
          <nav className="round-nav">
            {prev ? (
              <Link to={`/m/${id}/r/${prev.id}`} aria-label={t('reveal.prevRoundLabel', { number: prev.number })}>
                ‹ {t('reveal.roundPrev', { number: prev.number })}
              </Link>
            ) : (
              <span />
            )}
            {next && (
              <Link to={`/m/${id}/r/${next.id}`} aria-label={t('reveal.nextRoundLabel', { number: next.number })}>
                {t('reveal.roundNext', { number: next.number })} ›
              </Link>
            )}
          </nav>
        )}
        <h2 style={{ fontSize: 30 }}>
          {once && d.round.number === 1 ? t('reveal.titleOnce') : t('reveal.titleRound', { number: d.round.number })}
        </h2>
        <p className="muted" style={{ marginTop: 6 }}>
          {[
            t('reveal.stories', { count: d.stories.length }),
            t('reveal.contributions', { count: d.contributionCount }),
            t('reveal.people', { count: d.authorCount }),
          ].join(' · ')}
        </p>
      </div>
      {d.stories.length === 0 && <p className="muted">{t('reveal.empty')}</p>}
      {visible.map((s, i) => (
        <div key={s.id} className="card story-card">
          <div className="story-with-creature">
            <StoryCreature kind={s.creature} size={72} nudge={i === 0} hint={i === 0} />
            <div className="story-with-creature-body">
              <p className="quote" style={{ fontSize: 20 }}>
                {s.teaser}
              </p>
              <p className="muted small">
                {t('reveal.startedBy', { name: s.starterNickname })} · {t('reveal.contributions', { count: s.contributionCount })}{' '}
                {s.endedEarly && <span className="badge warn">{t('reveal.endedEarly')}</span>}
              </p>
            </div>
          </div>
          <div className="btn-row" style={{ justifyContent: 'flex-start' }}>
            <Link to={`/s/${s.id}`} className="btn primary small" style={{ flex: 'none' }}>
              {t('reveal.unfold')}
            </Link>
            {speechSupported() && (
              <Link to={`/s/${s.id}?read=1`} className="btn small" style={{ flex: 'none' }}>
                <SpeakerIcon /> {t('reveal.readAloud')}
              </Link>
            )}
          </div>
        </div>
      ))}
      {!showAll && d.stories.length > 3 && (
        <button className="link-btn" style={{ alignSelf: 'flex-start' }} onClick={() => setShowAll(true)}>
          {t('reveal.more', { count: d.stories.length - 3 })}
        </button>
      )}
      {/* Only on the newest revealed round: for older rounds the next one is revealed too. */}
      {d.nextRound && !next && (
        <div className="bottom" style={{ borderTop: '1px solid var(--line)', paddingTop: 18 }}>
          <p>{t('reveal.nextRound', { number: d.nextRound.number, date: formatShort(d.nextRound.revealAt, tz) })}</p>
          <Link to={`/m/${id}`} className="btn">
            {t('reveal.toNewRound')}
          </Link>
        </div>
      )}
    </Page>
  );
}
