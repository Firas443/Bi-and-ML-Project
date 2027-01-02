import { useEffect, useRef, useState } from 'react';
import { PAGES } from '../shared/pages.js';
import { Link } from './App.jsx';
import { reducedMotion } from './scenes.js';
import { ModelFacts } from './Goal.jsx';
import { MODELS } from './goals.js';
import ModelMotion from './ModelMotion.jsx';
import MONTHS from './months.json';

const NAMES = { 10: 'Octobre', 11: 'Novembre', 12: 'Décembre', 1: 'Janvier', 2: 'Février', 3: 'Mars', 4: 'Avril' };
const FAMILIES = {
  TOILETTE: 'Toilette',
  'COMPLEMENTS ALIMENTAIRES': 'Compléments alimentaires',
  ACCESSOIRE: 'Accessoire',
  ANIMALERIE: 'Animalerie',
  AUTRES: 'Autres',
  'NON CLASSE': 'Non classé',
  'NON RENSEIGNE': 'Non renseigné',
};
const WEEKS = [
  ['s3', 'Il y a 3 semaines'],
  ['s2', 'Il y a 2 semaines'],
  ['s1', 'Semaine dernière'],
  ['s0', 'Cette semaine'],
];
const TOP = 1000;
const EFFECTS = [
  ['sales', 'Ventes récentes'],
  ['calendar', 'Calendrier'],
  ['weather', 'Météo'],
  ['epidemics', 'Épidémies'],
  ['discount', 'Remise'],
];
const whole = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });
const percent = new Intl.NumberFormat('fr-FR', { style: 'percent', maximumFractionDigits: 1, signDisplay: 'exceptZero' });

const weatherOf = (month) => {
  const m = MONTHS.find((entry) => entry.month === month);
  return { month, temperature: m.w_temp_mean, rain: m.w_rain_mm, sun: m.w_sunshine_h, flu: m.e_flu, gastro: m.e_diarrhoea };
};

