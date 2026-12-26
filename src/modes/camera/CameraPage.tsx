import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { horVecToAltAz, norm360, RAD } from '@/astro/frames';
import { loadCatalog, type Catalog } from '@/data/catalog';
import { compass, formatDistanceLy } from '@/lib/format';
import { routes } from '@/lib/routes';
import { LocationDialog } from '@/modes/explore/LocationDialog';
import { useSettings } from '@/store/settings';
import { correct, focal, lens, level } from './geometry';
import { draw, pick, type Field } from './draw';
import { skyAt, type Mark, type Track } from './sky';
import { useCamera } from './useCamera';
import './camera.css';

type Panel = 'align' | 'find' | 'layers' | null;
const defaults = { yaw: 0, pitch: 0, fov: 68 };
const clamp = (val: number, min: number, max: number) => Math.max(min, Math.min(max, val));

function bearing(m: Mark) {
  const { az, alt } = horVecToAltAz(m.v);
  return compass(az) + ' · ' + Math.round(alt) + '° up';
}
function about(m: Mark, cat: Catalog) {
  const t = cat.resolve(m.ref)!;
  if (t.constellation) return t.constellation.english;
  if (t.star) {
    const con = cat.conById.get(t.star.con);
    return [con?.name, t.star.distLy ? formatDistanceLy(t.star.distLy) : t.star.desig].filter(Boolean).join(' · ');
  }
  if (t.dso) return t.dso.type.replaceAll('-', ' ');
  return m.name === 'Moon' ? 'Earth’s moon' : 'Planet';
}
const details = (m: Mark) => (m.kind === 'constellation' ? routes.constellation(m.ref.slice(4)) : routes.object(m.ref));

export default function CameraPage() {
  const [cat, setCat] = useState<Catalog>();
  const [error, setError] = useState(false);
  useEffect(() => {
    let live = true;
    loadCatalog().then(
      (c) => {
        if (live) setCat(c);
      },
      () => {
        if (live) setError(true);
      },
    );
    return () => {
      live = false;
    };
  }, []);
  if (!cat)
    return (
      <main className="cam-loading" role="status">
        {error ? (
          <>
            Sky data unavailable.{' '}
            <button className="btn" onClick={() => location.reload()}>
              Retry
            </button>
          </>
        ) : (
          'Loading the sky…'
        )}{' '}
        <Link to={routes.sky()}>Sky map</Link>
      </main>
    );
  return <View cat={cat} />;
}

