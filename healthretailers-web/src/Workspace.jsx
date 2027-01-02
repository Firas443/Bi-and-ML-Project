import { useCallback, useEffect, useState } from 'react';
import { MENUS, PAGES } from '../shared/pages.js';
import { AUDIENCE } from './Access.jsx';
import { Link } from './App.jsx';
import Brand from './Brand.jsx';
import Pill from './Pill.jsx';
import { reducedMotion } from './scenes.js';
import Goal from './Goal.jsx';
import Report from './Report.jsx';
import SecureReport from './SecureReport.jsx';
import SignIn from './SignIn.jsx';

export default function Workspace({ slug, navigate }) {
  const [session, setSession] = useState(null);
  const [problem, setProblem] = useState(null);
  const [report, setReport] = useState(null);
  const [next, setNext] = useState(null);

  const load = useCallback(() => {
    setProblem(null);
    fetch('/api/session')
      .then((res) => (res.ok ? res.json() : Promise.reject(res.status)))
      .then(setSession)
      .catch(() => setProblem('offline'));
  }, []);
  useEffect(load, [load]);

  const pages = PAGES.filter((p) => session?.pages.includes(p.slug));
  // A real page outside the visitor's role is refused in words, not swapped for another one.
  const denied = pages.length > 0 && !pages.some((p) => p.slug === slug) && PAGES.find((p) => p.slug === slug);
  const page = denied ? undefined : (pages.find((p) => p.slug === slug) ?? pages[0]);
  const menus = [...new Set(pages.map((p) => p.menu))];
  const siblings = pages.filter((p) => p.menu === page?.menu);
  const signedIn = Boolean(session?.user) && problem !== 'signed_out';

  useEffect(() => {
    document.title = page ? `${page.title} | HealthRetail Intelligence` : 'Rapport | HealthRetail Intelligence';
    if (page && page.slug !== slug) history.replaceState(null, '', `/rapport/${page.slug}${location.search}`);
  }, [page, slug]);

  const openPage = useCallback(
    (name) => {
      const target = PAGES.find((p) => p.name === name);
      if (target) navigate(`/rapport/${target.slug}`);
    },
    [navigate],
  );

  const pointAt = (target) => ({ onPointerEnter: () => setNext(target.name), onFocus: () => setNext(target.name) });
  const notice = noticeFor({ session, problem, signedIn, page, denied, home: pages[0], navigate, slug, retry: load });
  const busy = !notice && !report;

  return (
    <div className="workspace">
      <header className="bar">
        <Link to="/" navigate={navigate} className="bar-brand" aria-label="HealthRetail Intelligence, accueil">
          <Brand />
        </Link>
        <nav aria-label="Domaines du rapport" className="menus">
          {menus.map((menu) => (
            <Link
              key={menu}
              to={`/rapport/${pages.find((p) => p.menu === menu).slug}`}
              navigate={navigate}
              aria-current={menu === page?.menu ? 'true' : undefined}
              {...pointAt(pages.find((p) => p.menu === menu))}
            >
              {menu}
            </Link>
          ))}
        </nav>
        {signedIn && (
          <form method="post" action="/auth/logout" className="account">
            <span>
              {session.user.name}
              {session.user.role && <small>{AUDIENCE[session.user.role] ?? 'Administrateur'}</small>}
            </span>
            <button type="submit">Se déconnecter</button>
          </form>
        )}
      </header>

      <main>
        <div className="heading">
          <div>
            <h1>{(page ?? denied)?.title ?? 'Rapport'}</h1>
            <p>{page?.question}</p>
          </div>
          {siblings.length > 1 && (
            <nav aria-label={`Pages ${page.menu}`} className="siblings">
              {siblings.map((p) => (
                <Link key={p.slug} to={`/rapport/${p.slug}`} navigate={navigate} aria-current={p === page ? 'page' : undefined} {...pointAt(p)}>
                  {p.title}
                </Link>
              ))}
            </nav>
          )}
          <button type="button" className="fullscreen" disabled={!report} onClick={() => report.fullscreen()}>
            Plein écran
          </button>
        </div>

        <div className="stage-scroll">
          <div className="stage" aria-busy={busy}>
            {session?.embedUrl && !notice && <SecureReport embedUrl={session.embedUrl} page={page} next={next} onReady={setReport} />}
            {session && !session.embedUrl && !notice && <Report pageName={page.name} onPage={openPage} onReady={setReport} onProblem={setProblem} />}
            {busy && (
              <div className="cover loading" role="status">
                <Pill paused={reducedMotion()} scene={Math.max(0, MENUS.indexOf(page?.menu))} className="field" />
                <p>Ouverture du rapport</p>
              </div>
            )}
            {notice && <div className="cover notice">{notice}</div>}
          </div>
        </div>

        {page && (
          <section className="about">
            <h2>Objectif de la page</h2>
            <Goal page={page} navigate={navigate} detailed />
          </section>
        )}
      </main>
    </div>
  );
}

