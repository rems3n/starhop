import { useCallback, useEffect, useRef, useState } from 'react';
import { reader, type Pose } from './geometry';

type Mode = 'intro' | 'starting' | 'camera' | 'preview';
type Tracking = 'waiting' | 'manual' | 'relative' | 'compass';

export function useCamera() {
  const video = useRef<HTMLVideoElement>(null);
  const pose = useRef<Pose | null>(null);
  const [mode, setMode] = useState<Mode>('intro');
  const [tracking, setTracking] = useState<Tracking>('waiting');
  const [notice, setNotice] = useState('');
  const cleanup = useRef<(() => void) | null>(null);
  const release = useCallback(() => {
    cleanup.current?.();
    cleanup.current = null;
    pose.current = null;
  }, []);
  const stop = useCallback(
    (reason = '') => {
      release();
      setMode('intro');
      setNotice(reason);
    },
    [release],
  );

  useEffect(() => {
    const hide = () => {
      if (cleanup.current) stop('Camera stopped. Tap Start camera to resume.');
    };
    const change = () => {
      if (document.hidden) hide();
    };
    window.addEventListener('pagehide', hide);
    document.addEventListener('visibilitychange', change);
    return () => {
      window.removeEventListener('pagehide', hide);
      document.removeEventListener('visibilitychange', change);
      release();
    };
  }, [release, stop]);

  async function start() {
    release();
    const el = video.current;
    if (!el || !window.isSecureContext || !navigator.mediaDevices?.getUserMedia)
      return stop('Camera access is unavailable. Open Starhop in Safari or Chrome over HTTPS, or try the preview.');
    setNotice('');
    setMode('starting');
    setTracking('waiting');
    let disposed = false;
    let stream: MediaStream | undefined;
    let timeout: number | undefined;
    const read = reader();
    const sense = (event: Event) => {
      const sample = read(event as DeviceOrientationEvent, window.screen.orientation?.angle ?? window.orientation ?? 0);
      if (!sample || disposed) return;
      pose.current = sample.pose;
      setTracking(sample.relative ? 'relative' : 'compass');
    };
    const ended = () => stop('Camera access ended. You can restart it or try the preview.');
    const free = (s?: MediaStream) =>
      s?.getTracks().forEach((t) => {
        t.removeEventListener('ended', ended);
        t.stop();
      });
    cleanup.current = () => {
      disposed = true;
      window.clearTimeout(timeout);
      window.removeEventListener('deviceorientation', sense);
      window.removeEventListener('deviceorientationabsolute', sense);
      free(stream);
      el.srcObject = null;
    };
    // Request motion while the Start button still has user activation on iOS.
    const motion = window.DeviceOrientationEvent as
      (typeof DeviceOrientationEvent & { requestPermission?: (absolute: boolean) => Promise<string> }) | undefined;
    let allowed = !!motion;
    if (motion?.requestPermission) {
      try {
        allowed = (await motion.requestPermission(true)) !== 'denied';
      } catch {
        allowed = false;
      }
    }
    if (disposed) return;
    if (allowed) {
      window.addEventListener('deviceorientation', sense);
      window.addEventListener('deviceorientationabsolute', sense);
    } else setTracking('manual');
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } },
      });
      if (disposed) return free(stream);
      const track = stream.getVideoTracks()[0];
      if (!track || track.getSettings().facingMode === 'user') return stop('Use a phone with a rear camera or try the preview.');
      track.addEventListener('ended', ended);
      el.srcObject = stream;
      await el.play();
      if (disposed) return;
      setMode('camera');
      timeout = window.setTimeout(() => {
        if (!pose.current) setTracking('manual');
      }, 2500);
    } catch (error) {
      if (!disposed)
        stop(
          error instanceof DOMException && error.name === 'NotAllowedError'
            ? 'Camera access is off. Allow it in your browser’s site settings, then try again.'
            : 'Could not start the rear camera. Close other camera apps and try again.',
        );
    }
  }
  function preview() {
    release();
    setMode('preview');
    setTracking('manual');
    setNotice('');
  }
  return { mode, tracking, notice, video, pose, start, stop, preview };
}
