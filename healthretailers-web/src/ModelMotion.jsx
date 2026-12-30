import { useRef } from 'react';
import Motion from './Motion.jsx';

const DOTS = 180;
const part = (v) => v - Math.floor(v);
const a = (i) => part(i * 0.754877);
const b = (i) => part(i * 0.56984);
/** Scatter around 0, denser in the middle. */
const bell = (i, r) => {
  const d = r * Math.sqrt(-2 * Math.log(1 - 0.95 * a(i)));
  return [d * Math.cos(b(i) * 6.283), d * Math.sin(b(i) * 6.283)];
};
const wave = (x, time) => 0.2 * Math.sin(x * 4.2 + time * 0.5) + 0.09 * Math.sin(x * 9.5 + time * 0.85) - x * 0.14;
const GROUPS = [[-0.72, -0.2, 0.1], [-0.3, 0.24, 0.13], [-0.02, -0.26, 0.09], [0.34, 0.16, 0.14], [0.66, -0.24, 0.11], [0.82, 0.27, 0.07]];
const ODD = [[-0.78, -0.34], [0.7, -0.36], [0.86, 0.2], [-0.62, 0.36]];
const SPIKES = [[-0.55, 0.36], [0.12, 0.3], [0.6, 0.4]];
const NOW = 0.3;

/** Illustrations, not results: x runs from -1 to 1, y from -0.5 to 0.5; `marks` go on top with the opacity `on`. */
const PICTURES = {
  // Past weeks, then a widening fan of possible weeks
  'stock-previsions': {
    dot: (i, time) => {
      const x = -1 + (2 * i) / DOTS;
      const ahead = Math.max(0, x - NOW);
      return [x, wave(x, time) + (b(i) - 0.5) * (0.05 + ahead * 0.55), ahead ? 0.5 + ahead * 0.4 : 0, 0.8];
    },
    marks: (ctx, at, time, on) => {
      ctx.strokeStyle = `rgb(20 128 81 / ${on * 0.5})`;
      ctx.setLineDash([4, 5]);
      ctx.beginPath();
      ctx.moveTo(...at(NOW, -0.46));
      ctx.lineTo(...at(NOW, 0.46));
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.lineWidth = 3;
      const end = NOW + 0.7 * part(time * 0.22);
      ctx.strokeStyle = `rgb(47 182 124 / ${on})`;
      ctx.beginPath();
      for (let x = NOW; x <= end; x += 0.01) ctx.lineTo(...at(x, wave(x, time)));
      ctx.stroke();
      ring(ctx, at(end, wave(end, time)), 7, on);
    },
  },
  // Customers gathering around six centres
  'clients-detail': {
    dot: (i, time) => {
      const [x, y, r] = GROUPS[i % 6];
      const p = bell(i, r * 0.5);
      const turn = time * (0.12 + 0.05 * (i % 6));
      return [x + p[0] * Math.cos(turn) - p[1] * Math.sin(turn), y + p[0] * Math.sin(turn) + p[1] * Math.cos(turn), (i % 6) / 7, 1];
    },
    marks: (ctx, at, time, on) => {
      GROUPS.forEach(([x, y, r], k) => {
        const [cx, cy] = at(x, y);
        ctx.strokeStyle = `rgb(20 128 81 / ${on * 0.55})`;
        ctx.setLineDash([5, 7]);
        ctx.lineDashOffset = time * 9 * (k % 2 ? 1 : -1);
        ctx.beginPath();
        ctx.arc(cx, cy, (at(x + r * 1.35, y)[0] - cx) * (1 + 0.04 * Math.sin(time + k)), 0, 7);
        ctx.stroke();
      });
      ctx.setLineDash([]);
    },
  },
  // A dense crowd of ordinary sales, and a few that stay away from it
  commercial: {
    dot: (i, time) => {
      if (i < ODD.length) return [ODD[i][0] + 0.02 * Math.sin(time + i), ODD[i][1] + 0.02 * Math.cos(time * 0.8 + i), 1, 1.7];
      const p = bell(i, 0.17);
      const turn = time * 0.1;
      return [(p[0] * Math.cos(turn) - p[1] * Math.sin(turn)) * 1.6, p[0] * Math.sin(turn) + p[1] * Math.cos(turn), 0.1 + a(i) * 0.3, 0.9];
    },
    marks: (ctx, at, time, on) => {
      ODD.forEach(([x, y], i) => ring(ctx, at(x + 0.02 * Math.sin(time + i), y + 0.02 * Math.cos(time * 0.8 + i)), 10 + 22 * part(time * 0.4 + i * 0.27), on * (1 - part(time * 0.4 + i * 0.27))));
    },
  },
  // The day at the till, read by a beam that stops at the peaks
  'tresorerie-detail': {
    dot: (i, time) => {
      const x = -1 + (2 * i) / DOTS;
      const peak = SPIKES.reduce((sum, [at, high]) => sum + high * Math.exp(-(((x - at) / 0.022) ** 2)), 0);
      return [x, 0.18 - peak - 0.05 * Math.abs(Math.sin(i * 1.7 + time * 0.6)), peak > 0.1 ? 1 : 0.15, peak > 0.1 ? 1.2 : 0.8];
    },
    marks: (ctx, at, time, on) => {
      const beam = -1 + 2 * part(time * 0.13);
      const [x, top] = at(beam, -0.46);
      const glow = ctx.createLinearGradient(x - 70, 0, x, 0);
      glow.addColorStop(0, 'rgb(47 182 124 / 0)');
      glow.addColorStop(1, `rgb(47 182 124 / ${on * 0.32})`);
      ctx.fillStyle = glow;
      ctx.fillRect(x - 70, top, 70, at(0, 0.3)[1] - top);
      for (const [peak, high] of SPIKES) {
        const since = beam - peak;
        if (since > 0) ring(ctx, at(peak, 0.18 - high), 9 + Math.min(1, since * 6) * 6, on * Math.max(0, 1 - since * 1.2));
      }
    },
  },
};
const RAMP = [[10, 82, 54], [20, 128, 81], [47, 182, 124]];

