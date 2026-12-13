import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { getBody, yearEvents } from '@/astro';
import { showers } from '@/content';
import { routes } from '@/lib/routes';
import { formatTime, zonedParts, zonedToUtc } from '@/lib/time';
import { Offline } from './Offline';
import type { LearnEnv } from '@/modes/learn/hooks';
import type { NightWindow, SkyEvent } from '@/types';
import { recommendations, type Gear } from './plan';
import { Journal, Save, EventSave } from './notebook';

export function Planner({ date, night, env }: { date: Date; night: NightWindow; env: LearnEnv }) {
  const [gear, setGear] = useState<Gear>('Naked eye');
  const [minutes, duration] = useState(10);
  const [slot, choose] = useState('auto');
  const [event, highlight] = useState<SkyEvent>();
  const { observer: obs, catalog, now, bortle } = env,
    tz = obs.tz;
  const p = zonedParts(date, tz);
  const start = useMemo(() => {
    if (slot !== 'auto') {
      const hour = Number(slot);
      return zonedToUtc(p.year, p.month, p.day + (hour < 12 ? 1 : 0), hour, 0, tz);
    }
    const dusk = night.nauticalDusk ?? night.civilDusk ?? zonedToUtc(p.year, p.month, p.day, 20, 0, tz);
    const instant = new Date(Math.ceil(Math.max(+dusk, +now) / 300000) * 300000);
    return +instant - +date < 18 * 3600000 && getBody('Sun', instant, obs).alt <= -6 ? instant : dusk;
  }, [slot, date, night, now, tz, obs]);
  const picks = useMemo(
    () => recommendations(catalog, obs, start, gear, bortle, minutes),
    [catalog, obs, start, gear, bortle, minutes],
  );
  useEffect(() => {
    highlight(undefined);
    const timer = setTimeout(() => {
      const es = yearEvents(date, obs, showers, 1);
      highlight(
        es.find((e) => e.visibleHere && +e.date >= +date && +e.date - +date < 86400000 && e.kind !== 'solar-eclipse'),
      );
    }, 250);
    return () => clearTimeout(timer);
  }, [date, obs]);
  return (
    <>
      <section className="planner" aria-label="Observing plan">
        <div className="plan-top">
          <div>
            <div className="eyebrow">OBSERVING PLAN</div>
            <h2>
              {formatTime(start, tz)} – {formatTime(new Date(+start + minutes * 60000), tz)}
            </h2>
          </div>
          <div className="field-row">
            <select
              className="select"
              aria-label="Equipment"
              value={gear}
              onChange={(e) => setGear(e.target.value as Gear)}
            >
              {['Naked eye', 'Binoculars', 'Telescope'].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
            <select className="select" aria-label="Start time" value={slot} onChange={(e) => choose(e.target.value)}>
              <option value="auto">Auto</option>
              {[18, 19, 20, 21, 22, 23, 0, 1, 2, 3, 4, 5].map((h) => (
                <option value={h} key={h}>
                  {h % 12 || 12} {h >= 12 ? 'PM' : 'AM'}
                </option>
              ))}
            </select>
            <select
              className="select"
              aria-label="Duration"
              value={minutes}
              onChange={(e) => duration(+e.target.value)}
            >
              {[10, 30, 60].map((n) => (
                <option value={n} key={n}>
                  {n} min
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="plan-grid" aria-live="polite">
          {picks.map((x, i) => (
            <article key={x.ref} className="plan-pick">
              <div className="plan-line">
                <strong>{x.name}</strong>
                <span>{x.need}</span>
              </div>
              <p>
                Face {x.dir} · {Math.round(x.alt)}° up
              </p>
              <div className="dim">{x.reason}</div>
              <div className="field-row">
                <Link className={'btn ' + (!i ? 'btn--primary' : '')} to={routes.sky(x.ref, start)}>
                  {i ? 'Show in sky' : 'Start observing'}
                </Link>
                <Save entry={{ ref: x.ref, name: x.name, at: +start, minutes, tz, outcome: 'Saved' }} />
              </div>
            </article>
          ))}
        </div>
        {!picks.length && <p>There’s no suitable dark window at that time. Try a different hour or date.</p>}
        <p className="plan-note">
          Based on Bortle {bortle} and a clear horizon. Weather and buildings can change what you see.
        </p>
      </section>
      <Journal />
      <Offline />
      {event && (
        <details className="local-event">
          <summary>
            {event.title} · {formatTime(event.date, tz)} event time
          </summary>
          <p>{event.detail}</p>
          <EventSave event={event} tz={tz} /> <Link to={routes.events()}>All events</Link>
        </details>
      )}
      <h2 className="all-night">Full night guide</h2>
    </>
  );
}
