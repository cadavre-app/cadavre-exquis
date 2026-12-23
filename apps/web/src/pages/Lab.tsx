/**
 * Creature lab (admin only): sliders for the engine settings with live
 * previews. "Copy values" puts the settings on the clipboard as JSON; they are
 * committed as apps/web/src/components/creature/puppet-config.json.
 */
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Creature } from '../components/creature/Creature';
import { DEFAULT_CONFIG, type PuppetConfig } from '../components/creature/engine';
import type { SkinKind } from '../components/creature/kit';
import { Page, TopBar } from '../components/ui';
import { useMe } from '../lib/hooks';

type Key = keyof PuppetConfig;
type Spec = [Key, number, number, number];

const GROUPS: { id: 'springs' | 'jump' | 'rhythm' | 'eyes' | 'hints'; specs: Spec[] }[] = [
  {
    id: 'springs',
    specs: [
      ['stiffnessMin', 10, 400, 5],
      ['stiffnessMax', 10, 600, 5],
      ['dampingMin', 0.02, 1, 0.01],
      ['dampingMax', 0.02, 1.2, 0.01],
      ['kick', 0, 1500, 10],
      ['tapEnergyMin', 0.1, 1, 0.05],
    ],
  },
  {
    id: 'jump',
    specs: [
      ['jumpChance', 0, 1, 0.05],
      ['gravity', 300, 4000, 50],
      ['jumpMin', 0, 800, 10],
      ['jumpMax', 0, 1200, 10],
      ['bounce', 0, 0.9, 0.05],
      ['growChance', 0, 1, 0.05],
      ['sizeMin', 0.3, 1, 0.05],
      ['sizeMax', 1, 1.6, 0.05],
    ],
  },
  {
    id: 'rhythm',
    specs: [
      ['beatsMax', 1, 6, 1],
      ['beatGapMin', 50, 1500, 10],
      ['beatGapMax', 50, 2000, 10],
    ],
  },
  {
    id: 'eyes',
    specs: [
      ['blinkMin', 500, 8000, 100],
      ['blinkMax', 500, 12000, 100],
      ['lookMin', 100, 3000, 50],
      ['lookMax', 200, 6000, 50],
      ['rollChance', 0, 1, 0.02],
      ['rollDuration', 300, 2500, 50],
    ],
  },
  {
    id: 'hints',
    specs: [
      ['nudgeEvery', 2000, 30000, 500],
      ['nudgeEnergy', 0.05, 1, 0.05],
    ],
  },
];

const PREVIEWS: SkinKind[] = ['leiche', 'spinnenpferd', 'krakeneule', 'flaminggerippe'];

export function LabPage() {
  const { t } = useTranslation();
  const me = useMe();
  const [cfg, setCfg] = useState<PuppetConfig>({ ...DEFAULT_CONFIG });
  const [poke, setPoke] = useState(0);
  const [copied, setCopied] = useState(false);
  const json = useMemo(() => JSON.stringify(cfg, null, 2), [cfg]);

  if (!me.data?.isAdmin) {
    return (
      <Page>
        <TopBar back="/" title={t('lab.title')} />
        <p className="muted">{t('lab.forbidden')}</p>
      </Page>
    );
  }

  return (
    <Page>
      <TopBar back="/wesen" title={t('lab.title')} />
      <p className="muted small">{t('lab.intro')}</p>
      <div className="lab-previews">
        {PREVIEWS.map((k) => (
          <Creature key={k} kind={k} size={100} config={cfg} pokeKey={poke} nudge label={t(`creatures.names.${k}`)} />
        ))}
      </div>
      <div className="btn-row">
        <button className="btn small" onClick={() => setPoke((p) => p + 1)}>
          {t('lab.poke')}
        </button>
        <button className="btn small" onClick={() => setCfg({ ...DEFAULT_CONFIG })}>
          {t('lab.reset')}
        </button>
        <button
          className="btn primary small"
          onClick={() => {
            void navigator.clipboard?.writeText(json + '\n').then(() => {
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            });
          }}
        >
          {copied ? t('lab.copied') : t('lab.copy')}
        </button>
      </div>
      {GROUPS.map((g) => (
        <section key={g.id} className="lab-group">
          <p className="label">{t(`lab.groups.${g.id}`)}</p>
          {g.specs.map(([key, min, max, step]) => (
            <label key={key} className="lab-slider">
              <span>{t(`lab.params.${key}`)}</span>
              <input
                type="range"
                min={min}
                max={max}
                step={step}
                value={cfg[key]}
                onChange={(e) => setCfg((c) => ({ ...c, [key]: Number(e.target.value) }))}
              />
              <output>{cfg[key]}</output>
            </label>
          ))}
        </section>
      ))}
      <pre className="lab-json">{json}</pre>
    </Page>
  );
}
