import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams } from 'react-router';
import type { OwnStoryEditor, SubmitResponse } from '@cadavre/contract';
import { computeFold, inspirationPrefill, validateBody } from '@cadavre/domain';
import { NextSees, TextEditor, clearBackup, readBackup, useAutosave } from '../components/editor';
import type { SentState } from './Overview';
import { ErrorNote, LengthTip, Loading, Page, TopBar } from '../components/ui';
import { api, isApiError } from '../lib/api';

function Editor({ data, onSubmitted }: { data: OwnStoryEditor; onSubmitted: (r: SubmitResponse) => void }) {
  const { t } = useTranslation();
  const backupKey = `ce:own:${data.roundId}`;
  const initial = (() => {
    const backup = readBackup(backupKey);
    const server = data.draft?.body ?? '';
    if (backup && backup.body.trim() && backup.at > Date.parse(data.draft?.updatedAt ?? '0') && backup.body !== server) {
      return backup.body;
    }
    return server || inspirationPrefill(data.inspiration.text);
  })();
  const editor = useAutosave({
    initial,
    backupKey,
    save: (body) => api.put(`/api/matches/${data.matchId}/own-story/draft`, { body, revision: data.draft?.revision ?? 0 }),
  });
  const [foldNotice, setFoldNotice] = useState(false);

  const submit = useMutation({
    mutationFn: async () => {
      await editor.flush().catch(() => undefined);
      return api.post<SubmitResponse>(`/api/matches/${data.matchId}/own-story/submit`, {
        body: editor.body,
        fold: computeFold(editor.body).text,
      });
    },
    onSuccess: (r) => {
      clearBackup(backupKey);
      onSubmitted(r);
    },
    onError: (err) => {
      if (isApiError(err, 'fold_mismatch')) setFoldNotice(true);
    },
  });

  const source =
    data.inspiration.source === 'predefined'
      ? t('own.fromPredefined')
      : data.inspiration.packName
        ? t('own.fromTheme', { pack: data.inspiration.packName })
        : t('own.fromBase');
  const lang = document.documentElement.lang;

  return (
    <>
      <div className="card soft">
        <div className="caption" style={{ color: 'var(--accent)', fontWeight: 700 }}>
          {t('own.inspiration')}
        </div>
        <p className="quote" style={{ fontSize: 21 }}>
          {data.inspiration.text}
        </p>
        <p className="small muted">{source}</p>
        <p className="small" style={{ marginTop: 6 }}>{t('own.ownStart')}</p>
      </div>
      <LengthTip />
      <TextEditor value={editor.body} onChange={editor.setBody} status={editor.status} lang={lang} label={t('own.firstContribution')} />
      <p className="muted small">{t('own.noTimer')}</p>
      <NextSees body={editor.body} />
      {foldNotice && <div className="notice">{t('preview.foldChanged')}</div>}
      <ErrorNote error={submit.error && !isApiError(submit.error, 'fold_mismatch') ? submit.error : null} />
      <div className="bottom">
        <button className="btn primary" disabled={!!validateBody(editor.body) || submit.isPending} onClick={() => submit.mutate()}>
          {t('own.submit')}
        </button>
      </div>
    </>
  );
}

export function OwnStoryPage() {
  const { t } = useTranslation();
  const { id } = useParams();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const q = useQuery({
    queryKey: ['own-story', id],
    queryFn: () => api.get<OwnStoryEditor>(`/api/matches/${id}/own-story`),
    refetchOnWindowFocus: false,
  });

  // Sent is final (D-33): back to the match, where a notice confirms it.
  const onSubmitted = (r: SubmitResponse) => {
    void qc.invalidateQueries({ queryKey: ['overview', id] });
    void qc.removeQueries({ queryKey: ['own-story', id] });
    navigate(`/m/${id}`, { replace: true, state: { sent: { fold: r.fold, ownStory: true } } satisfies SentState });
  };

  if (!q.data) return <Loading error={q.error} onRetry={() => void q.refetch()} />;
  const d = q.data;

  return (
    <Page>
      <TopBar title={t('own.title')} back={`/m/${id}`} />
      {d.alreadyStarted ? (
        <>
          <p>{t('own.already')}</p>
          <Link to={`/m/${id}`} className="btn primary">
            {t('common.toMatch')}
          </Link>
        </>
      ) : (
        <Editor key={d.roundId} data={d} onSubmitted={onSubmitted} />
      )}
    </Page>
  );
}
