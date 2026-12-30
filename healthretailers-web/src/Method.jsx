import { useRef, useState } from 'react';
import Motion from './Motion.jsx';
import { smooth } from './scenes.js';

const STEPS = [
  ['Collecter', '29 fichiers exportés du logiciel du drugstore, du 30 septembre 2024 au 30 avril 2025.'],
  ['Préparer', 'Les données sont contrôlées et nettoyées. Les fichiers d’origine ne sont jamais modifiés.'],
  ['Modéliser', 'Un entrepôt relie ventes, encaissements, achats, paiements et stock aux produits, clients et fournisseurs.'],
  ['Décider', 'Chaque mesure est définie une seule fois, puis réutilisée dans tout le rapport Power BI.'],
];
const FILES = 29;
const clamp = (v) => Math.min(1, Math.max(0, v));
const part = (v) => v - Math.floor(v);
const mix = (p, q, t) => p + (q - p) * t;

const NODES = [
  ['Clients', -0.72, 0.02], ['Produits', 0, 0.02], ['Fournisseurs', 0.72, 0.02],
  ['Encaissements', -0.8, -0.32], ['Ventes', -0.36, -0.32], ['Stock', 0, 0.3], ['Achats', 0.36, -0.32], ['Paiements', 0.8, -0.32],
];
const LINKS = [[3, 0], [4, 0], [4, 1], [5, 1], [6, 1], [6, 2], [7, 2]];
const BARS = [0.3, 0.42, 0.36, 0.55, 0.48, 0.66, 0.6, 0.78, 0.7, 0.9, 0.82, 1];

/** Place of file `i` at each step: x, y (-1 to 1, -0.5 to 0.5), width, height in units of `u`, angle, roundness. */
const PLACES = [
  (i, time, tall) => [
    -0.88 + 1.76 * part(i * 0.754877 + 0.1) + 0.015 * Math.sin(time * 0.6 + i), -0.33 + 0.66 * part(i * 0.56984) + 0.02 * Math.sin(time * 0.8 + i * 2),
    tall ? 1.3 : 0.82, tall ? 1.68 : 1.06, (part(i * 0.381966) - 0.5) * 1.5 + 0.09 * Math.sin(time * 0.7 + i), 0.08,
  ],
  (i, time, tall) => tall
    ? [((i % 6) - 2.5) * 0.31, (Math.floor(i / 6) - 2) * 0.18, 1.3, 1.68, 0, 0.1]
    : [((i % 10) - 4.5) * 0.19, (Math.floor(i / 10) - 1) * 0.31, 0.82, 1.06, 0, 0.08],
  (i) => [NODES[i % 8][1], NODES[i % 8][2], 0.95, 0.95, 0, 0.5],
  (i) => {
    if (i < 4) return [-0.6 + i * 0.4, -0.37, 2.3, 0.75, 0, 0.12];
    if (i < 16) return [-0.72 + (i - 4) * 0.082, 0.42 - BARS[i - 4] * 0.29, 0.42, BARS[i - 4] * 3.6, 0, 0.04];
    return [0.34 + (i - 16) * 0.034, 0.3 - 0.36 * smooth((i - 16) / 12) - 0.05 * Math.sin(i * 1.9), 0.22, 0.22, 0, 0.5];
  },
];

