import { useEffect, useRef, useState } from 'react';
import { MENUS, ROLES } from '../shared/pages.js';
import Motion from './Motion.jsx';

export const AUDIENCE = {
  Direction: 'Direction générale',
  Commercial: 'Responsable commercial',
  Client: 'Responsable relation client',
  Stock: 'Responsable approvisionnement et stock',
  Achats: 'Responsable achats',
  Finance: 'Responsable financier et caisse',
};
const NAMES = Object.keys(AUDIENCE);

/** Which pages each role opens. The roles take turns until the visitor points at one. */
export default function Access({ paused }) {
  const [role, setRole] = useState(NAMES[0]);
  const [taken, setTaken] = useState(false);
  const grown = useRef({});
  useEffect(() => {
    if (paused || taken) return;
    const turn = setInterval(() => setRole((now) => NAMES[(NAMES.indexOf(now) + 1) % NAMES.length]), 3400);
    return () => clearInterval(turn);
  }, [paused, taken]);
  const pick = (name) => {
    setTaken(true);
    setRole(name);
  };

  const draw = (ctx, w, h, time, passed) => {
    NAMES.forEach((name, i) => {
      ROLES[name].forEach((menu, k) => {
        const id = name + menu;
        const goal = name === role ? 1 : 0;
        const now = grown.current[id] ?? 0;
        const next = now + (goal - now) * (1 - Math.exp(-passed * (goal ? 2.6 : 5)));
        grown.current[id] = next;
        const [y1, y2] = [((i + 0.5) / NAMES.length) * h, ((MENUS.indexOf(menu) + 0.5) / MENUS.length) * h];
        const point = (t) => {
          const s = 1 - t;
          return [w * (1.5 * s * s * t + 1.5 * s * t * t + t ** 3), y1 * (s ** 3 + 3 * s * s * t) + y2 * (3 * s * t * t + t ** 3)];
        };
        const line = (end, color, width) => {
          ctx.strokeStyle = color;
          ctx.lineWidth = width;
          ctx.beginPath();
          for (let t = 0; t < end; t += 0.02) ctx.lineTo(...point(t));
          ctx.lineTo(...point(end));
          ctx.stroke();
        };
        line(1, 'rgb(47 182 124 / 0.13)', 1);
        if (next < 0.02) return;
        line(goal ? next : 1, `rgb(47 182 124 / ${0.9 * next})`, 2);
        for (let n = 0; n < 3 && next > 0.9; n++) {
          const t = (time * 0.32 + n / 3 + k * 0.13) % 1;
          ctx.fillStyle = `rgb(205 243 223 / ${Math.sin(t * Math.PI)})`;
          ctx.beginPath();
          ctx.arc(...point(t), 3.5, 0, 7);
          ctx.fill();
        }
      });
    });
  };

  return (
    <div className="rights">
      <ul className="who">
        {NAMES.map((name) => (
          <li key={name}>
            <button type="button" aria-pressed={name === role} onPointerEnter={() => pick(name)} onFocus={() => pick(name)} onClick={() => pick(name)}>
              {AUDIENCE[name]}
              <span className="hidden"> : {ROLES[name].join(', ')}</span>
            </button>
          </li>
        ))}
      </ul>
      <Motion draw={draw} paused={paused} className="rights-motion" />
      <ul className="what" aria-hidden="true">
        {MENUS.map((menu) => (
          <li key={menu} className={ROLES[role].includes(menu) ? 'on' : undefined}>
            <span>{menu}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
