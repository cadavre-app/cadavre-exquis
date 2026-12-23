import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { type EnableResult, disablePush, enablePush, isIos, isStandalone, pushSupported, refreshPushState } from '../lib/push';

/** Push permission and iPhone hint (B2, settings). */
export function PushSetup({ showWhy = true }: { showWhy?: boolean }) {
  const { t } = useTranslation();
  const [state, setState] = useState<'unknown' | 'on' | 'off'>('unknown');
  const [result, setResult] = useState<EnableResult | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void refreshPushState().then((on) => setState(on ? 'on' : 'off'));
  }, []);

  const iosHint = isIos() && !isStandalone();
  const supported = pushSupported();

  return (
    <div className="field">
      {state === 'on' ? (
        <>
          <div className="notice ok">{t('push.enabled')}</div>
          <button
            className="link-btn"
            style={{ alignSelf: 'flex-start' }}
            onClick={async () => {
              await disablePush();
              setState('off');
            }}
          >
            {t('push.disable')}
          </button>
        </>
      ) : supported && !iosHint ? (
        <>
          <button
            type="button"
            className="btn"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              const r = await enablePush();
              setResult(r);
              setState(r === 'enabled' ? 'on' : 'off');
              setBusy(false);
            }}
          >
            {t('push.enable')}
          </button>
          {result && result !== 'enabled' && <div className="notice">{t(`push.${result}`)}</div>}
          {showWhy && <p className="muted small">{t('push.why')}</p>}
        </>
      ) : null}
      {iosHint && (
        <div className="card soft">
          <h3>{t('push.iphoneTitle')}</h3>
          <p>{t('push.iphoneText')}</p>
        </div>
      )}
      {!supported && !iosHint && <p className="muted small">{t('push.unsupported')}</p>}
    </div>
  );
}
