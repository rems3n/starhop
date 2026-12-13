import { useState, useEffect, useRef, type CSSProperties } from 'react';
import { useCatalog } from '@/data/catalog';
import type { SkyController, SkyEngineOptions } from '@/types';
import { createSkyEngine } from './engine';
import './sky.css';

export interface SkyViewProps {
  options: SkyEngineOptions;
  onReady?: (c: SkyController) => void;
  className?: string;
  style?: CSSProperties;
  fallback?: React.ReactNode;
}

/**
 * Fills its parent with one sky engine. `options` are read once, when the engine is created; later changes
 * go through the controller handed to `onReady` (called once, after the first frame is on screen).
 */
export function SkyView({ options, onReady, className, style, fallback }: SkyViewProps): JSX.Element {
  const [failed, setFailed] = useState(false);
  const catalog = useCatalog();
  const host = useRef<HTMLDivElement>(null);
  const optionsRef = useRef(options);
  const onReadyRef = useRef(onReady);
  onReadyRef.current = onReady;

  useEffect(() => {
    const el = host.current;
    if (!catalog || !el || failed) return;
    const dbg = (globalThis as { __SKY_DEBUG__?: boolean }).__SKY_DEBUG__;
    let engine: SkyController;
    try { engine = createSkyEngine(el, catalog, optionsRef.current, dbg ? { checkGlErrors: true } : undefined); }
    catch { el.querySelector('.sky-root')?.remove(); setFailed(true); return; }
    const fail = () => setFailed(true);
    let timeout = 0;
    const lost = () => { timeout = window.setTimeout(fail, 3500); };
    const restore = () => window.clearTimeout(timeout);
    el.addEventListener('webglcontextlost', lost, true);
    el.addEventListener('webglcontextrestored', restore, true);
    el.addEventListener('skyfailed', fail);
    const off = engine.on('ready', () => onReadyRef.current?.(engine));
    // StrictMode mounts twice in development: the first engine is destroyed here before its first frame,
    // so `onReady` only ever fires for the engine that stays.
    return () => {
      restore();
      el.removeEventListener('webglcontextlost', lost, true);
      el.removeEventListener('webglcontextrestored', restore, true);
      el.removeEventListener('skyfailed', fail);
      off();
      engine.destroy();
    };
  }, [catalog, failed]);

  return (
    <div ref={host} className={className ? `sky-view ${className}` : 'sky-view'} style={style}>
      {failed && <div className="map-error" role="status"><strong>The sky map couldn’t start.</strong>
        {fallback}<button className="btn" onClick={()=>setFailed(false)}>Retry map</button>
        <a href="#/library">Browse the library</a></div>}
      {!catalog && <div className="sky-view-loading" role="status">Loading the sky…</div>}
    </div>
  );
}
