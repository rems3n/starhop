import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { getBody } from '@/astro';
import { useSettings } from '@/store/settings';
import { BORTLE, type ResolvedTarget } from '@/types';
import type { Catalog } from '@/data/catalog';
import { routes } from '@/lib/routes';
import { formatTime } from '@/lib/time';
import { equipment, position, routesTo, usableHop } from './plan';
import { ImageGallery } from '@/components/object/ImageGallery';
import { RecordView } from './notebook';

type Props = {
  target: ResolvedTarget;
  catalog: Catalog;
  date: Date;
  atlas: boolean;
  field: boolean;
  toggle: () => void;
  locate: () => void;
};
export function Target({ target: t, catalog, date, atlas, field, toggle, locate }: Props) {
  const { observer: obs, bortle, locationChosen } = useSettings();
  const images = catalog.imagesFor(t.ref);
  const [hint, setHint] = useState(false);
  const { dir, alt, mag } = position(t, date, obs);
  const limit = BORTLE[bortle - 1].limitingMag;
  const sun = t.body === 'Sun';
  const day = !atlas && !sun && t.body !== 'Moon' && getBody('Sun', date, obs).alt > -6;
  const choices = useMemo(() => routesTo(catalog, t.ref), [catalog, t.ref]);
  const hop = !atlas && !day && usableHop(catalog, t.ref, date, obs, limit);
  const guide = hop || choices[0];
  const showAlt = alt >= 0 && !atlas && !day && !sun;
  const what = t.constellation || t.kind === 'asterism' ? 'Pattern' : equipment(t, mag, limit);
  const practiceLink = guide
    ? routes.starhop(guide.id) + (hop ? '?t=' + encodeURIComponent(date.toISOString()) : '')
    : null;
  return (
    <div className="target">
      <div className="target-title">
        <h2>{t.name}</h2>
        <span>{t.name === 'Polaris' ? 'North Star' : what}</span>
      </div>
      <p className="bearing">
        {atlas
          ? 'Atlas · no local horizon'
          : sun
            ? 'Sun · never look directly at it'
            : day
              ? 'Daylight · stars hidden'
              : alt < 0
                ? 'Below the horizon'
                : `Face ${dir} · ${Math.round(alt)}° up`}
        {showAlt && t.name === 'Polaris' ? ' · ' + what : ''}
      </p>
      {!locationChosen && (
        <button className="example-site" onClick={locate}>
          Example · {obs.name} · Change
        </button>
      )}
      {atlas || day || alt < 0 ? (
        <Link className="btn btn--primary" to={routes.tonight()}>
          Find a visible target
        </Link>
      ) : (
        !sun && (
          <div className="field-row">
            {guide && practiceLink && (
              <Link to={practiceLink} className={'btn ' + (!field ? 'btn--primary' : '')}>
                {!hop
                  ? 'Learn on chart'
                  : t.name === 'Polaris'
                    ? 'Via ' + (guide.id === 'pointers-to-polaris' ? 'Big Dipper' : 'Great Square')
                    : 'Guided hop'}
              </Link>
            )}
            <button className={'btn ' + (!guide ? 'btn--primary' : '')} onClick={toggle}>
              {field ? 'Exit field' : 'Field mode'}
            </button>
          </div>
        )
      )}
      {showAlt && (
        <div className="target-extra">
          <p>
            {alt > 75
              ? 'Almost overhead'
              : alt >= 35 && alt <= 55
                ? 'About halfway from the horizon to overhead'
                : `About ${Math.round(alt / 10)} fists above a clear horizon`}{' '}
            · {formatTime(date, obs.tz)}
          </p>
          <p className="record-label">Log an observation made now</p>
          <RecordView target={t.ref} name={t.name} tz={obs.tz} />
          <button className="sky-link" aria-expanded={hint} onClick={() => setHint(!hint)}>
            {hint ? 'Hide hint' : 'Need a hint?'}
          </button>
          {hint && (
            <p className="hint-copy">
              {guide?.id === 'great-square-to-polaris'
                ? 'Extend the line from Algenib through Alpheratz and Caph toward the pole. Open the guide for the full route.'
                : t.name === 'Polaris'
                  ? 'Follow the line from Merak through Dubhe about five times their separation.'
                  : 'Hold your fist at arm’s length. Each fist is about 10°. Start at the horizon and count upward.'}
            </p>
          )}
        </div>
      )}
      {!!images.length && (
        <section className="target-extra target-pictures" aria-label="Pictures">
          <ImageGallery images={images} compact />
          {images.some(img => img.file.startsWith('roman/')) && (
            <Link className="sky-link" to={routes.roman()}>All Roman first images</Link>
          )}
        </section>
      )}
      {showAlt && choices.some(h => h !== guide) && (
        <div className="target-extra">
          {choices
            .filter((h) => h !== guide)
            .map((h) => (
              <Link className="alt-guide" key={h.id} to={routes.starhop(h.id)}>
                Alternative · {h.name}
              </Link>
            ))}
        </div>
      )}
    </div>
  );
}
