import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Corpse } from '../components/Corpse';
import { LegalFooter, Page, TopBar } from '../components/ui';

/** Background of the game: where the name comes from. Public, no sign-in needed. */
export function AboutPage() {
  const { t } = useTranslation();
  return (
    <Page>
      <TopBar back="/" title={t('common.appName')} />
      <Corpse className="corpse-hero" width={170} label={t('write.corpse')} />
      <article className="about">
        <h2>{t('about.title')}</h2>
        <p>{t('about.scene')}</p>
        <p>{t('about.unfold')}</p>
        <blockquote>
          <p lang="fr">{t('about.quote')}</p>
          <p className="muted">{t('about.translation')}</p>
        </blockquote>
        <p>
          <strong>{t('about.name')}</strong>
        </p>
        <p>{t('about.drawings')}</p>
        <p>{t('about.today')}</p>
        <p>
          <Link to="/wesen" className="link-btn accent">
            {t('gallery.link')} ›
          </Link>
        </p>
      </article>
      <LegalFooter />
    </Page>
  );
}
