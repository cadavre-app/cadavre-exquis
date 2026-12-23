import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router';
import type { UnsubscribeInfo } from '@cadavre/contract';
import { ErrorNote, Loading, Page, TopBar } from '../components/ui';
import { api } from '../lib/api';

/**
 * Target of the unsubscribe links in notification emails. Opening the link
 * changes nothing (mail scanners open links too); the button does.
 */
export function UnsubscribePage() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const token = params.get('t') ?? '';
  const q = `/api/unsubscribe?t=${encodeURIComponent(token)}`;
  const info = useQuery({
    queryKey: ['unsubscribe', token],
    queryFn: () => api.get<UnsubscribeInfo>(q),
    retry: false,
  });
  const qc = useQueryClient();
  const confirm = useMutation({
    mutationFn: () => api.post(q),
    // Settings and overviews must show the new state, not what was cached before.
    onSuccess: () => qc.invalidateQueries({ predicate: (query) => query.queryKey[0] !== 'unsubscribe' }),
  });

  if (!info.data) return <Loading error={info.error} />;
  const d = info.data;
  // The match whose settings to offer; kept when switching from "this kind" to "all".
  const matchId = d.matchId ?? params.get('m');
  const vars = { kind: d.pref ? t(`prefs.${d.pref}`) : '', group: d.groupName ?? '' };

  return (
    <Page>
      <TopBar back="/" title={t('unsubscribe.title')} />
      {confirm.isSuccess ? (
        <p className="notice">{d.scope === 'all' ? t('unsubscribe.doneAll') : t('unsubscribe.donePref', vars)}</p>
      ) : (
        <>
          <p>{d.scope === 'all' ? t('unsubscribe.askAll') : t('unsubscribe.askPref', vars)}</p>
          <button className="btn primary" disabled={confirm.isPending} onClick={() => confirm.mutate()}>
            {t('unsubscribe.confirm')}
          </button>
          <ErrorNote error={confirm.error} />
        </>
      )}
      {matchId && (
        <Link className="btn" to={`/m/${matchId}/settings`}>
          {t('unsubscribe.settings')}
        </Link>
      )}
      {d.allToken && !confirm.isSuccess && (
        <button className="link-btn center" onClick={() => setParams({ t: d.allToken!, ...(d.matchId ? { m: d.matchId } : {}) })}>
          {t('unsubscribe.allInstead')}
        </button>
      )}
      <Link className="link-btn center" to="/">
        {t('unsubscribe.home')}
      </Link>
    </Page>
  );
}