function noticeFor({ session, problem, signedIn, page, denied, home, navigate, slug, retry }) {
  if (problem === 'offline' || problem === 'powerbi_unavailable') {
    return (
      <>
        <h2>Le rapport ne répond pas</h2>
        <p>
          {problem === 'offline'
            ? 'Le site n’arrive pas à joindre son serveur. Vérifiez votre connexion, puis réessayez.'
            : 'Power BI n’a pas pu ouvrir le rapport. Réessayez dans un instant.'}
        </p>
        <button type="button" className="button" onClick={retry}>
          Réessayer
        </button>
      </>
    );
  }
  if (!session) return null;
  if (!session.configured) {
    return (
      <>
        <h2>Le rapport n’est pas encore relié</h2>
        {session.missing.length ? (
          <>
            <p>Le vrai rapport Power BI s’affichera ici dès que le serveur aura ces réglages :</p>
            <ul>
              {session.missing.map((key) => (
                <li key={key}>
                  <code>{key}</code>
                </li>
              ))}
            </ul>
            <p>La marche à suivre est dans README.md.</p>
          </>
        ) : (
          <p>L’administrateur du site doit terminer la connexion à Power BI.</p>
        )}
      </>
    );
  }
  if (!signedIn && session.signIn === 'password') {
    return (
      <>
        <h2>Connectez-vous pour ouvrir le rapport</h2>
        <p>Vous verrez les pages prévues pour votre rôle. Power BI peut ensuite demander votre compte Microsoft.</p>
        <SignIn onDone={retry} />
      </>
    );
  }
  if (!signedIn) {
    const failed = new URLSearchParams(location.search).has('connexion');
    return (
      <>
        <h2>{failed ? 'La connexion n’a pas abouti' : 'Connectez-vous pour ouvrir le rapport'}</h2>
        <p>Utilisez le compte Microsoft de votre organisation. Vous verrez les pages prévues pour votre rôle.</p>
        <a className="button" href={`/auth/login?page=${encodeURIComponent(slug)}`}>
          Se connecter avec Microsoft
        </a>
      </>
    );
  }
  if (denied) {
    return (
      <>
        <h2>Cette page n’est pas prévue pour votre rôle</h2>
        <p>Elle fait partie du domaine {denied.menu}. Pour y accéder, adressez-vous à l’administrateur du site.</p>
        <Link to={`/rapport/${home.slug}`} navigate={navigate} className="button">
          Ouvrir {home.title}
        </Link>
      </>
    );
  }
  if (!page || problem === 'no_access') {
    return (
      <>
        <h2>Ce compte n’a pas accès au rapport</h2>
        <p>Demandez à l’administrateur du site d’ajouter votre adresse, ou connectez-vous avec un autre compte.</p>
      </>
    );
  }
  return null;
}
