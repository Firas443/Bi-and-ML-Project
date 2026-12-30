import { useEffect, useRef } from 'react';

/** A canvas redrawn by `draw(ctx, width, height, time, passed)`, in CSS pixels, while it is on screen. Still when `paused`. Decorative. */
export default function Motion({ draw, paused, className }) {
  const canvas = useRef(null);
  const latest = useRef(draw);
  const show = useRef(null);
  latest.current = draw;

  useEffect(() => {
    const element = canvas.current;
    const ctx = element.getContext('2d');
    let frame = 0;
    let last = 0;
    let time = 4;
    const paint = (passed) => {
      const { clientWidth: w, clientHeight: h } = element;
      if (!w || !h) return;
      const ratio = element.width / w;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.clearRect(0, 0, w, h);
      latest.current(ctx, w, h, time, passed);
    };
    // A long step brings every movement to its end.
    show.current = () => paused && paint(100);
    const tick = (now) => {
      frame = requestAnimationFrame(tick);
      const passed = Math.min(0.05, (now - last) / 1000);
      last = now;
      time += passed;
      paint(passed);
    };
    const resize = new ResizeObserver(() => {
      const ratio = Math.min(devicePixelRatio, 2);
      element.width = Math.round(element.clientWidth * ratio);
      element.height = Math.round(element.clientHeight * ratio);
      paint(paused ? 100 : 0);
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
  useEffect(() => void show.current());

  return <canvas ref={canvas} className={className} aria-hidden="true" />;
}
