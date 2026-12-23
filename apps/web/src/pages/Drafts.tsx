import { useMutation, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router';
import type { SavedDraft } from '@cadavre/contract';
import { Loading, Page, TopBar, TopLinks } from '../components/ui';
import { api } from '../lib/api';
import { formatRelative } from '../lib/format';
import { useNow } from '../lib/hooks';
import { StoryCreature } from '../components/creature/StoryCreature';

interface MyContribution {
  id: string;
  body: string;
  fold: string;
  storyStarterNickname: string;
  createdAt: string;
}

export function DraftsPage() {
  const { t } = useTranslation();
  const { id } = useParams();
  const now = useNow(60_000);
  const drafts = useQuery({ queryKey: ['drafts', id], queryFn: () => api.get<SavedDraft[]>(`/api/matches/${id}/drafts`) });
  const mine = useQuery({
    queryKey: ['my-contributions', id],
    queryFn: () => api.get<MyContribution[]>(`/api/matches/${id}/my-contributions`),
  });
  const del = useMutation({
    mutationFn: (draftId: string) => api.del(`/api/drafts/${draftId}`),
    onSuccess: () => void drafts.refetch(),
  });
  if (!drafts.data) return <Loading error={drafts.error} />;

  return (
    <Page>
      <TopLinks roundsOf={id} />
      <TopBar title={t('drafts.title')} back={`/m/${id}`} />
      {drafts.data.length === 0 ? (
        <p className="muted">{t('drafts.empty')}</p>
      ) : (
        drafts.data.map((d) => (
          <div key={d.id} className="card story-with-creature">
            {d.creature && <StoryCreature kind={d.creature} size={56} />}
            <div className="story-with-creature-body">
            <p style={{ whiteSpace: 'pre-wrap' }}>{d.body}</p>
            <p className="muted small">
              {d.storyStarterNickname ? `${t('drafts.fromStory', { name: d.storyStarterNickname })} · ` : ''}
              {formatRelative(d.updatedAt, now)}
            </p>
            <div className="btn-row">
              <button className="btn small" onClick={() => void navigator.clipboard?.writeText(d.body)}>
                {t('common.copy')}
              </button>
              <button className="btn small" onClick={() => del.mutate(d.id)}>
                {t('common.delete')}
              </button>
            </div>
            </div>
          </div>
        ))
      )}
      {mine.data && mine.data.length > 0 && (
        <section className="field">
          <p className="label" style={{ marginTop: 12, marginBottom: 0 }}>
            {t('drafts.mine')}
          </p>
          <p className="muted small">{t('drafts.mineHint')}</p>
          {mine.data.map((c) => (
            <div key={c.id} className="card gray">
              <p style={{ whiteSpace: 'pre-wrap' }}>{c.body}</p>
              <p className="muted small">
                {t('drafts.inStory', { name: c.storyStarterNickname })} · {formatRelative(c.createdAt, now)}
              </p>
            </div>
          ))}
        </section>
      )}
    </Page>
  );
}
