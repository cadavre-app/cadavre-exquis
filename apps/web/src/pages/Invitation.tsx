import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, Navigate, useNavigate, useParams } from 'react-router';
import type { InviteInfo, NotifyPrefs } from '@cadavre/contract';

const DEFAULT_NOTIFY_PREFS: NotifyPrefs = { newRound: true, storiesWaiting: true, reveal: true };
import { PrefsForm } from '../components/PrefsForm';
import { PushSetup } from '../components/PushSetup';
import { Corpse } from '../components/Corpse';
import { ErrorNote, LegalFooter, Loading, Page, TopBar } from '../components/ui';
import { api } from '../lib/api';
import { formatDay, formatTime, rhythmLabel, weekdayName } from '../lib/format';
import { useMe } from '../lib/hooks';

function useInvite(code: string | undefined) {
  return useQuery({ queryKey: ['invite', code], queryFn: () => api.get<InviteInfo>(`/api/invites/${code}`) });
}

/** B1: invitation landing page. */
export function InvitationPage() {
  const { t } = useTranslation();
  const { code } = useParams();
  const me = useMe();
  const navigate = useNavigate();
  const info = useInvite(code);
  const [showWhat, setShowWhat] = useState(false);
  if (!info.data) return <Loading error={info.error} />;
  const d = info.data;

  const when =
    d.settings?.rhythm === 'weekly' && d.settings.weekday
      ? `${weekdayName(d.settings.weekday)}, ${d.settings.time}`
      : d.settings?.rhythm === 'daily'
        ? rhythmLabel(d.settings)
        : d.nextRevealAt
        ? `${formatDay(d.nextRevealAt, d.settings?.timeZone)}, ${formatTime(d.nextRevealAt, d.settings?.timeZone)}`
        : '';

  const play = () => {
    if (d.alreadyMember && d.matchId) navigate(`/m/${d.matchId}`);
    else if (me.data) navigate(`/i/${code}/join`);
    else navigate(`/login?redirect=${encodeURIComponent(`/i/${code}/join`)}`);
  };

  return (
    <Page>
      <header className="topbar">
        <strong style={{ fontSize: 20 }}>{t('common.appName')}</strong>
        <span style={{ color: 'var(--accent)', fontStyle: 'italic' }}>{t('common.subtitle')}</span>
      </header>
      <Corpse className="corpse-hero" width={190} label={t('write.corpse')} />
      <div>
        <h2 style={{ fontSize: 34 }}>{t('invitation.invites', { name: d.inviterNickname ?? d.groupName })}</h2>
        <p className="muted" style={{ fontSize: 19, marginTop: 6 }}>
          {t('invitation.toMatch', { name: d.matchName ?? d.groupName })}
        </p>
      </div>
      <div className="card rows" style={{ padding: '4px 20px' }}>
        {d.settings && (
          <div className="row">
            <span className="k">{t('invitation.reveal')}</span>
            <span className="v">{rhythmLabel(d.settings)}</span>
          </div>
        )}
        {d.nextRevealAt && (
          <div className="row">
            <span className="k">{t('invitation.nextReveal')}</span>
            <span className="v">{formatDay(d.nextRevealAt, d.settings?.timeZone)}</span>
          </div>
        )}
        <div className="row">
          <span className="k">{t('invitation.members')}</span>
          <span className="v">{d.memberNicknames.join(', ')}</span>
        </div>
      </div>
      <div>
        <p className="label">{t('invitation.howTitle')}</p>
        <ol style={{ paddingLeft: 22, margin: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
          <li>{t('invitation.how1')}</li>
          <li>{t('invitation.how2')}</li>
          <li>{t('invitation.how3', { when })}</li>
        </ol>
      </div>
      {showWhat && <p className="card gray">{t('invitation.whatText')}</p>}
      <div className="bottom">
        {d.alreadyMember && <p className="muted center">{t('invitation.alreadyMember')}</p>}
        <button className="btn primary" onClick={play}>
          {d.alreadyMember ? t('common.toMatch') : t('invitation.play')}
        </button>
        <button className="link-btn" onClick={() => setShowWhat((v) => !v)}>
          {t('invitation.what')}
        </button>
        <Link to="/about" className="link-btn center">
          {t('about.link')}
        </Link>
      </div>
      <LegalFooter />
    </Page>
  );
}

/** B2: nickname and notifications. */
export function JoinPage() {
  const { t } = useTranslation();
  const { code } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const me = useMe();
  const info = useInvite(code);
  const [nickname, setNickname] = useState<string | null>(null);
  const [prefs, setPrefs] = useState(DEFAULT_NOTIFY_PREFS);

  const join = useMutation({
    mutationFn: () =>
      api.post<{ matchId: string | null }>(`/api/invites/${code}/join`, {
        nickname: (nickname ?? me.data?.displayName ?? '').trim(),
        notifyPrefs: prefs,
      }),
    onSuccess: async (res) => {
      await qc.invalidateQueries({ queryKey: ['matches'] });
      navigate(res.matchId ? `/m/${res.matchId}` : '/', { replace: true });
    },
  });

  if (!info.data || !me.data) return <Loading error={info.error ?? me.error} />;
  if (info.data.alreadyMember && info.data.matchId) {
    return <Navigate to={`/m/${info.data.matchId}`} replace />;
  }
  const nick = nickname ?? me.data.displayName;

  return (
    <Page>
      <TopBar title={t('join.title')} back={`/i/${code}`} />
      <p className="muted">{t('join.signedInAs', { name: me.data.email ?? me.data.displayName })}</p>
      <div className="field">
        <label className="label" htmlFor="nick">
          {t('join.nickname')}
        </label>
        <input id="nick" className="input" value={nick} maxLength={40} onChange={(e) => setNickname(e.target.value)} />
      </div>
      <div className="field">
        <span className="label" style={{ marginBottom: 0 }}>
          {t('prefs.title')}
        </span>
        <p className="muted">{t('prefs.hint')}</p>
        <PrefsForm value={prefs} onChange={setPrefs} />
      </div>
      <PushSetup />
      <ErrorNote error={join.error} />
      <div className="bottom">
        <button className="btn primary" disabled={!nick.trim() || join.isPending} onClick={() => join.mutate()}>
          {t('join.continue')}
        </button>
        <Link to={`/i/${code}`} className="visually-hidden">
          {t('common.back')}
        </Link>
      </div>
    </Page>
  );
}
