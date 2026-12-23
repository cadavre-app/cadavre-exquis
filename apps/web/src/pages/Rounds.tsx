/** All rounds of a match at a glance (D-45): dates, stories, contributions, players and their creatures. */
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router';
import type { RoundsOverview } from '@cadavre/contract';
import { StoryCreature } from '../components/creature/StoryCreature';
import { Loading, Page, TopBar, TopLinks } from '../components/ui';
import { api } from '../lib/api';
import { formatDate, formatShort, rhythmLabel } from '../lib/format';

/** At most this many creatures per round are drawn; the rest is counted. */
const CREATURES_SHOWN = 10;

export function RoundsPage() {
  const { t } = useTranslation();
  const { id } = useParams();
  const q = useQuery({ queryKey: ['rounds', id], queryFn: () => api.get<RoundsOverview>(`/api/matches/${id}/rounds`) });
  if (!q.data) return <Loading error={q.error} onRetry={() => void q.refetch()} />;
  const d = q.data;
  const tz = d.settings.timeZone;

  return (
    <Page>
      <TopLinks />
      <TopBar
        back={`/m/${id}`}
        title={
          <span style={{ display: 'block' }}>
            {d.matchName}
            <span className="muted small" style={{ display: 'block', fontWeight: 400 }}>
              {rhythmLabel(d.settings)} · {t('rounds.since', { date: formatDate(d.createdAt, tz) })}
            </span>
          </span>
        }
      />
      <h2>{t('rounds.title')}</h2>
      <div className="card soft">
        <p className="label" style={{ marginTop: 0 }}>
          {t('rounds.totals')}
        </p>
        <ul className="stat-list">
          <li>{t('rounds.roundsCount', { count: d.totals.rounds })}</li>
          <li>{t('rounds.stories', { count: d.totals.stories })}</li>
          <li>{t('rounds.contributions', { count: d.totals.contributions })}</li>
          <li>{t('rounds.authors', { count: d.totals.authors })}</li>
          <li>{t('rounds.members', { count: d.totals.members })}</li>
        </ul>
      </div>
      {d.rounds.length === 0 && <p className="muted">{t('rounds.empty')}</p>}
      {d.rounds.map((r) => {
        const end = r.revealedAt ?? r.revealAt;
        return (
          <div key={r.id} className="card round-card">
            <div className="round-card-head">
              <h3>{t('rounds.round', { number: r.number })}</h3>
              <span className={`badge ${r.status === 'revealed' ? '' : 'writing'}`}>{t(`rounds.${r.status}`)}</span>
            </div>
            <p className="muted small">
              {r.status === 'revealed'
                ? t('rounds.period', { from: formatShort(r.startsAt, tz), to: formatShort(end, tz) })
                : `${formatShort(r.startsAt, tz)} · ${t('rounds.revealsAt', { date: formatShort(r.revealAt, tz) })}`}
            </p>
            <p>
              {[
                t('rounds.stories', { count: r.storyCount }),
                t('rounds.contributions', { count: r.contributionCount }),
                t('rounds.authors', { count: r.authorCount }),
              ].join(' · ')}
            </p>
            {r.storyCount > 0 && <p className="muted small">{t('rounds.longest', { count: r.longestStory })}</p>}
            {r.creatures.length > 0 && (
              <div className="round-creatures">
                {r.creatures.slice(0, CREATURES_SHOWN).map((c, i) => (
                  <StoryCreature key={i} kind={c} size={40} />
                ))}
                {r.creatures.length > CREATURES_SHOWN && <span className="muted small">+{r.creatures.length - CREATURES_SHOWN}</span>}
              </div>
            )}
            {r.status === 'revealed' && (
              <Link to={`/m/${id}/r/${r.id}`} className="btn small" style={{ alignSelf: 'flex-start' }}>
                {t('rounds.read')} ›
              </Link>
            )}
          </div>
        );
      })}
    </Page>
  );
}