/** Asks the server again after each change, and drops the answers that arrive too late. */
function usePrediction(model, input, beat) {
  const [state, setState] = useState({});
  const body = JSON.stringify(input);
  useEffect(() => {
    const stop = new AbortController();
    const wait = setTimeout(async () => {
      try {
        const res = await fetch(`/api/predictions/${model}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body, signal: stop.signal });
        if (!res.ok) throw new Error(res.status);
        setState({ result: await res.json() });
        beat.current += 1;
      } catch {
        if (!stop.signal.aborted) setState({ failed: true });
      }
    }, 60);
    return () => {
      clearTimeout(wait);
      stop.abort();
    };
  }, [model, body, beat]);
  return state;
}

/** The number runs to its new value. */
function useRunning(target) {
  const [shown, setShown] = useState(target);
  const from = useRef(target);
  useEffect(() => {
    if (reducedMotion()) return setShown((from.current = target));
    const [start, origin] = [performance.now(), from.current];
    let frame = requestAnimationFrame(function step(now) {
      const t = Math.min(1, Math.max(0, now - start) / 450);
      setShown((from.current = origin + (target - origin) * (1 - (1 - t) ** 3)));
      if (t < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [target]);
  return shown;
}

/** `steps`: the values to stop on, for a scale that runs from 1 to 1 000. */
function Slider({ label, unit = '', value, onChange, steps, min = 0, max = steps && steps.length - 1, step = 1 }) {
  const position = steps ? steps.indexOf(value) : value;
  const text = `${whole.format(value)}${unit && ` ${unit}`}`;
  return (
    <label className="slider">
      <span>{label}</span>
      <output>{text}</output>
      <input
        type="range"
        {...{ min, max, step }}
        value={position}
        aria-valuetext={text}
        style={{ '--at': (position - min) / (max - min) }}
        onChange={(e) => onChange(steps ? steps[e.target.value] : Number(e.target.value))}
      />
    </label>
  );
}

const Choices = ({ legend, options, isOn, onPick }) => (
  <fieldset className="choices">
    <legend>{legend}</legend>
    {options.map(([value, label]) => (
      <button key={label} type="button" aria-pressed={isOn(value)} onClick={() => onPick(value)}>
        {label}
      </button>
    ))}
  </fieldset>
);

const Families = ({ value, onChange }) => (
  <label className="pick">
    <span>Famille de produits</span>
    <select value={value} onChange={(e) => onChange(e.target.value)}>
      {Object.entries(FAMILIES).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
    </select>
  </label>
);

const Failed = () => <p className="lab-wait" role="alert">La prédiction n’a pas pu être calculée. Rechargez la page pour réessayer.</p>;

function Demand({ beat }) {
  const [input, setInput] = useState({ group: 'TOILETTE', holiday: 0, discount: 10, s3: 420, s2: 460, s1: 510, s0: 640, ...weatherOf(1) });
  const set = (name) => (value) => setInput((now) => ({ ...now, [name]: value }));
  const { result, failed } = usePrediction('demande', input, beat);
  const units = useRunning(result?.units ?? 0);
  const change = result && input.s0 > 0 ? result.units / input.s0 - 1 : null;
  const widest = result ? Math.max(0.1, ...Object.values(result.effects).map(Math.abs)) : 1;

  return (
    <div className="lab-grid">
      <div className="lab-inputs">
        <Families value={input.group} onChange={set('group')} />
        <Choices
          legend="Période (remplit la météo et les épidémies du mois)"
          options={MONTHS.map(({ month }) => [month, NAMES[month]])}
          isOn={(month) => month === input.month}
          onPick={(month) => setInput((now) => ({ ...now, ...weatherOf(month) }))}
        />
        <div className="sliders">
          <Slider label="Température moyenne" unit="°C" min={1} max={13} value={input.temperature} onChange={set('temperature')} />
          <Slider label="Pluie dans la semaine" unit="mm" max={41} value={input.rain} onChange={set('rain')} />
          <Slider label="Soleil dans la semaine" unit="h" min={4} max={84} value={input.sun} onChange={set('sun')} />
          <Slider label="Remise moyenne" unit="%" max={30} value={input.discount} onChange={set('discount')} />
          <Slider label="Grippe, cas pour 100 000 habitants" min={53} max={522} value={input.flu} onChange={set('flu')} />
          <Slider label="Gastro, cas pour 100 000 habitants" min={45} max={117} value={input.gastro} onChange={set('gastro')} />
        </div>
        <Choices
          legend="Jour férié la semaine prochaine"
          options={[[0, 'Non'], [1, 'Oui']]}
          isOn={(value) => value === input.holiday}
          onPick={set('holiday')}
        />
      </div>

      <div className="lab-result">
        {failed ? <Failed /> : (
          <div className="lab-answer">
            <p>Ventes prévues la semaine prochaine</p>
            <p className="lab-number">{whole.format(units)} <small>unités</small></p>
            <p>{change === null ? ' ' : `${percent.format(change)} par rapport à cette semaine`}</p>
          </div>
        )}
        <div className="weeks" role="group" aria-label="Quantités vendues par semaine">
          {WEEKS.map(([name, label]) => (
            <label key={name}>
              <output>{whole.format(input[name])}</output>
              <input
                type="range"
                max={TOP}
                step="10"
                value={input[name]}
                style={{ '--at': input[name] / TOP }}
                onChange={(e) => set(name)(Number(e.target.value))}
              />
              <span>{label}</span>
            </label>
          ))}
          <div className="next">
            <output>{result ? whole.format(units) : ''}</output>
            <i style={{ '--at': Math.min(1, units / TOP) }} />
            <span>Semaine prochaine</span>
          </div>
        </div>
        <p className="lab-hint">Glissez les quatre barres pour saisir vos ventes. Les valeurs de départ sont un exemple.</p>
        {result && (
          <>
            <h4>Ce qui joue sur cette prévision</h4>
            <dl className="effects">
              {EFFECTS.map(([name, label]) => (
                <div key={name} style={{ '--by': result.effects[name] / widest }}>
                  <dt>{label}</dt>
                  <dd>{percent.format(result.effects[name])}</dd>
                </div>
              ))}
            </dl>
            <p className="lab-hint">
              Effet comparé à une semaine moyenne. Sur {result.testWeeks} semaines de test, le modèle prévoit correctement{' '}
              {whole.format(result.accuracy * 100)} % du volume vendu, contre {whole.format(result.naive * 100)} % en
              reprenant la semaine en cours. La météo et les épidémies sont encore à l’essai : leur effet est faible.
            </p>
          </>
        )}
      </div>
    </div>
  );
}

const COUNTS = [1, 2, 3, 5, 10, 20, 50, 100, 200, 500, 1000];
const BASKETS = [30, 50, 70, 100, 130, 200, 300, 500, 800, 1500, 3000];
const PROFILES = {
  Laboratoire: { type: 'laboratoire', recency: 60, tenure: 110, orders: 2, basket: 70, products: 3, discount: 20, margin: 16 },
  'Particulier fidèle': { type: 'particulier', recency: 65, tenure: 195, orders: 5, basket: 130, products: 10, discount: 19, margin: 16 },
  'Nouveau, gros panier': { type: 'particulier', recency: 15, tenure: 50, orders: 1, basket: 500, products: 10, discount: 13, margin: 13 },
  'Un seul achat ancien': { type: 'particulier', recency: 170, tenure: 170, orders: 1, basket: 130, products: 2, discount: 17, margin: 33 },
};

function Customer({ beat }) {
  const [input, setInput] = useState(PROFILES.Laboratoire);
  const set = (name) => (value) => setInput((now) => ({ ...now, [name]: value }));
  const { result, failed } = usePrediction('segments', input, beat);
  const best = result?.segments[0];

  return (
    <div className="lab-grid">
      <div className="lab-inputs">
        <Choices
          legend="Partir d’un exemple"
          options={Object.keys(PROFILES).map((name) => [name, name])}
          isOn={(name) => PROFILES[name] === input}
          onPick={(name) => setInput(PROFILES[name])}
        />
        <Choices
          legend="Type de client"
          options={[['particulier', 'Particulier'], ['laboratoire', 'Laboratoire'], ['inconnu', 'Non renseigné']]}
          isOn={(type) => type === input.type}
          onPick={set('type')}
        />
        <div className="sliders">
          <Slider label="Dernier achat il y a" unit="jours" max={180} value={input.recency}
            onChange={(recency) => setInput((now) => ({ ...now, recency, tenure: Math.max(now.tenure, recency) }))} />
          <Slider label="Premier achat il y a" unit="jours" min={1} max={210} value={input.tenure}
            onChange={(tenure) => setInput((now) => ({ ...now, tenure, recency: Math.min(now.recency, tenure) }))} />
          <Slider label="Nombre d’achats" steps={COUNTS} value={input.orders} onChange={set('orders')} />
          <Slider label="Panier moyen HT" unit="€" steps={BASKETS} value={input.basket} onChange={set('basket')} />
          <Slider label="Produits différents" steps={COUNTS} value={input.products} onChange={set('products')} />
          <Slider label="Remise moyenne" unit="%" max={25} value={input.discount} onChange={set('discount')} />
          <Slider label="Taux de marge" unit="%" min={4} max={55} value={input.margin} onChange={set('margin')} />
        </div>
      </div>

      <div className="lab-result">
        {failed && <Failed />}
        {best && (
          <>
            <div className="lab-answer" key={best.name}>
              <p>Ce client ressemble au segment</p>
              <p className="lab-number lab-name">{best.name}</p>
              <p>{best.action}</p>
            </div>
            <h4>Proximité avec chaque segment</h4>
            <ol className="near">
              {[...result.segments].sort((a, b) => a.name.localeCompare(b.name)).map(({ name, closeness }) => (
                <li key={name} className={name === best.name ? 'on' : undefined} style={{ '--at': closeness }}>{name}</li>
              ))}
            </ol>
            <p className="lab-hint">
              Plus la barre est longue, plus le client est proche du centre du segment. Deux barres voisines : le client est
              entre deux segments.
            </p>
          </>
        )}
      </div>
    </div>
  );
}

const AMOUNTS = [-2000, -500, -200, -100, -50, -20, 5, 10, 20, 45, 70, 100, 150, 200, 300, 500, 1000, 2000, 5000];
const GAPS = [0, 1, 2, 5, 10, 20, 40, 60, 120, 240, 480, 900, 1440, 2880];
const USUAL = { till: '1', amount: 45, hour: 11, weekday: 1, month: 1, minutes: 5, recent: 6, today: 18, cancels: 1, walkIn: 1 };
const OPERATIONS = {
  'Vente courante': USUAL,
  'Gros montant': { ...USUAL, amount: 2000 },
  'Remboursement': { ...USUAL, amount: -200 },
  'En pleine nuit': { ...USUAL, amount: 500, hour: 0, minutes: 480, recent: 0, today: 0 },
};
const DAYS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];
const REASONS = [
  ['amount', 'Montant'],
  ['moment', 'Moment'],
  ['pace', 'Rythme de la caisse'],
  ['cancels', 'Annulations passées'],
  ['customer', 'Type de client'],
];
const sway = (by) => (Math.abs(by) < 0.005 ? 'sans effet' : by > 0 ? 'plus inhabituel' : 'plus ordinaire');

/** Answer of an anomaly model; `what` and `many` name the thing judged. */
function Verdict({ result, what, many, reasons, children }) {
  const widest = Math.max(0.03, ...Object.values(result.effects).map(Math.abs));
  return (
    <>
      <div className="lab-answer" key={String(result.check)}>
        <p>{what} est</p>
        <p className="lab-number lab-name">{result.check ? 'À vérifier' : 'Ordinaire'}</p>
        <p>Plus inhabituelle que {result.rank} % des {many} passées</p>
      </div>
      <div className={result.check ? 'gauge on' : 'gauge'} style={{ '--at': result.place, '--limit': result.limit }} aria-hidden="true">
        <i />
        <span>Ordinaire</span>
        <span>À vérifier</span>
      </div>
      {children}
      <h4>Ce qui joue sur ce résultat</h4>
      <dl className="effects sway">
        {reasons.map(([name, label]) => (
          <div key={name} style={{ '--by': result.effects[name] / widest }}>
            <dt>{label}</dt>
            <dd>{sway(result.effects[name])}</dd>
          </div>
        ))}
      </dl>
      <p className="lab-hint">
        Effet comparé à une situation habituelle. Sur la période de test, le modèle signale{' '}
        {percent.format(result.alerts).replace('+', '')} des {many}. Aucune anomalie confirmée n’existe dans les données : sa
        précision ne peut donc pas être mesurée.
      </p>
    </>
  );
}

function Cash({ beat }) {
  const [input, setInput] = useState(USUAL);
  const set = (name) => (value) => setInput((now) => ({ ...now, [name]: value }));
  const { result, failed } = usePrediction('caisse', input, beat);

  return (
    <div className="lab-grid">
      <div className="lab-inputs">
        <Choices
          legend="Partir d’un exemple"
          options={Object.keys(OPERATIONS).map((name) => [name, name])}
          isOn={(name) => OPERATIONS[name] === input}
          onPick={(name) => setInput(OPERATIONS[name])}
        />
        <Choices legend="Caisse" options={[['1', 'Caisse 1'], ['2', 'Caisse 2']]} isOn={(till) => till === input.till} onPick={set('till')} />
        <Choices legend="Jour" options={DAYS.map((name, day) => [day, name])} isOn={(day) => day === input.weekday} onPick={set('weekday')} />
        {/* The model was fitted on operations from October to March. */}
        <Choices
          legend="Mois"
          options={MONTHS.filter(({ month }) => month !== 4).map(({ month }) => [month, NAMES[month]])}
          isOn={(month) => month === input.month}
          onPick={set('month')}
        />
        <Choices legend="Client" options={[[1, 'De passage'], [0, 'Identifié']]} isOn={(walkIn) => walkIn === input.walkIn} onPick={set('walkIn')} />
        <div className="sliders">
          <Slider label="Montant (négatif : sortie)" unit="€" steps={AMOUNTS} value={input.amount} onChange={set('amount')} />
          <Slider label="Heure" unit="h" max={23} value={input.hour} onChange={set('hour')} />
          {/* The three measures of pace describe the same day, so they move together. */}
          <Slider label="Opération précédente il y a" unit="min" steps={GAPS} value={input.minutes}
            onChange={(minutes) => setInput((now) => {
              const recent = minutes > 60 ? 0 : Math.max(1, now.recent);
              return { ...now, minutes, recent, today: Math.max(now.today, recent) };
            })} />
          <Slider label="Opérations dans l’heure" max={28} value={input.recent}
            onChange={(recent) => setInput((now) => ({
              ...now, recent, today: Math.max(now.today, recent), minutes: recent ? Math.min(now.minutes, 60) : Math.max(now.minutes, 120),
            }))} />
          <Slider label="Opérations depuis le matin" max={170} value={input.today}
            onChange={(today) => setInput((now) => {
              const recent = Math.min(now.recent, today);
              return { ...now, today, recent, minutes: recent ? now.minutes : Math.max(now.minutes, 120) };
            })} />
          <Slider label="Annulations passées du caissier" unit="%" max={5} value={input.cancels} onChange={set('cancels')} />
        </div>
      </div>

      <div className="lab-result">
        {failed && <Failed />}
        {result && <Verdict result={result} what="Cette opération" many="opérations" reasons={REASONS} />}
      </div>
    </div>
  );
}

const PRICES = [1, 2, 5, 10, 15, 20, 30, 50, 75, 100, 150, 200, 300, 450];
const QUANTITIES = [1, 2, 3, 5, 10, 20, 50, 100];
const SALE = { seller: '1', channel: 'counter', family: 'TOILETTE', price: 30, usualPrice: 30, cost: 20, discount: 20, quantity: 1, lines: 3, hour: 11, weekday: 1 };
const SALES = {
  'Vente courante': SALE,
  'Forte remise': { ...SALE, discount: 60 },
  'Grosse quantité': { ...SALE, quantity: 50 },
  'Plusieurs écarts': { ...SALE, channel: 'delivery_note', discount: 60, quantity: 50 },
};
const SALE_REASONS = [
  ['discount', 'Remise'],
  ['price', 'Prix et coût'],
  ['quantity', 'Quantité'],
  ['document', 'Document'],
  ['family', 'Famille'],
  ['seller', 'Vendeur'],
  ['moment', 'Moment'],
];
const RULES = [
  ['discount', 'Remise de plus de 50 %'],
  ['cost', 'Vente sous le coût d’achat'],
  ['quantity', 'Quantité atypique'],
];

function Sale({ beat }) {
  const [input, setInput] = useState(SALE);
  const set = (name) => (value) => setInput((now) => ({ ...now, [name]: value }));
  const { result, failed } = usePrediction('ventes', input, beat);

  return (
    <div className="lab-grid">
      <div className="lab-inputs">
        <Choices
          legend="Partir d’un exemple"
          options={Object.keys(SALES).map((name) => [name, name])}
          isOn={(name) => SALES[name] === input}
          onPick={(name) => setInput(SALES[name])}
        />
        <Families value={input.family} onChange={set('family')} />
        <Choices
          legend="Document"
          options={[['counter', 'Vente au comptoir'], ['delivery_note', 'Bon de livraison'], ['invoice', 'Facture']]}
          isOn={(channel) => channel === input.channel}
          onPick={set('channel')}
        />
        <Choices legend="Vendeur" options={['1', '2', '3'].map((id) => [id, `Vendeur ${id}`])} isOn={(id) => id === input.seller} onPick={set('seller')} />
        <Choices legend="Jour" options={DAYS.map((name, day) => [day, name])} isOn={(day) => day === input.weekday} onPick={set('weekday')} />
        <div className="sliders">
          <Slider label="Prix de vente HT" unit="€" steps={PRICES} value={input.price} onChange={set('price')} />
          <Slider label="Prix habituel HT" unit="€" steps={PRICES} value={input.usualPrice} onChange={set('usualPrice')} />
          <Slider label="Coût d’achat HT" unit="€" steps={PRICES} value={input.cost} onChange={set('cost')} />
          <Slider label="Remise" unit="%" max={100} value={input.discount} onChange={set('discount')} />
          <Slider label="Quantité" steps={QUANTITIES} value={input.quantity} onChange={set('quantity')} />
          <Slider label="Lignes du document" min={1} max={80} value={input.lines} onChange={set('lines')} />
          <Slider label="Heure" unit="h" max={23} value={input.hour} onChange={set('hour')} />
        </div>
      </div>

      <div className="lab-result">
        {failed && <Failed />}
        {result && (
          <Verdict result={result} what="Cette vente" many="ventes" reasons={SALE_REASONS}>
            <h4>Règles métier, vérifiées à part</h4>
            <ul className="rules">
              {RULES.map(([name, label]) => (
                <li key={name} className={result.rules[name] ? 'on' : undefined}>
                  {label} : {result.rules[name] ? 'oui' : 'non'}
                </li>
              ))}
            </ul>
            <p className="lab-hint">
              Le modèle ne connaît pas ces règles. Il réagit surtout aux situations rares, comme un type de document peu
              utilisé : une seule règle dépassée ne suffit pas toujours à l’alerter.
            </p>
          </Verdict>
        )}
      </div>
    </div>
  );
}

const LIVE = { 'stock-previsions': Demand, 'clients-detail': Customer, 'tresorerie-detail': Cash, commercial: Sale };

export default function Lab({ navigate, paused }) {
  const [model, setModel] = useState(MODELS[0]);
  const beat = useRef(0);
  const Live = LIVE[model.page];
  return (
    <div className="lab">
      <div className="models-intro">
        <div>
          <h2>Ce que le machine learning ajoute</h2>
          <p>
            Les tableaux de bord décrivent ce qui s’est passé. Quatre modèles les complètent. Choisissez une situation :
            le modèle répond aussitôt. Ses résultats aident à décider, la vérification reste humaine.
          </p>
        </div>
        <ModelMotion page={model.page} beat={beat} paused={paused} />
      </div>
      <div className="lab-tabs" role="group" aria-label="Choisir un modèle">
        {MODELS.map((tab) => (
          <button key={tab.page} type="button" aria-pressed={tab === model} onClick={() => setModel(tab)}>
            {tab.title}
          </button>
        ))}
      </div>
      <p className="lab-aim">{model.aim}</p>
      <Live beat={beat} />
      <article>
        <ModelFacts model={model} />
        <Link to={`/rapport/${model.page}`} navigate={navigate}>
          Voir les résultats dans le rapport, page {PAGES.find((p) => p.slug === model.page).title}
        </Link>
      </article>
    </div>
  );
}
