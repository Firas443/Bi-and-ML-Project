import { useEffect, useLayoutEffect, useRef, useState } from 'react';

// Power BI's own start-up is blank and this link gives no "rendered" event, so the cover stays a little after load.
// shortcut: fixed wait, replace it with the SDK's 'rendered' event if the site moves to embed tokens.
const SETTLE = 3000;
const KEPT = 5;

/**
 * The real report through Power BI's secure embed link: Power BI itself signs the visitor in and applies their rights.
 * One frame per page: visited pages stay loaded, and `next` (the page being pointed at) starts loading early.
 */
export default function SecureReport({ embedUrl, page, next, onReady }) {
  const [frames, setFrames] = useState([]);
  const [ready, setReady] = useState([]);
  const box = useRef(null);
  const touched = useRef(new Set());
  const signedIn = useRef(false);
  const timers = useRef([]);

  // Frames are only added at the end or removed: moving an iframe in the page would reload it.
  useLayoutEffect(() => {
    // A page the visitor clicked in may now show something else: once left, it is loaded afresh in the background.
    const stale = [...touched.current].filter((name) => name !== page.name);
    stale.forEach((name) => touched.current.delete(name));
    setFrames((list) => {
      const fresh = list.map((f) => (stale.includes(f.name) ? { name: f.name, id: f.id + 1 } : f));
      const wanted = [page.name, next].filter((name) => name && !fresh.some((f) => f.name === name));
      const all = [...fresh, ...wanted.map((name) => ({ name, id: 0 }))];
      let extra = all.length - KEPT;
      return all.filter((f) => f.name === page.name || f.name === next || extra-- <= 0);
    });
  }, [page.name, next]);

  useEffect(() => {
    // Clicks inside a frame are invisible to the site, except that the window loses focus to it.
    const onBlur = () =>
      setTimeout(() => {
        const name = document.activeElement?.dataset?.page;
        if (!name) return;
        touched.current.add(name);
        // The first click may be the sign-in: pages loaded before it would still be asking for it.
        if (!signedIn.current) setFrames((list) => list.filter((f) => f.name === name));
        signedIn.current = true;
      });
    addEventListener('blur', onBlur);
    return () => {
      removeEventListener('blur', onBlur);
      timers.current.forEach(clearTimeout);
    };
  }, []);

  const current = frames.find((f) => f.name === page.name);
  const shown = Boolean(current) && ready.includes(`${current.name}-${current.id}`);
  useLayoutEffect(() => {
    onReady(shown ? { fullscreen: () => box.current.querySelector(`[data-page="${page.name}"]`).requestFullscreen() } : null);
  }, [shown, page.name, onReady]);
  useEffect(() => () => onReady(null), [onReady]);

  return (
    <div className="report secure revealed" ref={box}>
      {frames.map(({ name, id }) => {
        const src = new URL(embedUrl);
        src.searchParams.set('pageName', name);
        src.searchParams.set('navContentPaneEnabled', 'false');
        const key = `${name}-${id}`;
        return (
          <iframe
            key={key}
            data-page={name}
            src={src.href}
            title="Rapport Power BI"
            inert={name !== page.name}
            onLoad={() => timers.current.push(setTimeout(() => setReady((list) => [...list, key]), SETTLE))}
          />
        );
      })}
    </div>
  );
}
