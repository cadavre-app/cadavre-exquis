import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { de } from './de';
import { en } from './en';
import { fr } from './fr';

export type AppLocale = 'de' | 'en' | 'fr';
export const APP_LOCALES: { id: AppLocale; name: string }[] = [
  { id: 'de', name: 'Deutsch' },
  { id: 'en', name: 'English' },
  { id: 'fr', name: 'Français' },
];
const STORAGE_KEY = 'ce:locale';

function detect(): AppLocale {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved === 'de' || saved === 'en' || saved === 'fr') return saved;
  const nav = (navigator.languages?.[0] ?? navigator.language ?? 'de').toLowerCase();
  if (nav.startsWith('de')) return 'de';
  if (nav.startsWith('fr')) return 'fr';
  return 'en';
}

void i18n.use(initReactI18next).init({
  resources: { de: { translation: de }, en: { translation: en }, fr: { translation: fr } },
  lng: detect(),
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
  returnObjects: true,
});

document.documentElement.lang = i18n.language;

export function setLocale(locale: AppLocale): void {
  localStorage.setItem(STORAGE_KEY, locale);
  void i18n.changeLanguage(locale);
  document.documentElement.lang = locale;
}

export function currentLocale(): AppLocale {
  const l = i18n.language;
  return l === 'de' || l === 'fr' ? l : 'en';
}

export default i18n;
