/** Star-hop "follow the hop": start star(s) ringed, the hop's instructions shown, click the star you land on. */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { angularSeparation } from '@/astro';
import { SkyEmbed } from '@/components/sky-embed';
import { routes } from '@/lib/routes';
import { useSettings } from '@/store/settings';
import type { Highlight, LayerState, SkyController } from '@/types';
import { Button } from '@/ui';
import { liveRng } from './logic/rng';
import { quizLayers } from './logic/sky';
import { hopFrame, hopTolerancePx, judgeHopClick, type ScreenPoint } from './logic/starhop';
import type { HopQ, QuizData } from './logic/types';
import { Feedback, type ViewProps } from './Session';
import { debugOn } from './SkyStage';
import { cssToken } from './useQuizData';

const coarse = () => typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;

/** A tap or click (not a drag) on the sky, in canvas pixels. */
function useSkyClick(stage: HTMLDivElement | null, active: boolean, onClick: (p: { x: number; y: number }) => void) {
  useEffect(() => {
    if (!stage || !active) return;
    let down: { x: number; y: number; t: number; id: number } | null = null;
    const canvas = () => stage.querySelector('canvas');
    const onDown = (e: PointerEvent) => {
      if (e.button !== 0 || (e.target as HTMLElement).closest('.qz-prompt, .qz-actions, button, a, input, select')) return;
      down = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId };
    };
    const onUp = (e: PointerEvent) => {
      const d = down;
      down = null;
      const cv = canvas();
      if (!d || !cv || d.id !== e.pointerId || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 8 || performance.now() - d.t > 700) return;
      const r = cv.getBoundingClientRect();
      onClick({ x: e.clientX - r.left, y: e.clientY - r.top });
    };
    stage.addEventListener('pointerdown', onDown, true);
    window.addEventListener('pointerup', onUp, true);
    return () => {
      stage.removeEventListener('pointerdown', onDown, true);
      window.removeEventListener('pointerup', onUp, true);
    };
  }, [stage, active, onClick]);
}

