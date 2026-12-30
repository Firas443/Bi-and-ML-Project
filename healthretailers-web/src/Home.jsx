import { useEffect, useRef } from 'react';
import { MENUS, PAGES, ROLES } from '../shared/pages.js';
import { Link } from './App.jsx';
import Aura from './Aura.jsx';
import { MODELS } from './goals.js';
import Icon from './Icon.jsx';

// Facts about the report itself: nothing here comes from the business data.
const FACTS = [
  ['chart', MENUS.length, 'tableaux de bord'],
  ['pages', PAGES.length, 'pages de rapport'],
  ['brain', MODELS.length, 'modèles de machine learning'],
  ['people', Object.keys(ROLES).length - 1, 'décideurs, chacun avec son accès'],
];

/** Tiles lean towards the pointer and carry a soft light under it. */
function lean(event) {
  const tile = event.target.closest('.tile');
  if (!tile || event.pointerType === 'touch') return;
  const box = tile.getBoundingClientRect();
  const x = (event.clientX - box.left) / box.width;
  const y = (event.clientY - box.top) / box.height;
  tile.style.setProperty('--x', x);
  tile.style.setProperty('--y', y);
}

function Count({ to, paused }) {
  const node = useRef(null);
  useEffect(() => {
    if (paused) return undefined;
    let frame;
    const start = performance.now() + 700;
    const step = (now) => {
      const t = Math.min(1, Math.max(0, (now - start) / 1100));
      node.current.textContent = Math.round(to * (1 - (1 - t) ** 3));
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(frame);
      if (node.current) node.current.textContent = to;
    };
  }, [to, paused]);
  return <strong ref={node}>{to}</strong>;
}

const Tile = ({ name, art, icon, title, children }) => (
  <article className={`tile ${name}`}>
    {art && <img src={`/art/${art}.webp`} alt="" />}
    <div className="tile-text">
      <h2>
        {icon && <Icon name={icon} />}
        {title}
      </h2>
      {children}
    </div>
  </article>
);

export default function Home({ navigate, paused }) {
  return (
    <section className="home" id="accueil" onPointerMove={paused ? undefined : lean}>
      <header className="hero">
        <div className="hero-art">
          <img src="/art/hero.webp" alt="" />
          <span className="sweep" />
          <Aura paused={paused} />
        </div>
        <div className="hero-text">
          <p className="pill">Pilotage décisionnel du drugstore</p>
          <h1>
            <span>HealthRetail</span> <span>Intelligence</span>
          </h1>
          <p className="lead">Les données du drugstore, transformées en décisions.</p>
          <div className="actions">
            <Link to="/rapport" navigate={navigate} className="button">
              Ouvrir le rapport
            </Link>
            <a href="#tableaux" className="button ghost">
              Voir les objectifs
            </a>
            <a href="#methode" className="button ghost">
              En savoir plus
            </a>
          </div>
        </div>
        <p className="slogan">
          Une meilleure santé.
          <br />
          Ensemble.
          <svg viewBox="0 0 120 20" aria-hidden="true">
            <path pathLength="1" d="M3 17C35 6 75 3 117 4" />
          </svg>
        </p>
      </header>

      <dl className="strip">
        {FACTS.map(([icon, value, label]) => (
          <div key={label}>
            <Icon name={icon} />
            <dt>{label}</dt>
            <dd>
              <Count to={value} paused={paused} />
            </dd>
          </div>
        ))}
        <svg className="beat" viewBox="0 0 240 60" preserveAspectRatio="none" aria-hidden="true">
          <path pathLength="1" d="M0 36h62l8-9 8 9h18l7 7 11-37 12 49 8-19h24l9-11 10 11h63" />
        </svg>
      </dl>

      <div className="tiles">
        <Tile name="t-bi" art="dashboard" icon="chart" title="Business Intelligence">
          <p>Suivez l’activité dans les tableaux de bord Power BI interactifs.</p>
          <a className="button" href="#tableaux">
            Voir les tableaux
          </a>
          <p className="powered">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <rect x="13" y="2" width="8" height="20" rx="1.500" fill="#e6ad10" />
              <rect x="8" y="7" width="8" height="15" rx="1.500" fill="#f2c811" />
              <rect x="3" y="12" width="8" height="10" rx="1.500" fill="#f9dc5c" />
            </svg>
            Avec Microsoft Power BI
          </p>
          <span className="badge">Rapport interactif</span>
        </Tile>
        <Tile name="t-ml" art="brain" icon="brain" title="Machine learning">
          <p>Prévoir, repérer, regrouper : quatre modèles au service du métier.</p>
          <a className="button" href="#modeles">
            Voir les modèles
          </a>
          {/* Signals travelling along the network drawn in the picture; same coordinates as the image. */}
          <svg className="signals" viewBox="0 0 638 363" preserveAspectRatio="xMaxYMid slice" aria-hidden="true">
            <path pathLength="1" d="M238 330 311 279 356 236 440 205 516 116" />
            <path pathLength="1" d="M344 352 417 302 505 262 554 228 568 160" />
            <path pathLength="1" d="M311 279 417 302 554 228 590 120" />
          </svg>
        </Tile>
        <Tile name="t-help" art="growth" icon="bulb" title="Aide à la décision">
          <p>Des constats aux actions, pour chaque décideur.</p>
          <a className="button" href="#decideurs">
            Voir les accès
          </a>
        </Tile>
        <Tile name="t-about" art="pharmacist" icon="info" title="Le projet">
          <p>
            Ventes, clients, stock, achats et trésorerie du drugstore, réunis dans un seul rapport et complétés par le
            machine learning.
          </p>
          <a className="button" href="#methode">
            Voir la méthode
          </a>
        </Tile>
        <Tile name="t-keys" art="waves" icon="star" title="Points clés">
          <ul>
            {['Rapport Power BI natif', 'Machine learning intégré', 'Une vue par décideur', 'Connexion Microsoft'].map((key) => (
              <li key={key}>
                <Icon name="check" />
                {key}
              </li>
            ))}
          </ul>
        </Tile>
        <Tile name="t-start" art="capsule" title="Explorez tout le potentiel de vos données">
          <p>Analyses, prévisions et actions, au même endroit.</p>
          <Link className="button light" to="/rapport" navigate={navigate}>
            Commencer
          </Link>
          <span className="orbit" />
          <span className="orbit second" />
        </Tile>
      </div>
    </section>
  );
}
