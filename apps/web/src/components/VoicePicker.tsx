/** Choice of the read-aloud voice for the current language, stored on this device only. */
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getVoicePref, setVoicePref, speakSample, speechSupported, voicesFor } from '../lib/speech';

export function VoicePicker() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>(() => voicesFor(lang));
  const [pref, setPref] = useState<string | null>(() => getVoicePref(lang));

  useEffect(() => {
    if (!speechSupported()) return;
    // Some browsers load their voices late.
    const load = () => setVoices(voicesFor(lang));
    load();
    setPref(getVoicePref(lang));
    window.speechSynthesis.addEventListener('voiceschanged', load);
    return () => window.speechSynthesis.removeEventListener('voiceschanged', load);
  }, [lang]);

  if (!speechSupported() || voices.length === 0) return null;
  const current = voices.some((v) => v.voiceURI === pref) ? pref : '';

  return (
    <div className="field">
      <label className="label" htmlFor="voice">
        {t('settings.voice')}
      </label>
      <div className="voice-row">
        <select
          id="voice"
          className="input"
          value={current ?? ''}
          onChange={(e) => {
            const uri = e.target.value || null;
            setVoicePref(lang, uri);
            setPref(uri);
            speakSample(t('settings.voiceSample'), lang);
          }}
        >
          <option value="">{t('settings.voiceAuto', { name: voices[0].name })}</option>
          {voices.map((v) => (
            <option key={v.voiceURI} value={v.voiceURI}>
              {v.name}
            </option>
          ))}
        </select>
        <button className="btn small" type="button" onClick={() => speakSample(t('settings.voiceSample'), lang)}>
          {t('settings.voiceTry')}
        </button>
      </div>
      <p className="muted small">{t('settings.voiceHint')}</p>
    </div>
  );
}
