import { Link } from 'react-router-dom';
import type { Catalog } from '@/data/catalog';
import type { Observer } from '@/types';
import { routes } from '@/lib/routes';
import { formatTime } from '@/lib/time';
import { getBody, angularSeparation } from '@/astro';
import { position } from './plan';

/** Text-only route when neither WebGL nor a software canvas initializes. */
export function MapAlternative({
  catalog,
  refId,
  observer,
  time,
}: {
  catalog: Catalog | null;
  refId: string | null;
  observer: Observer;
  time: Date;
}) {
  const t = refId ? catalog?.resolve(refId, { date: time, observer }) : null;
  if (!catalog || !t) return <Link to={routes.tonight()}>Browse tonight’s objects</Link>;
  const p = position(t, time, observer);
  const daylight = getBody('Sun', time, observer).alt > -6 && !t.body;
  const near = catalog.stars
    .filter((s) => s.name && s.id !== t.star?.id && s.mag < 3.5)
    .map((s) => ({ s, d: angularSeparation(t, s) }))
    .sort((a, b) => a.d - b.d)
    .slice(0, 3);
  return (
    <>
      <Link to={routes.object(t.ref)}>{t.name}</Link>
      <div>
        {observer.name} · {formatTime(time, observer.tz)} ·{' '}
        {p.alt < 0 ? 'Below horizon' : p.dir + ' · ' + Math.round(p.alt) + '° up'}
      </div>
      {daylight && <span>Daylight · stars hidden</span>}
      <Link to={routes.tonight()}>Visible tonight</Link>
      <details>
        <summary>Nearby on the chart</summary>
        {near.map(({ s, d }) => (
          <p key={s.id}>
            <Link to={routes.object('star:' + s.id)}>
              {s.name} · {Math.round(d)}° away
            </Link>
          </p>
        ))}
      </details>
    </>
  );
}
