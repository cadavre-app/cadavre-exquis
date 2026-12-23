import { useTranslation } from 'react-i18next';
import type { NotifyPrefs } from '@cadavre/contract';

const KEYS: (keyof NotifyPrefs)[] = ['newRound', 'storiesWaiting', 'reveal'];

export function PrefsForm({ value, onChange }: { value: NotifyPrefs; onChange: (v: NotifyPrefs) => void }) {
  const { t } = useTranslation();
  return (
    <div className="field" style={{ gap: 14 }}>
      {KEYS.map((k) => (
        <label key={k} className="check">
          <input type="checkbox" checked={value[k]} onChange={(e) => onChange({ ...value, [k]: e.target.checked })} />
          <span>{t(`prefs.${k}`)}</span>
        </label>
      ))}
    </div>
  );
}
