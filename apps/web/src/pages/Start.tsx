import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router';
import type { MatchSummary } from '@cadavre/contract';
import { Corpse } from '../components/Corpse';
import { LangSwitch, LegalFooter, LengthTip, Page, TopLinks } from '../components/ui';
import { api } from '../lib/api';
import { formatShort } from '../lib/format';
import { useMe } from '../lib/hooks';

/** Extracts the invite code from a pasted link or a bare code. */
export function inviteCodeFrom(input: string): string | null {
  const text = input.trim();
  const m = /\/i\/([a-z0-9]{3,16})/i.exec(text) ?? /^([a-z0-9]{3,16})$/i.exec(text);
  return m ? m[1]!.toLowerCase() : null;
}

export function StartPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const me = useMe();
  const matches = useQuery({
    queryKey: ['matches'],
    queryFn: () => api.get<MatchSummary[]>('/api/matches'),
    enabled: !!me.data,
  });
  const [showInvite, setShowInvite] = useState(false);
  const [invite, setInvite] = useState('');
  const code = inviteCodeFrom(invite);

  return (
    <Page>
      <TopLinks home={false} />
      <div>
        <h1 className="brand">{t('common.appName')}</h1>
        <p className="brand-sub">{t('common.subtitle')}</p>
      </div>
      <Corpse className="corpse-hero" width={200} label={t('write.corpse')} />

      {matches.data && matches.data.length > 0 ? (
        <section>
          <p className="label">{t('start.myMatches')}</p>
          <div className="rows">
            {matches.data.map((m) => (
              <Link key={m.id} to={`/m/${m.id}`} className="row match-card">
                <span>
                  <strong>{m.name}</strong>
                  <br />
                  <span className="muted small">
                    {m.currentRound
                      ? `${t('start.roundLine', { number: m.currentRound.number })} · ${
                          m.currentRound.status === 'grace'
                            ? t('start.grace')
                            : t('start.revealOn', { date: formatShort(m.currentRound.revealAt) })
                        }`
                      : t('start.finished')}
                  </span>
                </span>
                <span aria-hidden="true">›</span>
              </Link>
            ))}
          </div>
        </section>
      ) : (
        <>
          <div className="last-sentence">{t('start.foldExample')}</div>
          <ol className="steps" style={{ listStyle: 'none', padding: 0 }}>
            {[t('start.step1'), t('start.step2'), t('start.step3')].map((s, i) => (
              <li key={i} className="step">
                <span className="n">{i + 1}</span>
                <span>{s}</span>
              </li>
            ))}
          </ol>
          <LengthTip />
        </>
      )}

      <div className="bottom">
        <Link to="/new" className="btn primary">
          {t('start.newMatch')}
        </Link>
        {showInvite ? (
          <form
            className="field"
            onSubmit={(e) => {
              e.preventDefault();
              if (code) navigate(`/i/${code}`);
            }}
          >
            <label className="label" htmlFor="invite">
              {t('start.inviteLabel')}
            </label>
            <div className="btn-row">
              <input
                id="invite"
                className="input"
                style={{ flex: 3 }}
                value={invite}
                autoFocus
                placeholder={t('start.invitePlaceholder')}
                onChange={(e) => setInvite(e.target.value)}
              />
              <button className="btn primary small" disabled={!code} style={{ flex: 1 }}>
                {t('start.go')}
              </button>
            </div>
          </form>
        ) : (
          <button className="btn" onClick={() => setShowInvite(true)}>
            {t('start.haveInvite')}
          </button>
        )}
        <Link to="/about" className="link-btn center">
          {t('about.link')}
        </Link>
        <LangSwitch />
      </div>
      <LegalFooter />
    </Page>
  );
}
