import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router';
import type { SharedStory } from '@cadavre/contract';
import { Loading, Page } from '../components/ui';
import { api } from '../lib/api';
import { StoryCreature } from '../components/creature/StoryCreature';

/** Public, read-only view of a shared story (no login needed). */
export function SharedPage() {
  const { t } = useTranslation();
  const { token } = useParams();
  const q = useQuery({ queryKey: ['shared', token], queryFn: () => api.get<SharedStory>(`/api/share/${token}`) });
  if (!q.data) return <Loading error={q.error} />;
  const s = q.data;
  return (
    <Page>
      <header className="topbar">
        <strong style={{ fontSize: 20 }}>{t('common.appName')}</strong>
        <span style={{ color: 'var(--accent)', fontStyle: 'italic' }}>{t('common.subtitle')}</span>
      </header>
      <div>
        <h2>{t('shared.title', { name: s.matchName })}</h2>
        <p className="muted">{t('shared.round', { number: s.roundNumber })}</p>
      </div>
      <div className="story-companion">
        <StoryCreature kind={s.creature} size={96} nudge hint />
        <span className="muted small">
          {t('creatures.companionBy')}{' '}
          <Link to={`/wesen/${s.creature}`}>{t(`creatures.names.${s.creature}`)}</Link>
        </span>
      </div>
      <div className="story-sheet" lang={s.language}>
        {s.contributions.map((c) => (
          <article key={c.seq} className="contribution">
            {c.body}
            <span className="by">{c.authorNickname}</span>
          </article>
        ))}
      </div>
      <div className="card soft" style={{ marginTop: 12 }}>
        <h3>{t('shared.cta')}</h3>
        <p>{t('shared.ctaText')}</p>
        <Link to="/" className="btn primary">
          {t('shared.start')}
        </Link>
      </div>
    </Page>
  );
}
