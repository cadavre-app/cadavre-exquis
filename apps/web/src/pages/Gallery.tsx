/** Gallery of all creatures and a detail view per creature (D-44). Public; the detail lists my stories when signed in. */
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link, Navigate, useParams } from 'react-router';
import { CREATURES, isCreature } from '@cadavre/domain';
import type { CreatureStories } from '@cadavre/contract';
import { StoryCreature } from '../components/creature/StoryCreature';
import { HomeLink, LegalFooter, Page, Spinner, TopBar } from '../components/ui';
import { api } from '../lib/api';
import { formatDate } from '../lib/format';
import { useMe } from '../lib/hooks';

const ALL = ['leiche', ...CREATURES] as const;

export function GalleryPage() {
  const { t } = useTranslation();
  return (
    <Page>
      <HomeLink />
      <TopBar title={t('gallery.title')} />
      <p className="muted">{t('gallery.intro')}</p>
      <div className="gallery-grid">
        {ALL.map((kind, i) => (
          <div key={kind} className="gallery-cell">
            <StoryCreature kind={kind} size={92} nudge={i % 4 === 1} hint={i === 1} />
            <Link to={`/wesen/${kind}`} className="gallery-name">
              {t(`creatures.names.${kind}`)} ›
            </Link>
          </div>
        ))}
      </div>
      <LegalFooter />
    </Page>
  );
}

export function CreaturePage() {
  const { t } = useTranslation();
  const { kind } = useParams();
  const me = useMe();
  const valid = kind === 'leiche' || isCreature(kind);
  const stories = useQuery({
    queryKey: ['creature-stories', kind],
    queryFn: () => api.get<CreatureStories>(`/api/creatures/${kind}/stories`),
    enabled: !!me.data && valid && kind !== 'leiche',
  });
  if (!valid || !kind) return <Navigate to="/wesen" replace />;
  const k = kind as (typeof ALL)[number];

  return (
    <Page>
      <HomeLink />
      <TopBar back="/wesen" title={t('gallery.back')} />
      <StoryCreature kind={k} size={200} className="corpse-hero" nudge hint />
      <div style={{ textAlign: 'center' }}>
        <h2>{t(`creatures.names.${k}`)}</h2>
        <p className="muted">{t(`creatures.lines.${k}`)}</p>
      </div>
      {me.data && k !== 'leiche' && (
        <section>
          <p className="label">{t('gallery.accompanied')}</p>
          {stories.isLoading && <Spinner />}
          {stories.data && stories.data.stories.length === 0 && <p className="muted">{t('gallery.none')}</p>}
          <div className="rows">
            {stories.data?.stories.map((s) => (
              <Link key={s.id} to={`/s/${s.id}`} className="row match-card">
                <span style={{ minWidth: 0 }}>
                  <strong>{t('gallery.storyOf', { name: s.starterNickname })}</strong>
                  <span className="muted small" style={{ display: 'block' }}>
                    {t('gallery.roundOf', { match: s.matchName, number: s.roundNumber })}
                    {s.revealedAt ? ` · ${formatDate(s.revealedAt)}` : ''}
                  </span>
                  <span className="quote small" style={{ display: 'block' }}>
                    {s.teaser}
                  </span>
                </span>
                <span aria-hidden="true">›</span>
              </Link>
            ))}
          </div>
        </section>
      )}
      <LegalFooter />
    </Page>
  );
}
