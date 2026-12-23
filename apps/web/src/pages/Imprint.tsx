import { useTranslation } from 'react-i18next';
import { OperatorAddress, Page, TopBar } from '../components/ui';
import { useProviders } from '../lib/hooks';

/** Imprint (legal notice, § 5 DDG) in the current app language. Public, no sign-in needed. */
export function ImprintPage() {
  const { t } = useTranslation();
  const providers = useProviders();
  const operator = providers.data?.operator ?? null;
  return (
    <Page>
      <TopBar back="/" title={t('common.appName')} />
      <article className="about legal">
        <h2>{t('imprint.title')}</h2>
        <h3>{t('imprint.provider')}</h3>
        {operator ? (
          <OperatorAddress operator={operator} />
        ) : (
          <p className="muted">{providers.isLoading ? '…' : t('imprint.missing')}</p>
        )}
        <h3>{t('imprint.contentTitle')}</h3>
        <p>{t('imprint.content')}</p>
        <h3>{t('imprint.sourceTitle')}</h3>
        <p>
          {t('imprint.source')}{' '}
          <a href="https://github.com/cadavre-app/cadavre-exquis" target="_blank" rel="noreferrer">github.com/cadavre-app/cadavre-exquis</a>
        </p>
      </article>
    </Page>
  );
}