export function HopStage({ q, data, result, answer, next }: ViewProps<HopQ> & { data: QuizData }) {
  const diff = useSettings((s) => s.difficulty);
  const { catalog, observer } = data;
  const [c, setC] = useState<SkyController | null>(null);
  const [stage, setStage] = useState<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const promptRef = useRef<HTMLDivElement>(null);
  const actionsRef = useRef<HTMLDivElement>(null);
  const [hint,setHint]=useState(-1);
  const [pick, setPick] = useState<{ ref: string | null; ra: number; dec: number } | null>(null);
  const path = useMemo(() => q.path.map((r) => catalog.resolve(r)!).filter(Boolean), [q, catalog]);
  const target = useMemo(() => catalog.resolve(q.target), [q, catalog]);
  const frame = useMemo(() => hopFrame(path), [path]);
  const initial = useRef({ observer, time: data.now, timeRate: 0, layers: quizLayers(diff, { labels: false }), limitingMag: diff.limitingMag, inputMode: 'navigate' as const, showSelection: false, view: { mount: 'equatorial' as const, lon: frame.ra, lat: frame.dec, roll: 0, fov: 60 } });
  const allowed = useMemo(() => (['constellationLines', 'constellationBoundaries'] as (keyof LayerState)[]).filter((k) => (k === 'constellationLines' ? diff.lines : diff.boundaries)), [diff.lines, diff.boundaries]);

  const startHighlights = useCallback((): Highlight[] => q.start.map((ref) => ({ type: 'object', ref, label: catalog.resolve(ref)?.name ?? true })), [q, catalog]);

  // ── scene: the whole hop in view, start ringed and named, everything else unlabelled
  useEffect(() => {
    if (!c) return;
    setPick(null);
    setHint(-1);
    c.setTimeRate(0);
    c.setSelection(null);
    c.setObserver(observer);
    c.setTime(data.now);
    c.setLimitingMag(diff.limitingMag);
    c.setLayers(quizLayers(diff, { labels: false }));
    const roll = diff.randomRotation ? Math.floor(liveRng()() * 360) : 0;
    frameHop(c, roll);
    c.setHighlights(startHighlights());
    c.setInputMode('navigate');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [c, q.key]);

  /**
   * Fit the whole hop into the open sky between the instructions panel and the action bar. Start from an
   * estimate, then (once the projection has updated) measure where the path's stars land on screen and
   * correct zoom and centre a few times. A centre that would sit on a celestial pole turns the chart round.
   */
  const frameHop = useCallback(
    (ctrl: SkyController, roll = ctrl.getView().roll) => {
      const size = ctrl.getSize();
      const stageR = stageRef.current?.getBoundingClientRect();
      const top = stageR && promptRef.current ? promptRef.current.getBoundingClientRect().bottom - stageR.top + 8 : size.height * 0.2;
      const bottom = stageR && actionsRef.current?.firstElementChild ? actionsRef.current.firstElementChild.getBoundingClientRect().top - stageR.top - 8 : size.height * 0.88;
      const band = { w: size.width - 24, h: Math.max(80, bottom - top), cy: (top + bottom) / 2 };
      const r = frame.radius + 2;
      const pxPerDeg = Math.min(band.h / 2 / r, band.w / 2 / r);
      ctrl.setView({ mount: 'equatorial', lon: frame.ra, lat: frame.dec, roll, fov: Math.max(15, Math.min(150, size.height / pxPerDeg)) });
      const step = (left: number) =>
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            const pts = path.map((t) => ctrl.project(t.ra, t.dec));
            if (pts.some((p) => !Number.isFinite(p.x) || !Number.isFinite(p.y))) return;
            const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
            const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
            const v = ctrl.getView();
            const scale = Math.max((x1 - x0 + 40) / band.w, (y1 - y0 + 40) / band.h, 0.4);
            const c = ctrl.unproject(size.width / 2 + ((x0 + x1) / 2 - size.width / 2), size.height / 2 + ((y0 + y1) / 2 - band.cy));
            if (!c) return;
            // a new centre over the pole (right ascension flips) would turn the chart upside down: turn it round instead
            const dra = Math.abs((((c.ra - v.lon) % 360) + 540) % 360 - 180);
            if (Math.abs(c.dec) > 88 || (dra > 90 && Math.abs(c.dec) > 30)) {
              ctrl.setView({ roll: (v.roll + 180) % 360 });
            } else {
              ctrl.setView({ lon: c.ra, lat: c.dec, fov: Math.max(15, Math.min(150, v.fov * scale)) });
            }
            if (left > 1) step(left - 1);
          }),
        );
      step(4);
    },
    [frame, path],
  );

  // Keep the destination in view when a hint wraps or the phone rotates.
  useEffect(() => {
    if (!c || !stage || !promptRef.current) return;
    const resize = new ResizeObserver(() => frameHop(c));
    resize.observe(stage);
    resize.observe(promptRef.current);
    return () => resize.disconnect();
  }, [c, stage, frameHop]);

  // ── the learner's click
  const onClick = useCallback(
    (p: { x: number; y: number }) => {
      if (!c || !target || result) return;
      const tp = c.project(target.ra, target.dec);
      const at = c.unproject(p.x, p.y);
      const cands: ScreenPoint[] = [];
      if (at) {
        for (const s of catalog.stars) {
          if (s.mag > diff.limitingMag) break;
          if (angularSeparation(s, at) > 4) continue;
          const sp = c.project(s.ra, s.dec);
          if (sp.visible) cands.push({ id: `star:${s.id}`, x: sp.x, y: sp.y, ra: s.ra, dec: s.dec });
        }
      }
      const tol = hopTolerancePx(c.getSize().height, c.getView().fov, coarse());
      const r = judgeHopClick(p, { id: target.ref, x: tp.x, y: tp.y, ra: target.ra, dec: target.dec }, cands, tol);
      const pickedName = r.picked ? catalog.resolve(r.picked.id)?.name : null;
      setPick(r.picked ? { ref: r.picked.id, ra: r.picked.ra, dec: r.picked.dec } : at ? { ref: null, ...at } : null);
      answer({ correct: r.correct, assisted:hint>=0, message:!r.correct&&at?Math.round(angularSeparation(at,target))+'° away. Try '+(tp.y<p.y?'higher':'lower')+' and to the '+(tp.x>p.x?'right':'left')+'.':undefined, given: r.correct ? undefined : pickedName ?? 'empty sky' });
    },
    [c, target, result, catalog, diff.limitingMag, answer,hint],
  );
  useSkyClick(stage, !!c && !result, onClick);

  // ── reveal: the hop path, each step's star named, the target ringed (and the learner's miss)
  useEffect(() => {
    if (!c || !result) return;
    const good = cssToken('--good', '#7fd69b');
    const bad = cssToken('--bad', '#ff8f80');
    const hl: Highlight[] = [{ type: 'polyline', points: q.path, color: cssToken('--amber', '#f2b84b') }];
    q.path.forEach((ref, i) => {
      const name = catalog.resolve(ref)?.name ?? '';
      const last = i === q.path.length - 1;
      hl.push({ type: 'object', ref, label: i === 0 ? `Start · ${name}` : last ? name : `${i} · ${name}`, color: last ? good : undefined });
    });
    if (!result.correct && pick) {
      if (pick.ref && pick.ref !== q.target) hl.push({ type: 'object', ref: pick.ref, label: 'Your pick', color: bad });
      else if (!pick.ref) hl.push({ type: 'circle', center: `radec:${pick.ra.toFixed(3)},${pick.dec.toFixed(3)}`, radiusDeg: 0.6, color: bad });
    }
    c.setHighlights(hl);

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [c, result]);

  const onReady = useCallback((ctrl: SkyController) => {
    setC(ctrl);
    if (debugOn()) (window as unknown as { __quizSky?: SkyController }).__quizSky = ctrl;
  }, []);

  return (
    <div ref={(el) => { stageRef.current = el; setStage(el); }} className="qz-stage qz-hop" data-kind="hop">
      <SkyEmbed options={initial.current} onReady={onReady} className="qz-sky" controls="limited" allowedLayers={allowed} />
      <div ref={promptRef} className="qz-prompt panel" data-testid="prompt">
        <p className="qz-prompt-main">{result ? q.title : 'Find '+q.targetName}</p>
        {!result&&hint>=0&&<div className="hop-hint" aria-live="polite">{hint+1}/{q.steps.length} · {q.steps[hint]}</div>}
        {!result && <p className="qz-prompt-sub dim">Start at the rings. Tap the destination.</p>}
        {result && (
          <Feedback result={result}>
            {result.correct ? '' : result.given ? `You picked ${result.given === 'empty sky' ? 'empty sky' : result.given}. ` : ''}
            {result.message} The hop ends at {q.targetName}. {q.explanation} <Link to={routes.starhop(q.hopId)}>Read the hop</Link>
          </Feedback>
        )}
      </div>
      <div ref={actionsRef} className="qz-actions" data-testid="actions">
        <div className="qz-find-bar panel">
          {!result&&<Button size="sm" onClick={()=>setHint((hint+1)%q.steps.length)}>{hint<0?'Hint':'Next hint'}</Button>}
          {!result && (
            <Button size="sm" onClick={() => answer({ correct: false, skipped: true })} data-testid="show-me">
              Show me
            </Button>
          )}
          {next}
        </div>
      </div>
    </div>
  );
}
