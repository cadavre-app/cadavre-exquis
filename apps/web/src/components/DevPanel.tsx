import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { api } from '../lib/api';
import { errorText } from '../lib/format';
import { useProviders } from '../lib/hooks';

/** Development helpers, only shown when the server runs with DEV_LOGIN. */
export function DevPanel({ matchId }: { matchId: string }) {
  const { t } = useTranslation();
  const providers = useProviders();
  const qc = useQueryClient();
  const [msg, setMsg] = useState('');
  const run = useMutation({
    mutationFn: (path: string) => api.post<Record<string, unknown>>(path),
    onSuccess: async (res) => {
      setMsg(Array.isArray(res.actions) && res.actions.length ? (res.actions as string[]).join(', ') : t('dev.done'));
      await qc.invalidateQueries();
    },
    onError: (err) => setMsg(errorText(err)),
  });
  if (!providers.data?.devLogin) return null;
  return (
    <div className="dev-panel">
      <strong>{t('dev.title')}</strong>
      <div className="btns">
        <button onClick={() => run.mutate(`/api/dev/matches/${matchId}/demo-turn`)}>{t('dev.demoTurn')}</button>
        <button onClick={() => run.mutate(`/api/dev/matches/${matchId}/reveal-now`)}>{t('dev.revealNow')}</button>
        <Link to={`/login?redirect=${encodeURIComponent(`/m/${matchId}`)}`}>{t('dev.switchUser')}</Link>
        <a href="/api/dev/outbox" target="_blank" rel="noreferrer">
          {t('dev.outbox')}
        </a>
      </div>
      {msg && <span>{msg}</span>}
    </div>
  );
}