function ring(ctx, [x, y], r, on) {
  ctx.strokeStyle = `rgb(20 128 81 / ${on})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 7);
  ctx.stroke();
}

/** The same dots rearranged for each model; `beat.current` counts the answers, each sends a ripple through them. */
export default function ModelMotion({ page, beat, paused }) {
  const state = useRef({ dots: null, page, on: 0, seen: 0, ripple: 9 });
  const draw = (ctx, w, h, time, passed) => {
    const s = state.current;
    const { dot, marks } = PICTURES[page];
    if (s.page !== page) [s.page, s.on] = [page, 0];
    if (s.seen !== beat.current) [s.seen, s.ripple] = [beat.current, 0];
    s.ripple += passed;
    s.on = Math.min(1, s.on + passed * 0.7);
    const at = (x, y) => [w / 2 + x * w * 0.47, h / 2 + y * Math.min(h, w * 0.7) * 0.96];
    s.dots ??= Array.from({ length: DOTS }, (_, i) => dot(i, time));
    const size = Math.max(2.2, Math.min(4, w / 170));
    ctx.lineWidth = 1.5;
    s.dots.forEach((now, i) => {
      const goal = dot(i, time);
      const pull = 1 - Math.exp(-passed * (1.6 + 2.2 * b(i)));
      for (let k = 0; k < 4; k++) now[k] += (goal[k] - now[k]) * pull;
      const [x, y] = at(now[0], now[1]);
      const lit = Math.exp(-(((now[0] + 1 - s.ripple * 1.7) / 0.16) ** 2));
      const tone = Math.max(0, Math.min(1.999, now[2] * 2));
      const [from, to] = [RAMP[Math.floor(tone)], RAMP[Math.floor(tone) + 1]];
      ctx.fillStyle = `rgb(${from.map((c, k) => Math.round(c + (to[k] - c) * part(tone)))})`;
      ctx.beginPath();
      ctx.arc(x, y - lit * 7, size * now[3] * (1 + lit * 0.9), 0, 7);
      ctx.fill();
    });
    marks(ctx, at, time, Math.max(0, s.on * 2 - 1));
  };
  return <Motion draw={draw} paused={paused} className="model-motion" />;
}
