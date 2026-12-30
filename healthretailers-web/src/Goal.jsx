import { PAGES } from '../shared/pages.js';
import { Link } from './App.jsx';
import { GOALS, MODELS } from './goals.js';

export const ModelFacts = ({ model }) => (
  <dl className="model-facts">
    <dt>Méthode</dt>
    <dd>{model.method}</dd>
    <dt>Données lues</dt>
    <dd>{model.reads}</dd>
    <dt>Limite</dt>
    <dd>{model.limit}</dd>
  </dl>
);

/** What a report page is for: objective, questions, indicators and, where one exists, the machine learning goal (`detailed`: with its method). */
export default function Goal({ page, navigate, detailed = false }) {
  const { aim, questions, shows, limit } = GOALS[page.slug];
  const model = MODELS.find((m) => m.menu === page.menu);
  return (
    <div className="goal">
      <p className="aim">{aim}</p>
      <div className="facts">
        <div>
          <h3>Questions</h3>
          <ul>{questions.map((q) => <li key={q}>{q}</li>)}</ul>
        </div>
        <div>
          <h3>À lire dans la page</h3>
          <ul>{shows.map((s) => <li key={s}>{s}</li>)}</ul>
        </div>
      </div>
      {model && (
        <div className="model">
          <h3>Objectif machine learning</h3>
          <p>
            {model.aim}{' '}
            {model.page !== page.slug && (
              <Link to={`/rapport/${model.page}`} navigate={navigate}>
                Voir la page {PAGES.find((p) => p.slug === model.page).title}
              </Link>
            )}
          </p>
          {detailed && <ModelFacts model={model} />}
        </div>
      )}
      {limit && <p className="limit">{limit}</p>}
    </div>
  );
}
