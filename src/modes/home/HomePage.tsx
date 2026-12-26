import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useAccount } from '@/lib/account';
import { routes } from '@/lib/routes';
import { ids, patterns, starHints } from './patterns';
import { Story, Star } from './Story';
import '@fontsource-variable/newsreader/wght-italic.css';
import '@fontsource-variable/figtree';
import './home.css';

const navItems = [
  ['Tonight', routes.tonight()],
  ['Learn', routes.learn()],
  ['Library', routes.library()],
  ['Practice', routes.practice()],
];
const constellations = Object.keys(patterns);

function Brand() {
  return (
    <a className="brand" href="#/" aria-label="Starhop home" onClick={() => document.querySelector('.landing')?.scrollTo(0, 0)}>
      <svg aria-hidden="true" viewBox="0 0 44 44">
        <path fill="currentColor" d="M20 1C22 16 24 19 39 22 24 24 22 27 20 43 18 27 15 24 1 22 15 19 18 16 20 1Z" />
        <path fill="currentColor" d="M35 0Q36 7 43 8 36 9 35 16 34 9 27 8 34 7 35 0Z" />
        <path d="M6 29C-7 44 19 37 39 15" stroke="currentColor" strokeWidth="1.7" fill="none" strokeLinecap="round" />
      </svg>
      Starhop
    </a>
  );
}
function Constellation({ name, choose }: { name: string; choose: (s: string) => void }) {
  const { pts, lines, fea } = patterns[name];
  const xs = Object.values(pts).map((p) => p[0]),
    ys = Object.values(pts).map((p) => p[1]);
  const left = Math.min(...xs),
    top = Math.min(...ys),
    width = Math.max(...xs) - left,
    height = Math.max(...ys) - top;
  const scale = Math.min(62 / width, 79 / height);
  const position = (key: string) => [
    50 + (pts[key][0] - left - width / 2) * scale,
    50 + (pts[key][1] - top - height / 2) * scale,
  ];
  return (
    <div id="tracing" role="group" aria-label={name}>
      <svg key={name} aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none">
        {lines.map((line) => (
          <polyline
            key={line}
            points={line
              .split(' ')
              .map((k) => position(k).join(','))
              .join(' ')}
          />
        ))}
      </svg>
      {Object.keys(pts).map((star) => {
        const [x, y] = position(star),
          bright = fea.includes(star);
        return (
          <div
            key={star}
            className={'skyPoint' + (bright ? ' bright' : '') + (star === fea[0] ? ' highlight' : '')}
            style={{ left: x + '%', top: y + '%' }}
          >
            {bright && (
              <button
                className={'starName' + (x > 58 ? ' onleft' : '')}
                aria-label={'Learn about ' + star}
                onClick={() => choose(star)}
              >
                <span>{star}</span>
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}
function Sheet({ children, onClose }: { children: ReactNode; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby="sheet-title"
      onCancel={onClose}
      onClick={(e) => {
        if (e.currentTarget === e.target) onClose();
      }}
    >
      <button id="close" aria-label="Close dialog" onClick={onClose}>
        ×
      </button>
      {children}
    </dialog>
  );
}
function Credits() {
  return (
    <div className="credits">
      <h2 id="sheet-title">Images &amp; data</h2>
      <p>
        Mountain sky ·{' '}
        <a href="https://images.unsplash.com/photo-1519681393784-d120267933ba" target="_blank" rel="noopener">
          Unsplash
        </a>
        . The constellations are teaching overlays.
      </p>
      <p>
        Star positions adapted from David Nash’s HYG Database ·{' '}
        <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener">
          CC BY-SA 4.0
        </a>
        .
      </p>
      <p>Orion Nebula · NASA, ESA, M. Robberto (STScI/ESA) and the Hubble Space Telescope Orion Treasury Project Team.</p>
      <p>
        Constellation art by Johan Meuris and Stellarium contributors ·{' '}
        <a href="https://github.com/Stellarium/stellarium/tree/master/skycultures/modern" target="_blank" rel="noopener">
          Stellarium
        </a>{' '}
        ·{' '}
        <a href="https://artlibre.org/licence/lal/en/" target="_blank" rel="noopener">
          Free Art License
        </a>
        .
      </p>
    </div>
  );
}
export default function HomePage() {
  const [index, setIndex] = useState(0);
  const [sheet, setSheet] = useState<string | null>(null);
  const signedIn = useAccount((s) => s.status === 'signed-in');
  const canJoin = useAccount((s) => s.enabled) && !signedIn;
  const start = canJoin ? routes.signin(routes.tonight(), 'signup') : routes.tonight();
  const label = signedIn ? 'Open Tonight' : canJoin ? 'Get started free' : 'Find your first star';
  const name = constellations[index];
  const links = navItems.map(([title, to]) => (
    <Link key={to} to={to}>
      {title}
    </Link>
  ));
  const login = canJoin ? (
    <Link className="signin" to={routes.signin()}>
      Sign in
    </Link>
  ) : null;
  const mapIcon = (
    <svg
      aria-hidden="true"
      width="21"
      height="21"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinejoin="round"
    >
      <circle cx="12" cy="12" r="9.8" />
      <path d="m16 7-2 7-6 3 2-6Z" />
    </svg>
  );
  const actions = (hero = false) => (
    <div className="actions">
      <Link to={start} className="primary">
        {label}
      </Link>
      <Link to={routes.sky()} className="secondary">
        {hero && mapIcon}Explore the map
      </Link>
    </div>
  );
  return (
    <div className="landing">
      <main>
        <section className="nightHero">
          <header className="wrap">
            <Brand />
            <nav className="desktop" aria-label="Main">
              {links}
            </nav>
            <div className="account">
              {login}
              <Link className="navjoin" to={start}>
                {canJoin ? 'Sign up free' : 'Open Tonight'}
              </Link>
              <button className="hamburger" aria-label="Open navigation" onClick={() => setSheet('menu')}>
                <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.6">
                  <path d="M3 8h18M3 16h18" />
                </svg>
              </button>
            </div>
          </header>
          <div className="wrap nightMain">
            <div className="pitch">
              <h1>
                Learn to read
                <br />
                <em>the night sky.</em>
              </h1>
              <p>Find the stars above you, trace constellations, and learn to recognize them on your own.</p>
              {actions(true)}
            </div>
            <div className="skyExample">
              <Constellation name={name} choose={setSheet} />
            </div>
          </div>
          <div className="wrap nightControls">
            <div className="hint">
              <Star /> Select a star to learn more
            </div>
            <div className="constSwitch">
              {[-1, 1].map((d) => (
                <button
                  key={d}
                  aria-label={d === 1 ? 'Next constellation' : 'Previous constellation'}
                  onClick={() => setIndex((i) => (i + d + constellations.length) % constellations.length)}
                >
                  <svg
                    width="17"
                    height="17"
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    fill="none"
                    strokeWidth="1.6"
                  >
                    <path d={d === 1 ? 'm9 5 7 7-7 7' : 'm15 5-7 7 7 7'} />
                  </svg>
                </button>
              ))}
              <span aria-live="polite">{name}</span>
            </div>
          </div>
        </section>
        <Story canJoin={canJoin} actions={actions()} />
      </main>
      <footer className="wrap">
        <Brand />
        <div>
          {signedIn ? <Link to={routes.profile()}>Profile</Link> : login}
          <Link to={routes.library()}>Library</Link>
          <button onClick={() => setSheet('credits')}>Image credits</button>
        </div>
      </footer>
      {sheet && (
        <Sheet onClose={() => setSheet(null)}>
          {sheet === 'menu' ? (
            <nav className="mobileLinks">
              <h2 id="sheet-title">Starhop</h2>
              <Link to={routes.sky()}>Sky map</Link>
              <Link to={routes.camera()}>Sky camera</Link>
              {links}
              {signedIn ? <Link to={routes.profile()}>Profile</Link> : login}
              {canJoin && (
                <Link to={start} className="primary">
                  Sign up free
                </Link>
              )}
            </nav>
          ) : sheet === 'credits' ? (
            <Credits />
          ) : (
            <div className="article">
              <div className="micro">Star guide</div>
              <h2 id="sheet-title">{sheet}</h2>
              <p>{starHints[sheet]}</p>
              <div className="actions">
                <Link className="primary" to={routes.sky('star:' + ids[sheet])}>
                  Find on sky map
                </Link>
                {canJoin && (
                  <Link className="secondary" to={routes.signin(routes.learn(), 'signup')}>
                    Sign up free
                  </Link>
                )}
              </div>
            </div>
          )}
        </Sheet>
      )}
    </div>
  );
}
