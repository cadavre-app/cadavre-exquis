import { useTranslation } from 'react-i18next';
import { OperatorAddress, Page, TopBar } from '../components/ui';
import { currentLocale } from '../i18n';
import { PRIVACY } from '../legal/privacy';
import { useProviders } from '../lib/hooks';

/** Privacy policy in the current app language. Public, no sign-in needed. */
export function PrivacyPage() {
  const { t, i18n } = useTranslation();
  const providers = useProviders();
  const text = PRIVACY[currentLocale()];
  const operator = providers.data?.operator ?? null;
  return (
    <Page>
      <TopBar back="/" title={t('common.appName')} />
      <article className="about legal" key={i18n.language}>
        <h2>{text.title}</h2>
        <p className="muted small">{text.updated}</p>
        <p>{text.intro}</p>
        <h3>{text.controllerTitle}</h3>
        {operator ? (
          <OperatorAddress operator={operator} />
        ) : (
          <p className="muted">{providers.isLoading ? '…' : text.controllerMissing}</p>
        )}
        {text.sections.map((s) => (
          <section key={s.title}>
            <h3>{s.title}</h3>
            {s.paragraphs.map((p, i) => (
              <p key={i}>{p}</p>
            ))}
          </section>
        ))}
      </article>
    </Page>
  );
}