function draw(ctx, w, h, time, at) {
  const step = Math.min(2, Math.floor(at));
  const move = at - step;
  const sx = Math.min(w * 0.5, h * 1.15);
  const tall = h > w;
  const u = Math.min(sx * 0.155, h * 0.2); // one file
  const place = (x, y) => [w / 2 + x * sx, h / 2 + y * h];
  const on = (n) => smooth(clamp(1 - Math.abs(at - n) * 2.6));

  // Modéliser: the links, and what travels along them
  if (on(2)) {
    for (const [k, [from, to]] of LINKS.entries()) {
      const [p, q] = [place(NODES[from][1], NODES[from][2]), place(NODES[to][1], NODES[to][2])];
      const grown = clamp(on(2) * 1.6 - k * 0.08);
      ctx.strokeStyle = `rgb(20 128 81 / ${0.6 * on(2)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(...p);
      ctx.lineTo(mix(p[0], q[0], grown), mix(p[1], q[1], grown));
      ctx.stroke();
      const t = part(time * 0.35 + k * 0.31);
      ctx.fillStyle = `rgb(47 182 124 / ${on(2)})`;
      ctx.beginPath();
      ctx.arc(mix(p[0], q[0], t), mix(p[1], q[1], t), 5, 0, 7);
      ctx.fill();
    }
  }
  // Décider: the sheet they settle on
  if (on(3)) {
    ctx.fillStyle = `rgb(248 251 250 / ${on(3)})`;
    ctx.beginPath();
    ctx.roundRect(w / 2 - sx * 0.88, h * 0.03, sx * 1.76, h * 0.94, 14);
    ctx.fill();
  }

  for (let i = FILES - 1; i >= 0; i--) {
    const t = smooth(clamp(move * 1.5 - (i / FILES) * 0.5));
    const [p, q] = [PLACES[step](i, time, tall), PLACES[step + 1](i, time, tall)];
    const v = p.map((value, k) => mix(value, q[k], t));
    const [x, y] = place(v[0], v[1] - Math.sin(t * Math.PI) * 0.07);
    const [fw, fh] = [v[2] * u, v[3] * u * (step + t > 2 && i > 3 && i < 16 ? mix(1, (h * 0.161) / u, step + t - 2) : 1)];
    const paper = 1 - clamp(step + t - 1); // still a file, before it becomes a table
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(v[4]);
    ctx.beginPath();
    ctx.roundRect(-fw / 2, -fh / 2, fw, fh, v[5] * u);
    ctx.fillStyle = `rgb(${[[20, 248, 178], [128, 251, 222], [81, 250, 200]].map(([c, white, pale]) => Math.round(mix(i < 4 && at > 2 ? mix(c, pale, at - 2) : c, white, paper)))})`;
    ctx.fill();
    if (paper > 0.02) {
      ctx.globalAlpha = paper;
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = '#8fbfa9';
      ctx.stroke();
      // Lines of text, uneven until the file is cleaned
      for (let k = 0; k < 4; k++) {
        const clean = clamp(step + t);
        ctx.fillStyle = k ? '#b5d3c4' : '#148051';
        ctx.fillRect(-fw * 0.34, -fh * 0.32 + k * fh * 0.18, fw * mix(0.25 + 0.43 * part(i * 0.37 + k * 0.61), 0.68, clean), fh * 0.07);
      }
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  // Préparer: a beam checks each column, which gets its tick
  if (on(1)) {
    const beam = -1.05 + 2.3 * part(time * 0.16);
    const [x] = place(beam, 0);
    const glow = ctx.createLinearGradient(x - 90, 0, x, 0);
    glow.addColorStop(0, 'rgb(47 182 124 / 0)');
    glow.addColorStop(1, `rgb(47 182 124 / ${0.4 * on(1)})`);
    ctx.fillStyle = glow;
    ctx.fillRect(x - 90, 0, 90, h);
    for (let i = 0; i < FILES; i++) {
      const [fx, fy] = PLACES[1](i, time, tall);
      const seen = clamp((beam - fx) * 9) * on(1);
      if (!seen) continue;
      const [cx, cy] = place(fx, fy);
      const [tx, ty, r] = [cx + u * 0.38, cy + u * 0.48, u * 0.2 * seen];
      ctx.fillStyle = '#148051';
      ctx.beginPath();
      ctx.arc(tx, ty, r, 0, 7);
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = Math.max(1, r * 0.22);
      ctx.beginPath();
      ctx.moveTo(tx - r * 0.42, ty);
      ctx.lineTo(tx - r * 0.1, ty + r * 0.34);
      ctx.lineTo(tx + r * 0.45, ty - r * 0.32);
      ctx.stroke();
    }
  }
  if (on(2)) {
    ctx.font = `600 ${Math.max(11, Math.min(17, sx * 0.034))}px 'Albert Sans Variable', sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = `rgb(11 31 24 / ${clamp(on(2) * 2 - 1)})`;
    for (const [name, x, y] of NODES) {
      const [cx, cy] = place(x, y);
      const half = ctx.measureText(name).width / 2;
      ctx.fillText(name, Math.min(w - half, Math.max(half, cx)), cy + (y < -0.1 ? -u * 0.65 : u * 0.5 + 20));
    }
  }
}

/** The 29 files follow the scroll from a loose pile to the report. Paused: the last picture, and nothing to scroll through. */
export default function Method({ paused }) {
  const section = useRef(null);
  const at = useRef(0);
  const [step, setStep] = useState(0);

  const paint = (ctx, w, h, time, passed) => {
    let goal = 3;
    if (!paused) {
      const box = section.current.getBoundingClientRect();
      const run = clamp(-box.top / (box.height - innerHeight)) * 3.5; // the last step keeps the end of the scroll
      const n = Math.floor(run);
      goal = Math.min(3, n + smooth(clamp((run - n - 0.35) / 0.65)));
    }
    const lag = goal - at.current;
    at.current += Math.sign(lag) * Math.min(Math.abs(lag) * (1 - Math.exp(-passed * 5)), passed * 0.6 * Math.max(1, lag * lag));
    if (paused) at.current = 3;
    const now = Math.round(at.current);
    if (now !== step) setStep(now);
    draw(ctx, w, h, time, at.current);
  };

  return (
    <section className={paused ? 'method still' : 'method'} id="methode" ref={section}>
      <div className="method-pin">
        <h2>Des fichiers bruts à la décision</h2>
        <Motion draw={paint} paused={paused} className="method-motion" />
        <ol>
          {STEPS.map(([title, text], i) => (
            <li key={title} className={i === step ? 'on' : i < step ? 'done' : undefined}>
              <h3>{title}</h3>
              <p>{text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