function View({ cat }: { cat: Catalog }) {
  const { observer, setObserver, redMode, setRedMode } = useSettings();
  const [locationOpen, setLocationOpen] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const sky = useMemo(() => skyAt(cat, observer, now), [cat, observer, now]);
  const { mode, tracking, notice, video, pose, start, stop, preview } = useCamera();
  const active = mode === 'camera' || mode === 'preview';
  const manual = mode === 'preview' || tracking === 'manual';
  const [panel, setPanel] = useState<Panel>(null);
  const [names, setNames] = useState(true);
  const [figures, setFigures] = useState(true);
  const [focus, setFocus] = useState('');
  const [hop, setHop] = useState<{ id: string; index: number }>();
  const [query, setQuery] = useState('');
  const [viewList, setViewList] = useState<Mark[]>([]);
  const route = sky.tracks.find((t) => t.id === hop?.id);
  const mark = sky.marks.get(focus);
  const conId = mark && cat.resolve(mark.ref)?.star?.con;
  const next = mark && sky.tracks.find((t) => t.steps.slice(0, -1).some((m) => m.ref === mark.ref));
  const nextIndex = next ? next.steps.findIndex((s) => s.ref === focus) + 1 : 0;
  const inView = new Set(viewList.map((m) => m.ref));
  const tracks = [...sky.tracks].sort((a, b) => Number(inView.has(b.steps[0].ref)) - Number(inView.has(a.steps[0].ref)));
  const canvas = useRef<HTMLCanvasElement>(null);
  const field = useRef<Field>({ labels: [], dots: [], lines: [] });
  const reading = useRef<HTMLSpanElement>(null);
  const distance = useRef<HTMLSpanElement>(null);
  const drag = useRef<{ x: number; y: number; moved: boolean; ref: string }>();
  const adjustment = useRef({ ...defaults });
  const aim = useRef({ az: 180, alt: 45 });
  const scale = useRef(600);
  const [fov, setFov] = useState(defaults.fov);
  const [aligned, setAligned] = useState(false);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 10000);
    return () => clearInterval(timer);
  }, []);
  const initialAim = useMemo(() => {
    const center = [...sky.marks.values()].find((m) => m.kind === 'star' && m.label && m.v[2] > 0.45 && m.v[2] < 0.91);
    return center ? horVecToAltAz(center.v) : { az: 180, alt: 45 };
  }, [sky]);
  useEffect(() => {
    if (!active) aim.current = { ...initialAim };
  }, [initialAim, active]);
  useEffect(() => {
    const el = canvas.current;
    const ctx = el?.getContext('2d');
    if (!el || !ctx) return;
    let handle = 0,
      previous = -Infinity;
    function frame(time: number) {
      if (!el || !ctx) return;
      handle = requestAnimationFrame(frame);
      if (time - previous < (active ? 30 : 200)) return;
      previous = time;
      const w = el.clientWidth,
        h = el.clientHeight,
        dpr = Math.min(2, window.devicePixelRatio || 1);
      if (!w || !h) return;
      if (el.width !== Math.round(w * dpr) || el.height !== Math.round(h * dpr)) {
        el.width = Math.round(w * dpr);
        el.height = Math.round(h * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
      const v = video.current;
      const live = mode === 'camera';
      const a = adjustment.current;
      const basis = live && pose.current ? correct(pose.current, a.yaw, a.pitch) : level(aim.current.az, aim.current.alt);
      scale.current = focal(w, h, live && v ? v.videoWidth : 0, live && v ? v.videoHeight : 0, a.fov);
      const camera = lens(basis, w, h, scale.current);
      field.current = draw(ctx, sky, camera, w, h, active ? focus : '', names, figures, redMode, live);
      if (reading.current)
        reading.current.textContent =
          compass(camera.az) + ' ' + (Math.round(camera.az) % 360) + '°  /  ' + Math.round(camera.alt) + '°';
      if (distance.current && mark) {
        const degrees = camera.guide(mark.v).distance;
        distance.current.textContent = degrees < 3 ? 'On target' : Math.round(degrees) + '° away';
      }
    }
    handle = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(handle);
  }, [active, sky, mark, focus, names, figures, redMode, pose, video, mode]);

  function choose(ref: string) {
    setHop(undefined);
    setFocus(ref);
    setPanel(null);
  }
  function step(track: Track, index: number) {
    const m = track.steps[index];
    setHop({ id: track.id, index });
    setFocus(m.ref);
    setPanel(null);
  }
  function open(which: Panel) {
    if (which === 'find') {
      const { dots, labels, lines } = field.current;
      const refs = new Set([...labels, ...lines, ...dots].map((m) => m.ref));
      setViewList([...refs].flatMap((r) => sky.marks.get(r) ?? []));
      setQuery('');
    }
    setPanel(panel === which ? null : which);
  }
  function reset() {
    aim.current = { ...initialAim };
    adjustment.current = { ...defaults };
    setFov(defaults.fov);
    setAligned(false);
  }
  function enter(live: boolean) {
    reset();
    choose('');
    setNow(new Date());
    if (live) void start();
    else preview();
  }
  // Aim at a known object to correct magnetic declination or a relative yaw.
  function anchor(target: Mark) {
    const goal = horVecToAltAz(target.v);
    if (!pose.current) aim.current = goal;
    else {
      const p = pose.current;
      const raw = horVecToAltAz(p.forward);
      const a = adjustment.current;
      a.pitch = clamp(goal.alt - raw.alt, -15, 15);
      const tilted = correct(p, 0, a.pitch);
      a.yaw = norm360(goal.az - horVecToAltAz(tilted.forward).az);
    }
    setAligned(true);
    setPanel(null);
  }
  function pan(dx: number, dy: number) {
    if (manual) {
      const factor = Math.max(0.2, Math.cos(aim.current.alt / RAD));
      aim.current.az = norm360(aim.current.az - (dx * RAD) / scale.current / factor);
      aim.current.alt = clamp(aim.current.alt + (dy * RAD) / scale.current, -15, 90);
    } else if (panel === 'align') {
      const a = adjustment.current;
      const factor = Math.max(0.2, Math.cos(horVecToAltAz(pose.current?.forward ?? [1, 0, 0]).alt / RAD));
      a.yaw = norm360(a.yaw - (dx * RAD) / scale.current / factor);
      a.pitch = clamp(a.pitch + (dy * RAD) / scale.current, -40, 40);
      setAligned(true);
    }
  }
  const matches = query.trim() ? cat.search(query.trim(), 80).flatMap((t) => sky.marks.get(t.ref) ?? []) : viewList;
  const status =
    mode === 'preview'
      ? 'Preview · Drag to turn'
      : tracking === 'waiting'
        ? 'Checking motion…'
        : manual
          ? 'Motion off · Drag to turn'
          : tracking === 'relative' && !aligned
            ? 'Compass off · Use Align'
            : 'Camera';
  return (
    <main className={'cam ' + (active ? 'cam-active' : 'cam-start')} aria-label="Sky camera">
      <video ref={video} muted playsInline autoPlay hidden={mode === 'preview' || mode === 'intro'} />
      <canvas
        ref={canvas}
        aria-label="Sky overlay. Tap a star or line, or use Find to select an object."
        onPointerDown={(e) => {
          if (!active || !e.isPrimary) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          // Hit-test before hand motion can move the label out from under a finger.
          const box = e.currentTarget.getBoundingClientRect();
          const ref = pick(field.current, e.clientX - box.left, e.clientY - box.top);
          drag.current = { x: e.clientX, y: e.clientY, moved: false, ref };
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d || !e.isPrimary) return;
          const dx = e.clientX - d.x,
            dy = e.clientY - d.y;
          if (!d.moved && Math.hypot(dx, dy) < 5) return;
          pan(dx, dy);
          d.x = e.clientX;
          d.y = e.clientY;
          d.moved = true;
        }}
        onPointerCancel={() => {
          drag.current = undefined;
        }}
        onPointerUp={(e) => {
          if (!e.isPrimary) return;
          const d = drag.current;
          drag.current = undefined;
          if (!d || d.moved || panel === 'align') return;
          if (panel) return setPanel(null);
          if (!d.ref || d.ref !== focus) choose(d.ref);
        }}
      />
      <header className="cam-head">
        <Link className="cam-btn" onClick={() => stop()} to={routes.sky()} aria-label="Back to sky map">
          ‹ Sky
        </Link>
        {active ? (
          <div>
            <b>{status}</b>
            <span ref={reading} />
          </div>
        ) : (
          <strong>STARHOP</strong>
        )}
        {active ? (
          <button className="cam-btn" onClick={() => stop()}>
            {mode === 'preview' ? 'Exit' : 'Stop'}
          </button>
        ) : (
          <span />
        )}
      </header>
      {!active ? (
        <section className="cam-welcome">
          <div className="cam-kicker">FIELD GUIDE</div>
          <h1>Sky camera</h1>
          <p>
            Point your phone at the night sky. Tap a star or constellation to open its guide. Choose Find to follow a star hop.
          </p>
          <button className="cam-location" onClick={() => setLocationOpen(true)} disabled={mode === 'starting'}>
            <span>{observer.name}</span>
            <b>Change location</b>
          </button>
          <p className="cam-small">
            Allow camera and motion access. Starhop estimates positions from your location, time and phone direction. Video stays
            on your phone.
          </p>
          {notice && (
            <p role="status" className="cam-warning">
              {notice}
            </p>
          )}
          {mode === 'starting' ? (
            <button className="cam-btn" onClick={() => stop()}>
              Cancel camera request
            </button>
          ) : (
            <>
              <button className="cam-btn main-action" onClick={() => enter(true)}>
                Start camera
              </button>
              <button className="cam-btn" onClick={() => enter(false)}>
                Preview without camera
              </button>
            </>
          )}
        </section>
      ) : (
        <>
          {sky.daylight && <div className="cam-day">Daylight or twilight · Stars may be hidden</div>}
          <div className="cam-bottom">
            {panel ? (
              <section className={'cam-card cam-' + panel}>
                <div className="cam-row">
                  <h2>{panel === 'align' ? 'Align the sky' : panel === 'find' ? 'Find in the sky' : 'Overlay'}</h2>
                  <button className="cam-btn" onClick={() => setPanel(null)}>
                    Done
                  </button>
                </div>
                {panel === 'align' ? (
                  <>
                    {mark && mark.kind !== 'constellation' ? (
                      <>
                        <p>Aim the crosshair at {mark.name} in the camera image. Hold the phone steady, then confirm.</p>
                        <button className="cam-btn main-action" onClick={() => anchor(mark)}>
                          Align with {mark.name}
                        </button>
                      </>
                    ) : (
                      <p>
                        Drag a circle onto a star you recognize. Or use Find to select a star or the Moon, then return to Align.
                      </p>
                    )}
                    <p>Adjust the lens angle if the stars look too far apart or too close.</p>
                    <label className="cam-range">
                      Lens angle{' '}
                      <input
                        type="range"
                        min="40"
                        max="105"
                        value={fov}
                        onChange={(e) => {
                          setFov(+e.target.value);
                          adjustment.current.fov = +e.target.value;
                        }}
                      />
                      {fov}°
                    </label>
                    <button className="cam-btn" onClick={reset}>
                      Reset alignment
                    </button>
                  </>
                ) : panel === 'layers' ? (
                  <>
                    <label>
                      <input type="checkbox" checked={names} onChange={() => setNames(!names)} /> Names
                    </label>
                    <label>
                      <input type="checkbox" checked={figures} onChange={() => setFigures(!figures)} /> Constellations
                    </label>
                    <label>
                      <input type="checkbox" checked={redMode} onChange={() => setRedMode(!redMode)} /> Red night vision
                    </label>
                    <button className="cam-location" onClick={() => setLocationOpen(true)}>
                      <span>{observer.name}</span>
                      <b>Change location</b>
                    </button>
                  </>
                ) : (
                  <>
                    <input
                      className="input"
                      aria-label="Find an object"
                      type="search"
                      placeholder="Search above the horizon"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                    />
                    {!query.trim() && sky.tracks.length > 0 && (
                      <>
                        <h3>Guided star hops</h3>
                        {tracks.slice(0, 3).map((t) => (
                          <button className="cam-result" key={t.id} onClick={() => step(t, 0)}>
                            {t.name}
                            <span>{t.steps.length} stops</span>
                          </button>
                        ))}
                      </>
                    )}
                    <h3>{query.trim() ? 'Above the horizon' : 'In this view'}</h3>
                    {!matches.length && (
                      <p>{query.trim() ? 'No matches in the current overlay.' : 'Point higher or search by name.'}</p>
                    )}
                    {matches.slice(0, 40).map((m) => (
                      <button className="cam-result" key={m.ref} onClick={() => choose(m.ref)}>
                        {m.name}
                        <span>{bearing(m)}</span>
                      </button>
                    ))}
                    {!query.trim() && tracks.length > 3 && (
                      <>
                        <h3>More star hops</h3>
                        {tracks.slice(3).map((t) => (
                          <button className="cam-result" key={t.id} onClick={() => step(t, 0)}>
                            {t.name}
                            <span>{t.steps.length} stops</span>
                          </button>
                        ))}
                      </>
                    )}
                  </>
                )}
              </section>
            ) : mark ? (
              <section className="cam-card">
                <div className="cam-row">
                  <div>
                    <div className="cam-kicker">
                      {route && hop
                        ? 'HOP ' + (hop.index + 1) + ' / ' + route.steps.length + ' · ' + route.name
                        : mark.kind === 'body'
                          ? 'Solar system'
                          : mark.kind}
                    </div>
                    <h2>{mark.name}</h2>
                  </div>
                  <button className="cam-btn" aria-label="Clear selection" onClick={() => choose('')}>
                    ×
                  </button>
                </div>
                <p>
                  {about(mark, cat)} · {bearing(mark)} · <span className="cam-distance" ref={distance} />
                </p>
                <div className="cam-actions">
                  <Link className="cam-btn main-action" to={details(mark)} onClick={() => stop()}>
                    Open guide
                  </Link>
                  {route && hop ? (
                    hop.index + 1 < route.steps.length ? (
                      <button className="cam-btn" onClick={() => step(route, hop.index + 1)}>
                        Next · {route.steps[hop.index + 1].name}
                      </button>
                    ) : (
                      <Link className="cam-btn" to={routes.starhop(route.id)} onClick={() => stop()}>
                        Review hop
                      </Link>
                    )
                  ) : next ? (
                    <button className="cam-btn" onClick={() => step(next, nextIndex)}>
                      Hop to {next.steps[nextIndex].name}
                    </button>
                  ) : (
                    conId &&
                    sky.marks.has('con:' + conId) && (
                      <button className="cam-btn" onClick={() => choose('con:' + conId)}>
                        {cat.conById.get(conId)?.name}
                      </button>
                    )
                  )}
                </div>
              </section>
            ) : (
              <p className="cam-tip">
                {tracking === 'relative' && !aligned
                  ? 'Use Align to match a known star before you start.'
                  : 'Tap a star, name or constellation line.'}
              </p>
            )}
            <nav aria-label="Camera controls">
              <button className="cam-btn" aria-pressed={panel === 'find'} onClick={() => open('find')}>
                Find
              </button>
              {mode === 'camera' && (
                <button className="cam-btn" aria-pressed={panel === 'align'} onClick={() => open('align')}>
                  Align
                </button>
              )}
              <button className="cam-btn" aria-pressed={panel === 'layers'} onClick={() => open('layers')}>
                Layers
              </button>
              {mode === 'preview' && (
                <button className="cam-btn" onClick={() => enter(true)}>
                  Camera
                </button>
              )}
            </nav>
          </div>
        </>
      )}
      {locationOpen && (
        <LocationDialog
          observer={observer}
          onClose={() => setLocationOpen(false)}
          onSave={(o) => {
            setObserver(o);
            choose('');
            setNow(new Date());
          }}
        />
      )}
    </main>
  );
}
