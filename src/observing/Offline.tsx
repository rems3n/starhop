import { useState, useEffect } from 'react';

const supported = () => 'serviceWorker' in navigator && 'caches' in window;
const fieldCaches = async () => (await caches.keys()).filter((key) => key.startsWith('starhop-field-'));
export function Offline() {
  const [status, set] = useState<'checking' | 'ready' | 'idle' | 'busy' | 'error'>('checking');
  useEffect(() => {
    if (!supported()) return;
    (async () => {
      const reg = await navigator.serviceWorker.getRegistration('./');
      set(reg?.active?.scriptURL.endsWith('/field-worker.js') && (await fieldCaches()).length ? 'ready' : 'idle');
    })().catch(() => set('error'));
  }, []);
  if (!supported()) return null;
  const change = async () => {
    set('busy');
    try {
      if (status === 'ready') {
        const reg = await navigator.serviceWorker.getRegistration('./');
        if (reg?.active?.scriptURL.endsWith('/field-worker.js')) await reg.unregister();
        for (const key of await fieldCaches()) await caches.delete(key);
        set('idle');
      } else {
        const reg = await navigator.serviceWorker.register('./field-worker.js', { updateViaCache: 'none' });
        if (!reg.active && reg.installing) {
          const worker = reg.installing;
          await new Promise<void>((resolve, reject) => {
            worker.addEventListener('statechange', () => {
              if (worker.state === 'redundant') reject();
              if (worker.state === 'activated') resolve();
            });
          });
        }
        if (!reg.active || !(await fieldCaches()).length) throw new Error();
        set('ready');
      }
    } catch {
      set('error');
    }
  };
  return (
    <div className="journal">
      <div className="log-row" style={{ border: 0 }}>
        <strong aria-live="polite">
          {status === 'ready'
            ? 'Available offline'
            : status === 'error'
              ? 'Check connection and storage'
              : status === 'busy'
                ? 'Updating offline files…'
                : 'Offline access'}
        </strong>
        <button className="btn" disabled={status === 'busy' || status === 'checking'} onClick={change}>
          {status === 'ready' ? 'Remove download' : status === 'error' ? 'Retry' : 'Save for offline'}
        </button>
      </div>
      <p className="plan-note" style={{ paddingBottom: 10 }}>
        Includes the basic catalog, charts, guides and practice. Photos, high-detail maps, chat and account sync need a
        connection.
      </p>
    </div>
  );
}
