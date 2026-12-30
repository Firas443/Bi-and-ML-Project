import { useCallback, useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import Landing from './Landing.jsx';
import { reducedMotion } from './scenes.js';
import Workspace from './Workspace.jsx';

const slugOf = (path) => (path.startsWith('/rapport') ? (path.split('/')[2] ?? '') : null);

export default function App() {
  const [slug, setSlug] = useState(() => slugOf(location.pathname));

  const show = useCallback((path) => {
    const next = slugOf(path);
    const update = () => flushSync(() => setSlug(next));
    const changesScreen = (slugOf(document.documentElement.dataset.path) === null) !== (next === null);
    document.documentElement.dataset.path = path;
    if (!changesScreen) return setSlug(next);
    if (document.startViewTransition && !reducedMotion()) document.startViewTransition(update);
    else update();
    scrollTo(0, 0);
  }, []);

  const navigate = useCallback(
    (path) => {
      if (path === location.pathname) return;
      history.pushState(null, '', path);
      show(path);
    },
    [show],
  );

  useEffect(() => {
    document.documentElement.dataset.path = location.pathname;
    const onPop = () => show(location.pathname);
    addEventListener('popstate', onPop);
    return () => removeEventListener('popstate', onPop);
  }, [show]);

  return slug === null ? <Landing navigate={navigate} /> : <Workspace slug={slug} navigate={navigate} />;
}

/** A real link that navigates without reloading; modified clicks keep their browser meaning. */
export function Link({ to, navigate, ...props }) {
  return (
    <a
      href={to}
      onClick={(event) => {
        if (event.ctrlKey || event.metaKey || event.shiftKey) return;
        event.preventDefault();
        navigate(to);
      }}
      {...props}
    />
  );
}
