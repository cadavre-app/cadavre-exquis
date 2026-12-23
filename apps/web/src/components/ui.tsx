import { Fragment, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router';
import { APP_LOCALES, type AppLocale, currentLocale, setLocale } from '../i18n';
import { api } from '../lib/api';
import { errorText, splitDuration } from '../lib/format';
import { BackIcon, HomeIcon } from './icons';

export function Page({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <main className={`page ${className}`}>{children}</main>;
}

/** True when the browser can go back to an earlier page of this app. */
export function inAppHistory(): boolean {
  return ((window.history.state as { idx?: number } | null)?.idx ?? 0) > 0;
}

export function TopBar({
  title,
  back,
  aside,
  right,
}: {
  title?: ReactNode;
  /**
   * A path: back to where the visitor came from within the app, or to this
   * parent page when the page was opened directly (replacing it, so that back
   * from the parent does not lead here again). true: browser back. Or a handler.
   */
  back?: string | true | (() => void);
  aside?: ReactNode;
  right?: ReactNode;
}) {
  const navigate = useNavigate();
  const { t } = useTranslation();
  return (
    <header className="topbar">
      {back && (
        <button
          className="icon-btn plain"
          aria-label={t('common.back')}
          onClick={() => {
            if (typeof back === 'function') back();
            else if (back === true || inAppHistory()) void navigate(-1);
            else void navigate(back, { replace: true });
          }}
        >
          <BackIcon />
        </button>
      )}
      {title !== undefined && <h1>{title}</h1>}
      {aside && <span className="aside">{aside}</span>}
      {right}
    </header>
  );
}

export function Spinner() {
  return <div className="spinner" role="status" aria-label="…" />;
}

export function ErrorNote({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const { t } = useTranslation();
  if (!error) return null;
  return (
    <div className="notice error" role="alert">
      {errorText(error)}{' '}
      {onRetry && (
        <button className="link-btn" onClick={onRetry}>
          {t('common.retry')}
        </button>
      )}
    </div>
  );
}

export function Loading({ error, onRetry }: { error?: unknown; onRetry?: () => void }) {
  return (
    <Page>
      {error ? (
        <>
          <ErrorNote error={error} onRetry={onRetry} />
          <Link to="/" className="btn">
            Cadavre Exquis
          </Link>
        </>
      ) : (
        <Spinner />
      )}
    </Page>
  );
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  label?: string;
}) {
  return (
    <div className="segmented" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          className={value === o.value ? 'on' : ''}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Countdown({ label, sub, ms }: { label: string; sub: string; ms: number }) {
  const { t } = useTranslation();
  const { days, hours, minutes } = splitDuration(ms);
  return (
    <section className="countdown" aria-label={`${label} ${sub}`}>
      <div className="what">
        <div style={{ fontWeight: 700 }}>{label}</div>
        <div className="muted">{sub}</div>
      </div>
      <div className="boxes" aria-live="off">
        <div className="box">
          <div className="num">{days}</div>
          <div className="unit">{t('overview.days')}</div>
        </div>
        <div className="box">
          <div className="num">{hours}</div>
          <div className="unit">{t('overview.hours')}</div>
        </div>
        <div className="box">
          <div className="num">{minutes}</div>
          <div className="unit">{t('overview.minutes')}</div>
        </div>
      </div>
    </section>
  );
}

export function LangSwitch() {
  const { i18n } = useTranslation();
  const change = (l: AppLocale) => {
    setLocale(l);
    api.patch('/api/me', { locale: l }).catch(() => undefined);
  };
  const cur = currentLocale();
  return (
    <div className="lang-switch" key={i18n.language}>
      {APP_LOCALES.map((l, i) => (
        <Fragment key={l.id}>
          {i > 0 && <span className="muted">·</span>}
          <button className={cur === l.id ? 'on' : ''} onClick={() => change(l.id)} lang={l.id}>
            {l.name}
          </button>
        </Fragment>
      ))}
    </div>
  );
}

export function Avatar({ name, big = false }: { name: string; big?: boolean }) {
  return <span className={`avatar ${big ? 'big' : ''}`}>{Array.from(name.trim())[0]?.toUpperCase() ?? '?'}</span>;
}

/** Way back to the start page: all my matches and "start a new match". */
export function HomeLink() {
  const { t } = useTranslation();
  return (
    <Link to="/" className="home-link">
      <HomeIcon /> {t('overview.allMatches')}
    </Link>
  );
}

/**
 * Top row of most pages: all matches on the left; on the right the gallery
 * and, inside a match, the overview of all its rounds.
 */
export function TopLinks({ roundsOf, home = true }: { roundsOf?: string; home?: boolean }) {
  const { t } = useTranslation();
  return (
    <nav className="top-links">
      {home ? <HomeLink /> : <span />}
      <span className="top-links-right">
        {roundsOf && (
          <Link to={`/m/${roundsOf}/runden`} className="home-link">
            {t('rounds.short')}
          </Link>
        )}
        <Link to="/wesen" className="home-link">
          {t('gallery.short')}
        </Link>
      </span>
    </nav>
  );
}

/** Name, postal address and email of the operator (privacy policy, imprint). */
export function OperatorAddress({ operator }: { operator: { name: string; address: string; email: string } }) {
  return (
    <p className="address">
      {operator.name}
      {operator.address && (
        <>
          <br />
          {operator.address.split('\n').map((line, i) => (
            <span key={i}>
              {line}
              <br />
            </span>
          ))}
        </>
      )}
      <a href={`mailto:${operator.email}`}>{operator.email}</a>
    </p>
  );
}

/** Link to the privacy policy, at the bottom of public pages and the settings. */
export function LegalFooter() {
  const { t } = useTranslation();
  return (
    <p className="legal-footer muted small">
      <Link to="/privacy">{t('legal.privacy')}</Link>
      {' · '}
      <Link to="/impressum">{t('legal.imprint')}</Link>
    </p>
  );
}

/** "How long?" – players often wonder; any length works, only the last sentence is passed on. */
export function LengthTip() {
  const { t } = useTranslation();
  return (
    <p className="length-tip small">
      <strong>{t('lengthTip.title')}</strong> {t('lengthTip.text')}
    </p>
  );
}
