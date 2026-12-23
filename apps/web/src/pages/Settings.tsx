import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams } from 'react-router';
import type { Me, NotifyPrefs } from '@cadavre/contract';
import { PrefsForm } from '../components/PrefsForm';
import { PushSetup } from '../components/PushSetup';
import { ErrorNote, LangSwitch, Loading, Page, TopBar, TopLinks } from '../components/ui';
import { VoicePicker } from '../components/VoicePicker';
import { api } from '../lib/api';
import { useMe, useProviders } from '../lib/hooks';
import { useOverview } from './Overview';

export function SettingsPage() {
  const { t } = useTranslation();
  const { id } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const me = useMe();
  const providers = useProviders();
  const ov = useOverview(id);
  const [nickname, setNickname] = useState('');
  const [prefs, setPrefs] = useState<NotifyPrefs | null>(null);
  const [saved, setSaved] = useState(false);
  const [dirty, setDirty] = useState(false);

  // Follow the server state (it may change elsewhere, e.g. through an unsubscribe
  // link) until the user starts editing here.
  useEffect(() => {
    if (ov.data && !dirty) {
      setNickname(ov.data.me.nickname);
      setPrefs(ov.data.me.notifyPrefs);
    }
  }, [ov.data, dirty]);

  const save = useMutation({
    mutationFn: () => api.patch(`/api/matches/${id}/membership`, { nickname: nickname.trim(), notifyPrefs: prefs }),
    onSuccess: async () => {
      setSaved(true);
      setDirty(false);
      await qc.invalidateQueries({ queryKey: ['overview', id] });
    },
  });

  const emailPref = useMutation({
    mutationFn: (on: boolean) => api.patch<Me>('/api/me', { emailNotifications: on }),
    onSuccess: (user) => qc.setQueryData(['me'], user),
  });

  const logout = useMutation({
    mutationFn: () => api.post('/api/auth/logout'),
    onSuccess: async () => {
      await qc.resetQueries();
      navigate('/', { replace: true });
    },
  });

  const endMatch = useMutation({
    mutationFn: () => api.post(`/api/matches/${id}/end`),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['overview', id] });
      navigate(`/m/${id}`);
    },
  });

  const deleteAccount = useMutation({
    mutationFn: () => api.post('/api/me/delete', { confirm: true }),
    onSuccess: async () => {
      await qc.resetQueries();
      navigate('/', { replace: true });
    },
  });

  if (!ov.data || !prefs) return <Loading error={ov.error} />;

  return (
    <Page>
      <TopLinks roundsOf={id} />
      <TopBar title={t('settings.title')} back={`/m/${id}`} />
      <div className="field">
        <label className="label" htmlFor="nick">
          {t('settings.nickname')}
        </label>
        <input
          id="nick"
          className="input"
          value={nickname}
          maxLength={40}
          onChange={(e) => {
            setNickname(e.target.value);
            setSaved(false);
            setDirty(true);
          }}
        />
      </div>
      <div className="field">
        <span className="label">{t('prefs.title')}</span>
        <PrefsForm
          value={prefs}
          onChange={(p) => {
            setPrefs(p);
            setSaved(false);
            setDirty(true);
          }}
        />
      </div>
      <button className="btn primary" disabled={!nickname.trim() || save.isPending} onClick={() => save.mutate()}>
        {saved ? t('common.saved') : t('common.save')}
      </button>
      <ErrorNote error={save.error} />
      <div className="field">
        <span className="label">{t('settings.push')}</span>
        <PushSetup />
      </div>
      {me.data && (
        <div className="field">
          <span className="label">{t('emailPrefs.title')}</span>
          <label className="check">
            <input
              type="checkbox"
              checked={me.data.emailNotifications}
              disabled={emailPref.isPending}
              onChange={(e) => emailPref.mutate(e.target.checked)}
            />
            <span>{t('emailPrefs.label')}</span>
          </label>
          <p className="muted small">{t('emailPrefs.hint')}</p>
          <ErrorNote error={emailPref.error} />
        </div>
      )}
      <div className="field">
        <span className="label">{t('settings.language')}</span>
        <LangSwitch />
      </div>
      <VoicePicker />
      {ov.data.members.some((m) => m.isMe && m.role === 'game_master') && ov.data.match.status === 'active' && !ov.data.match.endRequested && (
        <div className="field">
          <span className="label">{t('settings.endMatch')}</span>
          <p className="muted small">{t('settings.endMatchHint')}</p>
          <button
            className="btn"
            disabled={endMatch.isPending}
            onClick={() => {
              if (window.confirm(t('settings.endMatchConfirm'))) endMatch.mutate();
            }}
          >
            {t('settings.endMatchButton')}
          </button>
          <ErrorNote error={endMatch.error} />
        </div>
      )}
      <div className="field">
        <span className="label">{t('settings.account')}</span>
        <p className="muted">{t('settings.signedInAs', { name: me.data?.email ?? me.data?.displayName ?? '' })}</p>
        <button className="btn" onClick={() => logout.mutate()}>
          {t('common.logout')}
        </button>
      </div>
      <div className="field">
        <span className="label">{t('settings.yourData')}</span>
        <a className="btn" href="/api/me/export" download>
          {t('settings.export')}
        </a>
        <p className="muted small">{t('settings.deleteHint')}</p>
        <button
          className="btn"
          disabled={deleteAccount.isPending}
          onClick={() => {
            if (window.confirm(t('settings.deleteConfirm'))) deleteAccount.mutate();
          }}
        >
          {t('settings.delete')}
        </button>
        <ErrorNote error={deleteAccount.error} />
      </div>
      <p className="muted small">
        <Link to="/privacy">{t('legal.privacy')}</Link>
        {' · '}
        <Link to="/impressum">{t('legal.imprint')}</Link>
        {' · '}
        {t('settings.license')}
        {providers.data?.sourceUrl && (
          <>
            {' · '}
            <a href={providers.data.sourceUrl} target="_blank" rel="noreferrer">
              {t('settings.source')}
            </a>
          </>
        )}
      </p>
    </Page>
  );
}
