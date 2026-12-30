import { useEffect, useRef } from 'react';

/** Light threads and dust drifting over the hero photo. Decorative; still when `paused`. */
export default function Aura({ paused }) {
  const canvas = useRef(null);
  useEffect(() => {
    const element = canvas.current;
    const ctx = element.getContext('2d');
    const motes = Array.from({ length: 46 }, () => ({ x: Math.random(), y: Math.random(), r: 0.6 + Math.random() * 1.8, s: 0.4 + Math.random() }));
    let frame = 0;
    let last = 0;
    let time = 4;

    const paint = () => {
      const { width: w, height: h } = element;
      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 9; i++) {
        ctx.beginPath();
        for (let x = 0; x <= w; x += 12) {
          const u = x / w;
          const y = h * (0.86 - 0.5 * u * u) + Math.sin(u * 5 + time * 0.5 + i * 0.16) * h * (0.05 + i * 0.012) + i * 3;
          ctx.lineTo(x, y);
        }
        const fade = ctx.createLinearGradient(0, 0, w, 0);
        fade.addColorStop(0.3, 'rgba(95,220,166,0)');
        fade.addColorStop(0.85, `rgba(95,220,166,${0.34 - i * 0.03})`);
        ctx.strokeStyle = fade;
        ctx.stroke();
      }
      for (const m of motes) {
        const y = (((m.y - time * 0.012 * m.s) % 1) + 1) % 1;
        const x = m.x + Math.sin(time * 0.3 * m.s + m.y * 9) * 0.012;
        ctx.fillStyle = `rgba(205,243,223,${Math.sin(y * Math.PI) * 0.75 * m.x})`;
        ctx.beginPath();
        ctx.arc(x * w, y * h, (m.r * w) / 1100, 0, 7);
        ctx.fill();
      }
    };
    const tick = (now) => {
      frame = requestAnimationFrame(tick);
      if (now - last < 30) return;
      time += Math.min(0.05, (now - last) / 1000);
      last = now;
      paint();
    };
    const resize = new ResizeObserver(() => {
      element.width = Math.max(1, element.clientWidth);
      element.height = Math.max(1, element.clientHeight);
      paint();
    });
    resize.observe(element);
    const sight = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      if (entry.isIntersecting && !paused) frame = requestAnimationFrame(tick);
    });
    sight.observe(element);
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      sight.disconnect();
    };
  }, [paused]);
  return <canvas ref={canvas} className="aura" aria-hidden="true" />;
}
