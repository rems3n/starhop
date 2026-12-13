import { useLayoutEffect, useRef } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';

/** The main pane scrolls independently of the window. Restore its position on Back after lazy pages load. */
export function usePageScroll() {
  const { pathname } = useLocation();
  const action = useNavigationType();
  const saved = useRef(new Map<string, number>());
  useLayoutEffect(() => {
    const pane = document.querySelector<HTMLElement>('.app-main');
    if (!pane) return;
    const y = action === 'POP' ? (saved.current.get(pathname) ?? 0) : 0;
    let last = y;
    const record = () => {
      last = pane.scrollTop;
    };
    const observer = new MutationObserver(restore);
    function restore() {
      if (!pane) return;
      pane.scrollTop = y;
      if (pane.scrollTop >= y) observer.disconnect();
    }
    if (y) observer.observe(pane, { childList: true, subtree: true });
    restore();
    const cancel = () => observer.disconnect();
    const timeout = setTimeout(cancel, 2500);
    pane.addEventListener('scroll', record);
    pane.addEventListener('pointerdown', cancel);
    pane.addEventListener('wheel', cancel);
    return () => {
      saved.current.set(pathname, last);
      clearTimeout(timeout);
      cancel();
      pane.removeEventListener('scroll', record);
      pane.removeEventListener('pointerdown', cancel);
      pane.removeEventListener('wheel', cancel);
    };
  }, [pathname]);
}
