import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams, useSearchParams } from 'react-router';
import type { Overview } from '@cadavre/contract';
import { findThemePack } from '@cadavre/content';
import { CheckIcon } from '../components/icons';
import { Avatar, Loading, Page, TopBar, TopLinks } from '../components/ui';
import { currentLocale } from '../i18n';
import { api } from '../lib/api';
import { formatDay, rhythmLabel } from '../lib/format';

export function InviteSharePage() {
  const { t } = useTranslation();
  const { id } = useParams();
  const [params] = useSearchParams();
  const created = params.get('created') === '1';
  const [copied, setCopied] = useState(false);
  const ov = useQuery({ queryKey: ['overview', id], queryFn: () => api.get<Overview>(`/api/matches/${id}`) });
  if (!ov.data) return <Loading error={ov.error} onRetry={() => void ov.refetch()} />;
  const { match, round, members } = ov.data;
  const url = match.inviteUrl;
  const display = url.replace(/^https?:\/\//, '');
  const pack = findThemePack(match.settings.themePack);

  const copy = async () => {
    await navigator.clipboard?.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  const share = async () => {
    const text = t('invite.shareText', { name: match.name });
    if (navigator.share) {
      await navigator.share({ title: match.name, text, url }).catch(() => undefined);
    } else {
      await copy();
    }
  };

  return (
    <Page>
      <TopLinks roundsOf={id} />
      <TopBar title={t('invite.title')} back={`/m/${id}`} />
      {created && (
        <div style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
          <span className="check-circle">
            <CheckIcon />
          </span>
          <h3 style={{ fontSize: 20 }}>{t('invite.created')}</h3>
        </div>
      )}
      <div className="card">
        <p className="label">{t('invite.link')}</p>
        <div className="link-box">{display}</div>
        <div className="btn-row">
          <button className="btn" onClick={copy}>
            {copied ? t('common.copied') : t('common.copy')}
          </button>
          <button className="btn primary" onClick={share}>
            {t('common.share')}
          </button>
        </div>
        <p className="muted small">{t('invite.hint')}</p>
      </div>
      <div className="rows">
        <div className="row">
          <span className="k">{t('invite.group')}</span>
          <span className="v">{match.name}</span>
        </div>
        <div className="row">
          <span className="k">{t('invite.reveal')}</span>
          <span className="v">{rhythmLabel(match.settings)}</span>
        </div>
        {round && (
          <div className="row">
            <span className="k">{round.number === 1 ? t('invite.firstReveal') : t('invite.nextReveal')}</span>
            <span className="v">{formatDay(round.revealAt, match.settings.timeZone)}</span>
          </div>
        )}
        <div className="row">
          <span className="k">{t('invite.theme')}</span>
          <span className="v">{pack ? pack.name[currentLocale()] : '–'}</span>
        </div>
        <div className="row">
          <span className="k">{t('invite.inspirations')}</span>
          <span className="v">{match.settings.inspirationMode === 'random' ? t('invite.random') : t('invite.predefined')}</span>
        </div>
      </div>
      <div>
        <p className="label">{t('invite.members')}</p>
        {members.map((m) => (
          <div key={m.nickname} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '6px 0' }}>
            <Avatar name={m.nickname} />
            <span>
              {m.isMe ? t('common.youSuffix', { name: m.nickname }) : m.nickname}
              {m.role === 'game_master' && <span className="muted"> · {t('common.gameMaster')}</span>}
            </span>
          </div>
        ))}
      </div>
      <div className="bottom">
        <Link to={`/m/${id}`} className="btn">
          {t('common.toMatch')}
        </Link>
      </div>
    </Page>
  );
}
