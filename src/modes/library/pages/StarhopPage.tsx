import { rememberStep } from '@/observing/notebook';
import { useSearchParams } from 'react-router-dom';
import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { angularSeparation, meanDirection } from '@/astro';
import { asterismById } from '@/content';
import { handSpan } from '@/lib/format';
import { routes } from '@/lib/routes';
import { MONTH_NAMES } from '@/lib/time';
import { Chip, Loading, RichText } from '@/ui';
import type { Highlight, SkyController } from '@/types';
import { Empty, LocationLine, Page, Section } from '@/modes/learn/components/common';
import { showInSky, useLearnEnv } from '@/modes/learn/hooks';
import { CHART_LAYERS, pickEvening } from '@/modes/learn/logic/place';
import { makeScene } from '@/modes/learn/logic/scene';
import { LibSky } from '../components/LibSky';
import { plain, refHref, shortMonths } from '../components/common';
import { hopMonths, hopSuitsHemisphere, stepSpan } from '../logic/rows';
import { getStarhop } from '../logic/starhopData';
import { HEMI_LABEL, METHOD_LABEL } from './StarhopsList';

const AMBER = '#f0b45c';
const DIM = 'rgba(156, 192, 255, 0.45)';
const VEGA = '#9cc0ff';

export default function StarhopPage() {
  const { id = '' } = useParams();
  const hop = getStarhop(id);
  const [params] = useSearchParams();
  const moment = Date.parse(params.get('t') ?? '');
  const first = Number(params.get('step') ?? 0);
  const start = Number.isInteger(first) && first >= 0 && first < (hop?.steps.length ?? 0) ? first : 0;
  const env = useLearnEnv();
  const [ctl, setCtl] = useState<SkyController | null>(null);
  const [index, setStep] = useState<number | null>(start);
  const step = index != null && index >= (hop?.steps.length ?? 0) ? start : index;
  const [note, setNote] = useState<string | null>(null);
  useEffect(() => {
    setStep(start);
    setNote(null);
  }, [id, start]);
  useEffect(() => {
    if (hop && step != null) rememberStep(id, step);
  }, [id, step, hop]);

  /** Path positions and canonical refs, the evening to show, and the base highlights. */
  const plan = useMemo(() => {
    if (!hop || !env) return null;
    const pts = hop.path.map((r) => env.catalog.resolve(r)).filter((t): t is NonNullable<typeof t> => !!t);
    if (pts.length < 2) return null;
    const canon = pts.map((t) => t.ref);
    const center = meanDirection(pts);
    const radius = Math.max(...pts.map((p) => angularSeparation(center, p)));
    const fov = Math.min(140, Math.max(30, radius * 2.5 + 14));
    const months = hopSuitsHemisphere(hop, env.observer.lat) ? hopMonths(hop, env.observer.lat) : [];
    const when = Number.isFinite(moment)
      ? { time: new Date(moment), from: 'tonight' as const }
      : pickEvening(pts, env.observer, env.now, months, 12);
    const chart = when.from === null;
    return { pts, canon, center, fov, when, chart };
  }, [hop, env, moment]);

  const highlights = useMemo<Highlight[]>(() => {
    if (!hop || !plan) return [];
    const span =
      step != null
        ? stepSpan(hop.steps[step], step, hop.steps.length, plan.canon, (r) => env?.catalog.resolve(r)?.ref ?? null)
        : null;
    const hl: Highlight[] = [];
    for (const r of [hop.from, hop.to]) {
      const a = r.startsWith('asterism:') ? asterismById.get(r.slice(9)) : null;
      if (a)
        a.lines.forEach((points, i) =>
          hl.push({
            type: 'polyline',
            points,
            closed: a.closed && a.lines.length === 1,
            label: i === 0 ? a.name : undefined,
            color: VEGA,
          }),
        );
      else hl.push({ type: 'object', ref: r, label: false, color: r === hop.to ? AMBER : VEGA });
    }
    hl.push({ type: 'polyline', points: hop.path, color: span ? DIM : AMBER });
    for (let i = 0; i < hop.path.length - 1; i++) {
      const on = !span || (i >= span[0] && i < span[1]);
      if (span && !on) continue;
      const sep = angularSeparation(plan.pts[i], plan.pts[i + 1]);
      hl.push({ type: 'angle', from: hop.path[i], to: hop.path[i + 1], label: `${Math.round(sep)}°`, color: AMBER });
    }
    return hl;
  }, [hop, plan, step, env]);

  const scene = useMemo(() => {
    if (!hop || !plan || !env) return null;
    return makeScene(
      {
        time: plan.when.time,
        target: `radec:${plan.center.ra},${plan.center.dec}`,
        fov: plan.fov,
        mount: plan.chart ? 'equatorial' : 'altaz',
        layers: plan.chart ? { ...CHART_LAYERS, constellationNames: false } : { constellationNames: false },
        highlights: [],
      },
      env,
    );
  }, [hop, plan, env]);

  // highlights and the focused leg
  useEffect(() => {
    if (!ctl || !hop || !plan) return;
    ctl.setHighlights(highlights);
    if (step == null) {
      void ctl.flyTo(`radec:${plan.center.ra},${plan.center.dec}`, { fov: plan.fov });
      return;
    }
    const [a, b] = stepSpan(
      hop.steps[step],
      step,
      hop.steps.length,
      plan.canon,
      (r) => env?.catalog.resolve(r)?.ref ?? null,
    );
    const seg = plan.pts.slice(a, b + 1);
    const mid = meanDirection(seg);
    const r = Math.max(...seg.map((p) => angularSeparation(mid, p)));
    void ctl.flyTo(`radec:${mid.ra},${mid.dec}`, { fov: Math.min(plan.fov, Math.max(20, r * 2.6 + 10)) });
  }, [ctl, highlights, step, hop, plan, env, scene]);

  if (!hop)
    return (
      <Page>
        <Empty>There is no star-hop called “{id}”.</Empty>
        <Link to={routes.starhops()}>All star-hops</Link>
      </Page>
    );
  if (!env || !plan || !scene) return <Loading />;
  const onTarget = (ref: string) => setNote(showInSky(ctl, env.catalog, ref));
  const name = (ref: string) => env.catalog.resolve(ref)?.name ?? ref;
  const months = hopSuitsHemisphere(hop, env.observer.lat) ? hopMonths(hop, env.observer.lat) : [];
  const whenText = plan.chart
    ? `This hop never sits well above your horizon in the evening, so it is shown as a star chart.`
    : Number.isFinite(moment)
      ? 'Preview at the selected time.'
      : plan.when.from === 'tonight'
        ? 'Shown as it is tonight at 9 pm.'
        : `Not well placed tonight, so this is a mid-${MONTH_NAMES[(plan.when.from as number) - 1]} evening at 9 pm.`;
  const nexts = hop.next.map((n) => getStarhop(n)).filter((n): n is NonNullable<typeof n> => !!n);

  return (
    <Page wide>
      <section className="hop-guide">
        <div className="hop-head">
          <Link to={routes.starhops()}>← Star-hops</Link>
          <h1>{hop.name}</h1>
        </div>
        <div className="hop-pair">
          <LibSky
            scene={scene}
            onController={setCtl}
            note={note}
            openTarget={hop.to}
            label={hop.name + ' drawn on the sky'}
          />
          <div className="hop-current">
            <div className="field-row">
              <span className="eyebrow">
                {step == null ? 'WHOLE ROUTE' : 'STEP ' + (step + 1) + ' OF ' + hop.steps.length}
              </span>
              <button className="btn btn--quiet" onClick={() => setStep(step === null ? 0 : null)}>
                {step === null ? 'Start over' : 'Whole route'}
              </button>
            </div>
            <div className="hop-bars">
              {hop.steps.map((_, i) => (
                <span key={i} className={i <= (step ?? hop.steps.length) ? 'lit' : ''} />
              ))}
            </div>
            <div className="hop-copy" aria-live="polite" key={step}>
              <RichText text={step === null ? hop.summary : hop.steps[step]} onTarget={onTarget} />
            </div>
            <div className="field-row">
              <button
                className="btn"
                disabled={step === 0}
                onClick={() => setStep(step === null ? 0 : Math.max(0, step - 1))}
              >
                Back
              </button>
              {step !== null && step < hop.steps.length - 1 ? (
                <button className="btn btn--primary" onClick={() => setStep(step + 1)}>
                  Next step →
                </button>
              ) : (
                <Link
                  className="btn btn--primary"
                  state={{
                    returnPath:
                      routes.starhop(hop.id) +
                      '?step=' +
                      (step ?? 0) +
                      (Number.isFinite(moment) ? '&t=' + encodeURIComponent(new Date(moment).toISOString()) : ''),
                    time: params.get('t'),
                  }}
                  to={routes.quiz('starhop', { hop: hop.id })}
                >
                  Try without labels
                </Link>
              )}
              {step !== null && step < hop.steps.length - 1 && (
                <Link
                  className="hop-skip"
                  state={{
                    returnPath:
                      routes.starhop(hop.id) +
                      '?step=' +
                      (step ?? 0) +
                      (Number.isFinite(moment) ? '&t=' + encodeURIComponent(new Date(moment).toISOString()) : ''),
                    time: params.get('t'),
                  }}
                  to={routes.quiz('starhop', { hop: hop.id })}
                >
                  Practice
                </Link>
              )}
            </div>
            <p className="dim">
              {whenText} <LocationLine />
            </p>
          </div>
        </div>
      </section>
      <div className="hop-more">
        <div className="ln-chips">
          <Chip>{METHOD_LABEL[hop.method]}</Chip>
          <Chip>{Math.round(hop.distanceDeg)}°</Chip>
          <Chip>{HEMI_LABEL[hop.hemisphere]}</Chip>
          <Chip>
            {months.length ? 'Best ' + shortMonths(months) + ' evenings' : 'Not practical from your hemisphere'}
          </Chip>
        </div>
        <details>
          <summary>All instructions</summary>
          {hop.steps.map((s, k) => (
            <button
              className="instruction"
              key={k}
              onClick={() => {
                setStep(k);
                document.querySelector('.hop-guide')?.scrollIntoView({ block: 'start' });
              }}
            >
              {k + 1}. {plain(s)}
            </button>
          ))}
        </details>
        <Section title="Start and finish">
          <p>
            From <Link to={refHref(hop.from)}>{name(hop.from)}</Link> to{' '}
            <Link to={refHref(hop.to)}>{name(hop.to)}</Link>: {handSpan(hop.distanceDeg)} in all.
          </p>
          <div className="ln-chips">
            {hop.constellations.map((c) => (
              <Link key={c} to={routes.constellation(c)} className="chip">
                {env.catalog.conById.get(c)?.name ?? c}
              </Link>
            ))}
          </div>
        </Section>
        {nexts.length > 0 && (
          <Section title="Keep going">
            <ul className="lb-linklist">
              {nexts.map((n) => (
                <li key={n.id}>
                  <Link to={routes.starhop(n.id)}>{n.name}</Link> <span className="dim">· {n.summary}</span>
                </li>
              ))}
            </ul>
          </Section>
        )}
        <p className="lb-back">
          <Link to={routes.starhops()}>All star-hops</Link>
        </p>
      </div>
    </Page>
  );
}
