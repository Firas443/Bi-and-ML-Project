import { useEffect, useRef, useState } from 'react';
import { MENUS, PAGES } from '../shared/pages.js';
import Access from './Access.jsx';
import { Link } from './App.jsx';
import Brand from './Brand.jsx';
import Goal from './Goal.jsx';
import Home from './Home.jsx';
import Icon from './Icon.jsx';
import Lab from './Lab.jsx';
import Method from './Method.jsx';
import Pill from './Pill.jsx';
import { reducedMotion } from './scenes.js';

const CHAPTERS = MENUS.map((menu) => ({ menu, pages: PAGES.filter((p) => p.menu === menu) }));

const SECTIONS = [
  ['accueil', 'home', 'Accueil'],
  ['tableaux', 'chart', 'Tableaux de bord'],
  ['modeles', 'brain', 'Machine learning'],
  ['methode', 'data', 'Méthode'],
  ['decideurs', 'bulb', 'Décideurs'],
];

export default function Landing({ navigate }) {
  const [paused, setPaused] = useState(reducedMotion);
  const [section, setSection] = useState('accueil');
  const story = useRef(null);
  useEffect(() => {
    document.title = 'HealthRetail Intelligence';
  }, []);

  // Follows the section a third of the way down the screen.
  useEffect(() => {
    const sight = new IntersectionObserver((entries) => entries.forEach((e) => e.isIntersecting && setSection(e.target.id)), {
      rootMargin: '-30% 0px -70% 0px',
    });
    for (const [id] of SECTIONS) sight.observe(document.getElementById(id));
    return () => sight.disconnect();
  }, []);

  return (
    <div className={paused ? 'landing paused' : 'landing'}>
      <aside className="side">
        <a href="#accueil" className="side-brand" aria-label="HealthRetail Intelligence, haut de page">
          <Brand />
        </a>
        <nav aria-label="Sections">
          {SECTIONS.map(([id, icon, label]) => (
            <a key={id} href={`#${id}`} aria-current={id === section ? 'true' : undefined}>
              <Icon name={icon} />
              {label}
            </a>
          ))}
        </nav>
        <p className="side-card">
          Des données plus claires, de meilleures décisions.
          <img src="/art/leaf.webp" alt="" />
        </p>
        <button type="button" className="pause" onClick={() => setPaused(!paused)}>
          <Icon name={paused ? 'play' : 'pause'} />
          {paused ? 'Lancer l’animation' : 'Arrêter l’animation'}
        </button>
      </aside>

      <main>
        <Home navigate={navigate} paused={paused} />

        <div className="story" id="tableaux" ref={story}>
          <div className="scene">
            <Pill paused={paused} story={story} className="field" />
            <div className="rail" />
          </div>

          {CHAPTERS.map(({ menu, pages }) => (
            <section key={menu} className="screen chapter">
              <div className="words">
                <h2>{menu}</h2>
                <Goal page={pages[0]} navigate={navigate} />
                <ul className="links">
                  {pages.map((page, i) => (
                    <li key={page.slug}>
                      <Link to={`/rapport/${page.slug}`} navigate={navigate}>
                        {i ? page.title : `Ouvrir la page ${menu}`}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          ))}
        </div>

        <div className="contents">
          <section className="models" id="modeles">
            <Lab navigate={navigate} paused={paused} />
          </section>

          <Method paused={paused} />

          <section className="access" id="decideurs">
            <div className="access-intro">
              <div>
                <h2>Un accès par rôle</h2>
                <p>
                  Vous vous connectez avec votre compte Microsoft. Power BI filtre les données selon votre rôle, et rien
                  n’est consultable sans connexion.
                </p>
              </div>
              <Link to="/rapport" navigate={navigate} className="button">
                Ouvrir le rapport
              </Link>
            </div>
            <Access paused={paused} />
          </section>
          <footer>
            <Brand />
            <p>Business Intelligence et machine learning pour le drugstore</p>
          </footer>
        </div>
      </main>
    </div>
  );
}
