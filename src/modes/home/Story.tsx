import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { routes } from '@/lib/routes';
import course from '@/content/course.json';
import field from './field.json';

export function Star({ size = 17 }: { size?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" stroke="currentColor" fill="none">
      <path d="M12 1c1 8 3 10 11 11-8 1-10 3-11 11-1-8-3-10-11-11C9 11 11 9 12 1Z" />
    </svg>
  );
}
const clips = {
  live: 'The map turns across the southern horizon.',
  orion: 'Lines and names appear over the stars of Orion.',
  zoom: 'The map zooms into Orion’s sword and reveals the Orion Nebula.',
  stories: 'Illustrations of Orion and nearby constellations appear over the map.',
  quiz: 'A player draws a loop around Orion. Starhop checks the answer.',
};
function Recording({ name, credit }: { name: keyof typeof clips; credit?: string }) {
  const video = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const manual = useRef<boolean | null>(null);
  const file = import.meta.env.BASE_URL + 'video/home/' + name;
  useEffect(() => {
    const el = video.current!;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    let visible = false;
    const refresh = () => {
      if (!visible || document.hidden || !(manual.current ?? !reduce.matches)) el.pause();
      else void el.play().catch(() => {});
    };
    const observer =
      typeof IntersectionObserver === 'undefined'
        ? null
        : new IntersectionObserver(
            ([entry]) => {
              visible = entry.intersectionRatio >= 0.25;
              refresh();
            },
            { threshold: [0, 0.25] },
          );
    observer?.observe(el);
    document.addEventListener('visibilitychange', refresh);
    reduce.addEventListener?.('change', refresh);
    return () => {
      observer?.disconnect();
      document.removeEventListener('visibilitychange', refresh);
      reduce.removeEventListener?.('change', refresh);
      el.pause();
    };
  }, []);
  const toggle = () => {
    const el = video.current!;
    manual.current = el.paused;
    if (el.paused) void el.play().catch(() => {});
    else el.pause();
  };
  return (
    <figure className="recording">
      <div className="film">
        {failed ? (
          <img src={file + '.jpg'} alt={clips[name]} />
        ) : (
          <>
            <video
              ref={video}
              muted
              loop
              playsInline
              preload="none"
              aria-label={clips[name]}
              poster={file + '.jpg'}
              src={file + '.mp4'}
              onPlay={() => setPlaying(true)}
              onPause={() => setPlaying(false)}
              onError={() => setFailed(true)}
            />
            <button className="playDemo" aria-label={playing ? 'Pause demonstration' : 'Play demonstration'} onClick={toggle}>
              <svg width="18" height="18" aria-hidden="true" fill="currentColor" viewBox="0 0 20 20">
                <path d={playing ? 'M4 3h4v14H4zM12 3h4v14h-4z' : 'M5 2L18 10 5 18Z'} />
              </svg>
            </button>
          </>
        )}
      </div>
      {credit && <figcaption>{credit}</figcaption>}
    </figure>
  );
}
function Viewer() {
  const [clip, setClip] = useState<'live' | 'orion'>('live');
  return (
    <div className="viewer">
      <Recording key={clip} name={clip} />
      <div className="views" role="group" aria-label="Choose a sky map demonstration">
        <button aria-pressed={clip === 'live'} onClick={() => setClip('live')}>
          Horizon
        </button>
        <button aria-pressed={clip === 'orion'} onClick={() => setClip('orion')}>
          Orion
        </button>
      </div>
    </div>
  );
}
function Chapter({
  label,
  title,
  body,
  link,
  to,
  children,
  style,
}: {
  label: string;
  title: ReactNode;
  body: string;
  link: string;
  to: string;
  children: ReactNode;
  style: string;
}) {
  return (
    <section className={'chapter ' + style}>
      <div className="wrap spread">
        <div className="narrative">
          <div className="micro">
            <Star />
            {label}
          </div>
          <h2>{title}</h2>
          <p>{body}</p>
          <div className="actions">
            <Link to={to} className="secondary">
              {link}
            </Link>
          </div>
        </div>
        {children}
      </div>
    </section>
  );
}
// The preprojected 48° field uses positions and magnitudes from public/data/stars.json.
// Compress the background stars into a few paths instead of hundreds of DOM elements.
const paths = ['', '', '', ''];
const landmarks: ReactNode[] = [];
for (const [x, y, m, name] of field as [number, number, number, string?][]) {
  if (name) {
    landmarks.push(
      <g transform={'translate(' + x + ' ' + y + ')'} key={name}>
        <circle r={name === 'Sirius' ? 54 : 26} fill="url(#glare)" />
        <circle r={name === 'Sirius' ? 6 : 4.2} fill={name === 'Betelgeuse' ? '#ffce91' : '#f8fdff'} />
      </g>,
    );
  } else paths[Math.min(3, Math.max(0, Math.round(6 - m)))] += 'M' + x + ' ' + y + 'h.01';
}
const guide = [
  ['Find the three stars in a short, straight row. They form Orion’s Belt.', 'Trace the path'],
  [
    'Follow the line down and to the left on this chart. Continue for about eight times the length of the belt.',
    'Reveal the star',
  ],
  ['That bright point is Sirius. When it’s low in the sky, you may see it flash red and blue.', 'Start again'],
];
function Hop() {
  const [stage, setStage] = useState(0);
  return (
    <section className="chapter hopScene">
      <div className="wrap spread">
        <div className="narrative">
          <div className="micro">
            <Star />
            Guided star-hops
          </div>
          <h2>
            From Orion’s Belt <em>to Sirius.</em>
          </h2>
          <p>Use stars you know to find one you don’t. Try this route to the brightest star in the night sky.</p>
        </div>
        <div id="hopChart" data-stage={stage}>
          <svg
            viewBox="0 0 720 530"
            role="img"
            aria-label="Orion’s Belt runs diagonally down and left toward Sirius in this chart."
          >
            <defs>
              <radialGradient id="glare">
                <stop stopColor="#fff" />
                <stop offset=".18" stopColor="#71caff" stopOpacity=".55" />
                <stop offset="1" stopColor="#388aff" stopOpacity="0" />
              </radialGradient>
            </defs>
            <path
              d="M408 94L483 56 521 110 495 210 479 223 462 234 408 94 M462 234L436 350 561 328 495 210"
              stroke="#a9d4ff"
              opacity=".52"
              strokeWidth="1.5"
              fill="none"
            />
            <path d="M495 210L479 223 462 234" stroke="#bcffda" strokeWidth="4" />
            <path className="hopTrace" d="M462 234L221 456" pathLength="1" fill="none" stroke="#bcffda" strokeWidth="2.6" />
            {paths.map((d, i) => (
              <path key={i} d={d} stroke="#f8fdff" strokeLinecap="round" strokeWidth={1.4 + i * 0.9} opacity={0.42 + 0.15 * i} />
            ))}
            {landmarks}
            <g>
              <path d="M438 220H345" stroke="#bcffda" opacity=".68" />
              <text x="331" y="228" textAnchor="end">
                Orion’s Belt
              </text>
              <ellipse
                cx="479"
                cy="222"
                rx="45"
                ry="23"
                transform="rotate(-37 479 222)"
                stroke="#bcffda"
                strokeWidth="1.6"
                fill="none"
              />
            </g>
            <g className="siriusLabel">
              <circle cx="221" cy="456" r="22" fill="none" stroke="#bcffda" strokeWidth="2" />
              <circle cx="221" cy="456" r="36" fill="none" stroke="#bcffda" strokeOpacity=".4" />
              <text x="270" y="466">
                Sirius
              </text>
            </g>
          </svg>
        </div>
        <div className="hopGuide">
          <div className="hopProgress" aria-hidden="true">
            {guide.map((g, i) => (
              <i key={g[1]} className={i <= stage ? 'lit' : ''} />
            ))}
          </div>
          <p aria-live="polite">{guide[stage][0]}</p>
          <div className="actions">
            <button className="primary" onClick={() => setStage((stage + 1) % 3)}>
              {guide[stage][1]}
            </button>
            {stage > 0 && (
              <button className="textBtn" onClick={() => setStage(stage - 1)}>
                Back
              </button>
            )}
            <Link to={routes.starhops()} className="textBtn">
              All routes
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

export function Story({ canJoin, actions }: { canJoin: boolean; actions: ReactNode }) {
  return (
    <div className="walkthrough">
      <Chapter
        label="Tonight"
        title={
          <>
            What can you see <em>tonight?</em>
          </>
        }
        body="Set your location to see which stars and planets will be above the horizon after dark. Pick one to see when to look and which way to face."
        to={routes.tonight()}
        link="Plan tonight’s viewing"
        style="tonightScene"
      >
        <Viewer />
      </Chapter>
      <Hop />
      <Chapter
        label="Deep sky"
        title={
          <>
            Look below <em>the belt.</em>
          </>
        }
        body="See the faint patch of light in Orion’s sword? Zoom in to see Hubble’s view of the Orion Nebula. Open the field guide to learn which stars make the gas glow."
        to={routes.object('dso:M42')}
        link="Explore the Orion Nebula"
        style="nebulaScene"
      >
        <Recording name="zoom" credit="Orion Nebula · NASA, ESA, M. Robberto (STScI/ESA)" />
      </Chapter>
      <Chapter
        label="Constellation stories"
        title={
          <>
            Why does Orion <em>flee the scorpion?</em>
          </>
        }
        body="In one Greek myth, a scorpion kills the hunter Orion. Look at their positions on the map. As Scorpius rises, Orion slips below the horizon. Turn on the figures to see how the stories fit the stars."
        to={routes.myth('Ori-scorpion')}
        link="Read the myth"
        style="reverse mythScene"
      >
        <Recording name="stories" credit="Constellation art · Johan Meuris, Stellarium" />
      </Chapter>
      <Chapter
        label="Practice"
        title={
          <>
            Can you find Orion <em>without labels?</em>
          </>
        }
        body="Circle Orion on a map with the names and lines hidden. Starhop checks your answer and brings back the constellations you miss more often."
        to={routes.quiz('find', { con: 'Ori' })}
        link="Try a practice round"
        style="quizScene"
      >
        <Recording name="quiz" />
      </Chapter>
      <Chapter
        label="The course"
        title={
          <>
            Learn all <em>88 constellations.</em>
          </>
        }
        body="Start with the patterns you can see from home. Eight modules take you through the seasons, the planets and the skies you’ll see when you travel."
        to={routes.learn()}
        link="Explore the course"
        style="courseScene"
      >
        <div className="modules">
          {course.modules.map((l, i) => (
            <details key={l.id} name="sky-module" open={i === 0}>
              <summary>
                <b>{String(i + 1).padStart(2, '0')}</b>
                {l.title}
                <span />
              </summary>
              <p>{l.purpose}</p>
              <Link to={routes.module(l.id)}>Open module</Link>
            </details>
          ))}
        </div>
      </Chapter>
      <section className="tourEnd">
        <div className="wrap">
          <div className="flare">
            <Star size={45} />
          </div>
          <h2>
            Find your <em>first star.</em>
          </h2>
          <p>
            {canJoin
              ? 'Create a free account to save your lessons, practice results and observing settings. Pick up where you left off on any device.'
              : 'Choose your location, see what’s visible tonight and follow a route on the sky map.'}
          </p>
          {actions}
        </div>
      </section>
    </div>
  );
}
