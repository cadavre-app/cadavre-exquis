import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useSearchParams } from 'react-router';
import type { DevUser, EmailLoginResponse, Me } from '@cadavre/contract';
import { ErrorNote, LegalFooter, Page, Spinner, TopBar } from '../components/ui';
import { currentLocale, setLocale } from '../i18n';
import { api } from '../lib/api';
import { useMe, useProviders } from '../lib/hooks';

function safeRedirect(value: string | null): string {
  if (!value || !value.startsWith('/') || value.startsWith('//')) return '/';
  return value;
}

const LOGO: Record<string, string> = { google: 'G', apple: '', microsoft: 'M', facebook: 'f' };

export function LoginPage() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const redirect = safeRedirect(params.get('redirect'));
  const providers = useProviders();
  const hasOAuth = (providers.data?.oauth.length ?? 0) > 0;
  const me = useMe();
  const [email, setEmail] = useState('');
  const oauthError = params.get('error');

  useEffect(() => {
    if (me.data) navigate(redirect, { replace: true });
  }, [me.data, navigate, redirect]);

  const send = useMutation({
    mutationFn: () => api.post<EmailLoginResponse>('/api/auth/email', { email, redirect, locale: currentLocale() }),
  });

  const devUsers = useQuery({
    queryKey: ['dev-users'],
    queryFn: () => api.get<DevUser[]>('/api/dev/users'),
    enabled: !!providers.data?.devLogin,
  });

  const devLogin = useMutation({
    mutationFn: (userId: string) => api.post<Me>('/api/dev/login', { userId }),
    onSuccess: async (user) => {
      if (user.locale) setLocale(user.locale);
      await qc.resetQueries();
      navigate(redirect, { replace: true });
    },
  });

  return (
    <Page>
      <TopBar title={t('login.title')} back={redirect === '/' ? '/' : true} />
      <div>
        <h2>{t('login.heading')}</h2>
        <p className="muted" style={{ marginTop: 8 }}>
          {hasOAuth ? t('login.intro') : t('login.introEmail')}
        </p>
      </div>
      {oauthError && <div className="notice error">{t(`login.${oauthError}`, { defaultValue: t('login.oauth_failed') })}</div>}

      {hasOAuth && (
        <div className="field">
          {(providers.data?.oauth ?? []).map((p) => (
            <a
              key={p.id}
              className="btn provider-btn"
              href={`/api/auth/oauth/${p.id}?redirect=${encodeURIComponent(redirect)}`}
            >
              <span className="logo">{LOGO[p.id] ?? p.name[0]}</span>
              {t('login.continueWith', { provider: p.name })}
            </a>
          ))}
        </div>
      )}

      {/* Social login only appears when a provider is configured on the server. */}
      {hasOAuth && <div className="divider">{t('login.orPasswordless')}</div>}

      {send.data ? (
        <div className="field">
          <div className="notice ok">{t('login.sent')}</div>
          {send.data.devLink && (
            <a className="btn" href={send.data.devLink.replace(/^https?:\/\/[^/]+/, '')}>
              {t('login.devLink')}
            </a>
          )}
        </div>
      ) : (
        <form
          className="field"
          onSubmit={(e) => {
            e.preventDefault();
            send.mutate();
          }}
        >
          <label className="label" htmlFor="email">
            {t('login.email')}
          </label>
          <input
            id="email"
            className="input"
            type="email"
            autoComplete="email"
            inputMode="email"
            required
            placeholder={t('login.emailPlaceholder')}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <button className="btn primary" disabled={send.isPending || !email.includes('@')}>
            {t('login.sendLink')}
          </button>
          <ErrorNote error={send.error} />
        </form>
      )}

      {providers.data?.devLogin && devUsers.data && (
        <div className="dev-panel">
          <strong>{t('login.devTitle')}</strong>
          <span>{t('login.devHint')}</span>
          <div className="btns">
            {devUsers.data.map((u) => (
              <button key={u.id} onClick={() => devLogin.mutate(u.id)} title={u.memberships.join(', ')}>
                {u.displayName}
                {u.isDemo ? ' ✱' : ''}
              </button>
            ))}
          </div>
          <ErrorNote error={devLogin.error} />
        </div>
      )}

      <p className="muted small center" style={{ marginTop: 'auto' }}>
        {t('login.matrixLater')}
      </p>
      <LegalFooter />
    </Page>
  );
}

export function VerifyPage() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const token = params.get('token') ?? '';
  const redirect = safeRedirect(params.get('redirect'));
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);

  // Sign in only on a click: mail security scanners (e.g. Microsoft Safe Links)
  // open links and run their scripts, which would otherwise use up the one-time link.
  const signIn = () => {
    setBusy(true);
    api
      .post<Me>('/api/auth/email/verify', { token })
      .then(async (user) => {
        if (user.locale) setLocale(user.locale);
        await qc.resetQueries();
        navigate(redirect, { replace: true });
      })
      .catch((e: unknown) => {
        setError(e);
        setBusy(false);
      });
  };

  return (
    <Page>
      <TopBar title={t('login.title')} />
      {error ? (
        <>
          <div className="notice error">{t('verify.failed')}</div>
          <Link className="btn primary" to={`/login?redirect=${encodeURIComponent(redirect)}`}>
            {t('verify.again')}
          </Link>
        </>
      ) : (
        <>
          <p className="center">{t('verify.prompt')}</p>
          <button className="btn primary" disabled={busy} onClick={signIn}>
            {t('verify.button')}
          </button>
          {busy && <Spinner />}
        </>
      )}
    </Page>
  );
}
