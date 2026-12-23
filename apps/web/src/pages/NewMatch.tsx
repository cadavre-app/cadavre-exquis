import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import type { CreateMatchRequest, Rhythm } from '@cadavre/contract';
import { BASE_SET, THEME_PACKS } from '@cadavre/content';
import { ErrorNote, Page, Segmented, TopBar } from '../components/ui';
import { APP_LOCALES, type AppLocale, currentLocale } from '../i18n';
import { api } from '../lib/api';
import { formatDay, formatTime, weekdayName } from '../lib/format';
import { useMe } from '../lib/hooks';

const TIMES = Array.from({ length: 48 }, (_, i) => `${String(Math.floor(i / 2)).padStart(2, '0')}:${i % 2 ? '30' : '00'}`);

function inAWeek(): string {
  const d = new Date(Date.now() + 7 * 86400_000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function NewMatchPage() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const me = useMe();
  const [step, setStep] = useState<1 | 2>(1);
  const [name, setName] = useState('');
  const [nickname, setNickname] = useState(me.data?.displayName ?? '');
  const [rhythm, setRhythm] = useState<Rhythm>('weekly');
  const [weekday, setWeekday] = useState(7);
  const [time, setTime] = useState('19:00');
  const [endDate, setEndDate] = useState(inAWeek());
  const [language, setLanguage] = useState<AppLocale>(currentLocale());
  const [themePack, setThemePack] = useState<string | null>(null);
  const [mode, setMode] = useState<'random' | 'predefined'>('random');
  const [ownLines, setOwnLines] = useState('');
  const timeZone = useMemo(() => Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Berlin', []);

  const preview = useQuery({
    queryKey: ['schedule-preview', rhythm, weekday, time, endDate, timeZone],
    queryFn: () => {
      const q = new URLSearchParams({ rhythm, time, timeZone });
      if (rhythm === 'weekly') q.set('weekday', String(weekday));
      else if (rhythm === 'once') q.set('endDate', endDate);
      return api.get<{ revealAt: string }>(`/api/schedule-preview?${q}`);
    },
    retry: false,
  });

  const create = useMutation({
    mutationFn: () => {
      const body: CreateMatchRequest = {
        name: name.trim(),
        nickname: nickname.trim(),
        language,
        rhythm,
        time,
        timeZone,
        themePack,
        inspirationMode: mode,
        ...(rhythm === 'weekly' ? { weekday } : rhythm === 'once' ? { endDate } : {}),
        ...(mode === 'predefined'
          ? { inspirations: ownLines.split('\n').map((l) => l.trim()).filter(Boolean) }
          : {}),
      };
      return api.post<{ matchId: string }>('/api/matches', body);
    },
    onSuccess: (res) => {
      // The start page lists my matches; make sure it shows the new one.
      void qc.invalidateQueries({ queryKey: ['matches'] });
      navigate(`/m/${res.matchId}/invite?created=1`, { replace: true });
    },
  });

  const pack = THEME_PACKS.find((p) => p.id === themePack);
  const example = (pack ?? BASE_SET).inspirations[0]!.text[language];
  const step1Valid = name.trim() && nickname.trim() && (rhythm === 'weekly' || endDate) && !preview.error;
  const step2Valid = mode === 'random' || ownLines.trim().length > 0;

  return (
    <Page>
      <TopBar
        title={t('newMatch.title')}
        back={step === 1 ? '/' : true}
        aside={t('newMatch.step', { n: step })}
      />
      {step === 1 ? (
        <>
          <div className="field">
            <label className="label" htmlFor="name">
              {t('newMatch.name')}
            </label>
            <input
              id="name"
              className="input"
              value={name}
              maxLength={80}
              placeholder={t('newMatch.namePlaceholder')}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div className="field">
            <label className="label" htmlFor="nick">
              {t('newMatch.nickname')}
            </label>
            <input id="nick" className="input" value={nickname} maxLength={40} onChange={(e) => setNickname(e.target.value)} />
          </div>
          <div className="field">
            <span className="label">{t('newMatch.when')}</span>
            <Segmented
              value={rhythm}
              onChange={setRhythm}
              options={[
                { value: 'weekly', label: t('newMatch.weekly') },
                { value: 'daily', label: t('newMatch.daily') },
                { value: 'once', label: t('newMatch.once') },
              ]}
            />
            <div className="two-cols">
              {rhythm === 'weekly' ? (
                <label className="field">
                  <span className="muted small">{t('newMatch.day')}</span>
                  <select className="select" value={weekday} onChange={(e) => setWeekday(Number(e.target.value))}>
                    {[1, 2, 3, 4, 5, 6, 7].map((d) => (
                      <option key={d} value={d}>
                        {weekdayName(d)}
                      </option>
                    ))}
                  </select>
                </label>
              ) : rhythm === 'once' ? (
                <label className="field">
                  <span className="muted small">{t('newMatch.date')}</span>
                  <input className="input" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
                </label>
              ) : null}
              <label className="field">
                <span className="muted small">{t('newMatch.time')}</span>
                <select className="select" value={time} onChange={(e) => setTime(e.target.value)}>
                  {TIMES.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
            </div>
            <p className="muted">
              {rhythm === 'weekly'
                ? t('newMatch.weeklyHint', { day: weekdayName(weekday), time })
                : rhythm === 'daily'
                  ? t('newMatch.dailyHint', { time })
                  : t('newMatch.onceHint', { date: endDate ? formatDay(`${endDate}T12:00:00`) : '…', time })}
            </p>
            {preview.data && (
              <p className="small">
                {t('newMatch.firstReveal', {
                  date: `${formatDay(preview.data.revealAt)}, ${formatTime(preview.data.revealAt)}`,
                })}
              </p>
            )}
            <ErrorNote error={preview.error} />
          </div>
          <div className="bottom">
            <button className="btn primary" disabled={!step1Valid} onClick={() => setStep(2)}>
              {t('newMatch.next')}
            </button>
          </div>
        </>
      ) : (
        <>
          <div className="field">
            <span className="label">{t('newMatch.language')}</span>
            <Segmented
              value={language}
              onChange={setLanguage}
              options={APP_LOCALES.map((l) => ({ value: l.id, label: l.name }))}
            />
            <p className="muted small">{t('newMatch.languageHint')}</p>
          </div>
          <div className="field">
            <span className="label">
              {t('newMatch.theme')} <span className="muted" style={{ fontWeight: 400 }}>{t('newMatch.optional')}</span>
            </span>
            <div className="chips">
              <button type="button" className={`chip ${themePack === null ? 'on' : ''}`} onClick={() => setThemePack(null)}>
                {t('newMatch.none')}
              </button>
              {THEME_PACKS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className={`chip ${themePack === p.id ? 'on' : ''}`}
                  onClick={() => setThemePack(p.id)}
                >
                  {p.name[currentLocale()]}
                </button>
              ))}
            </div>
          </div>
          <div className="field">
            <span className="label">{t('newMatch.inspirations')}</span>
            <Segmented
              value={mode}
              onChange={setMode}
              options={[
                { value: 'random', label: t('newMatch.random') },
                { value: 'predefined', label: t('newMatch.predefined') },
              ]}
            />
            {mode === 'random' ? (
              <div className="card">
                <p className="muted">
                  {pack ? t('newMatch.randomHint', { pack: pack.name[currentLocale()] }) : t('newMatch.randomHintBase')}
                </p>
                <p className="quote" style={{ fontSize: 19 }}>
                  {example}
                </p>
              </div>
            ) : (
              <>
                <textarea
                  className="textarea"
                  value={ownLines}
                  placeholder={t('newMatch.predefinedPlaceholder')}
                  onChange={(e) => setOwnLines(e.target.value)}
                />
                <p className="muted small">{t('newMatch.predefinedHint')}</p>
              </>
            )}
          </div>
          <ErrorNote error={create.error} />
          <div className="bottom">
            <button className="btn primary" disabled={!step2Valid || create.isPending} onClick={() => create.mutate()}>
              {t('newMatch.create')}
            </button>
          </div>
        </>
      )}
    </Page>
  );
}
