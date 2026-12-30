import { useEffect, useRef } from 'react';
import { GRAINS, pose, smooth } from './scenes.js';

const HALF = 1.15; // straight part of each half, for a radius of 1

const VIEW = `#version 300 es
precision highp float;
uniform mat3 turn; uniform vec3 shift; uniform vec4 frame; // frame: centre x and y, scale x and y in clip space
const float FAR = 14.;
vec4 seen(vec3 p) { float w = FAR - p.z; return vec4(p.xy * frame.zw * FAR + frame.xy * w, (w - FAR) / 8. * w, w); }
`;
const SHELL_VERTEX = `${VIEW}
in vec4 shape; // position and normal along the profile, spun around the axis
in float around;
out vec3 normal; out vec3 at; out float along;
void main() {
  float c = cos(around), s = sin(around);
  at = turn * vec3(shape.x, shape.y * c, shape.y * s) + shift;
  normal = turn * vec3(shape.z, shape.w * c, shape.w * s);
  along = shape.x;
  gl_Position = seen(at);
}`;
const SHELL = `#version 300 es
precision highp float;
uniform float glass;
in vec3 normal; in vec3 at; in float along;
out vec4 color;
void main() {
  vec3 eye = normalize(vec3(0, 0, 14) - at);
  vec3 n = normalize(normal);
  float inside = step(dot(n, eye), 0.);
  n = mix(n, -n, inside);
  vec3 r = reflect(-eye, n);
  float rim = pow(1. - max(dot(n, eye), 0.), 2.6);
  // Two studio lamps: a long one above, a faint one below
  float lamp = smoothstep(.6, .92, r.y) + .12 * smoothstep(-.6, -.95, r.y);
  float light = .5 + .5 * dot(n, normalize(vec3(-.35, .8, .6)));
  float edge = smoothstep(.09, .0, along) * (1. - inside);
  if (glass > .5) {
    vec3 tint = mix(vec3(.18, .71, .49), vec3(.8, .95, .87), light);
    float a = .1 + .5 * rim + .16 * edge;
    vec3 shine = vec3(.9, 1., .95) * (lamp * .75 * (1. - .65 * inside) + rim * .2);
    color = vec4(tint * a + shine, min(1., a + lamp * .6));
  } else {
    vec3 base = mix(vec3(.01, .16, .1), vec3(.1, .56, .36), light * light);
    base = mix(base, vec3(.005, .1, .065) + .12 * light * vec3(.1, .6, .4), inside);
    color = vec4(base + vec3(.72, .92, .82) * lamp * (.5 - .4 * inside) + vec3(.18, .71, .49) * (rim * .75 + edge * .12), 1.);
  }
}`;
const GRAIN_VERTEX = `${VIEW}
in vec4 place; in float hue; // x, y, z and radius
uniform float pixels;
out float tone;
void main() {
  gl_Position = seen(place.xyz);
  gl_PointSize = 2. * place.w * pixels * FAR / (FAR - place.z);
  tone = hue;
}`;
const GRAIN = `#version 300 es
precision highp float;
in float tone;
out vec4 color;
void main() {
  vec2 q = gl_PointCoord * 2. - 1.;
  float d = dot(q, q);
  float cover = smoothstep(1., .86, d);
  if (cover < .02) discard;
  vec3 n = vec3(q.x, -q.y, sqrt(max(0., 1. - d)));
  float light = max(0., dot(n, normalize(vec3(-.35, .8, .6))));
  vec3 base = tone < .45 ? vec3(.86, .97, .91) : tone < .8 ? vec3(.18, .71, .49) : vec3(.08, .5, .32);
  color = vec4(base * (.3 + .75 * light) + pow(light, 24.) * .5, 1.) * cover;
}`;

/** Outline of a half, from inside the open end to the tip: x, radius and their normal. */
function shell(radius, start) {
  const line = [];
  const inner = radius - 0.07;
  for (const x of [HALF, start + 0.03]) line.push([x, inner, 0, -1]);
  line.push([start, inner + 0.02, -1, 0], [start, radius - 0.02, -1, 0]);
  for (const x of [start + 0.03, HALF]) line.push([x, radius, 0, 1]);
  for (let i = 1; i <= 24; i++) {
    const a = (i / 24) * (Math.PI / 2);
    line.push([HALF + radius * Math.sin(a), radius * Math.cos(a), Math.sin(a), Math.cos(a)]);
  }
  const rows = 72;
  const out = [];
  const point = (i, j) => out.push(...line[i], (j / rows) * Math.PI * 2);
  for (let i = 0; i < line.length - 1; i++) {
    for (let j = 0; j < rows; j++) {
      for (const [a, b] of [[0, 0], [0, 1], [1, 0], [1, 0], [0, 1], [1, 1]]) point(i + a, j + b);
    }
  }
  return new Float32Array(out);
}

// Each grain at rest in the glass half, along its axis: x, y, z, radius
const PACKED = Array.from({ length: GRAINS }, (_, i) => {
  const x = 0.05 + 1.75 * ((i * 0.754877) % 1);
  const room = 0.82 * Math.sqrt((i * 0.56984) % 1) * Math.sqrt(1 - Math.max(0, x - HALF) ** 2);
  return [x, room * Math.cos(i * 2.399963), room * Math.sin(i * 2.399963), 0.055 + 0.05 * ((i * 0.381966) % 1)];
});

/** Writes the grains of this moment: they leave the glass half one after the other and take the shape of the scene. */
function place(out, { open, sway, grain, cap }, turned, time) {
  const yaw = Math.sin(time * 0.5) * sway;
  const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
  PACKED.forEach(([px, py, pz, radius], i) => {
    const late = i / GRAINS;
    const t = smooth(Math.min(1, Math.max(0, open * 1.7 - late * 0.7)));
    const [x, y, z, size = 1] = grain(i, time);
    const bend = Math.sin(t * Math.PI) * 0.7;
    const free = [x * c + z * s + bend * Math.cos(i), y + bend * Math.sin(i), z * c - x * s];
    const shift = [cap.x, cap.y, 0];
    for (let k = 0; k < 3; k++) {
      const kept = turned[k] * px + turned[3 + k] * py + turned[6 + k] * pz + shift[k];
      out[i * 5 + k] = kept + (free[k] - kept) * t;
    }
    out[i * 5 + 3] = radius * (1 + (size - 1) * t);
    out[i * 5 + 4] = (late * 7.3 * 13) % 1;
  });
}

function program(gl, vertex, fragment) {
  const made = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(made, shader);
  }
  gl.linkProgram(made);
  if (!gl.getProgramParameter(made, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(made));
  const at = {};
  for (let i = 0; i < gl.getProgramParameter(made, gl.ACTIVE_UNIFORMS); i++) {
    const { name } = gl.getActiveUniform(made, i);
    at[name] = gl.getUniformLocation(made, name);
  }
  return { made, at };
}

function mesh(gl, { made }, data, layout, usage = gl.STATIC_DRAW) {
  const array = gl.createVertexArray();
  gl.bindVertexArray(array);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, data, usage);
  const stride = layout.reduce((sum, [, size]) => sum + size, 0);
  let offset = 0;
  for (const [name, size] of layout) {
    const place = gl.getAttribLocation(made, name);
    gl.enableVertexAttribArray(place);
    gl.vertexAttribPointer(place, size, gl.FLOAT, false, stride * 4, offset * 4);
    offset += size;
  }
  return { array, buffer, count: data.length / stride };
}

/** Rotation in the screen plane, after a tilt that turns the axis towards the viewer. Column by column. */
function rotation(plane, tilt) {
  const [c, s, k, t] = [Math.cos(plane), Math.sin(plane), Math.cos(tilt), Math.sin(tilt)];
  return [c * k, s * k, -t, -s, c, 0, c * t, s * t, k];
}

function painter(gl) {
  const shells = program(gl, SHELL_VERTEX, SHELL);
  const points = program(gl, GRAIN_VERTEX, GRAIN);
  const layout = [['shape', 4], ['around', 1]];
  const cap = mesh(gl, shells, shell(1, 0), layout);
  const body = mesh(gl, shells, shell(0.92, -0.4), layout); // its neck slides into the cap
  const places = new Float32Array(GRAINS * 5);
  const cloud = mesh(gl, points, places, [['place', 4], ['hue', 1]], gl.DYNAMIC_DRAW);
  gl.enable(gl.DEPTH_TEST);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  return (width, height, ratio, time, progress, centred) => {
    const wide = width > 760;
    const now = pose(progress);
    // Pixels per capsule radius: a scene is about 6.5 radii wide and 8 high
    const size = centred || !wide ? Math.min(width * 0.13, height * (centred ? 0.105 : 0.057)) : Math.min(width * 0.071, height * 0.115);
    const [x, y] = centred ? [0.5, 0.46] : wide ? [0.745, 0.5] : [0.5, 0.29];
    const frame = [x * 2 - 1, 1 - y * 2 + Math.sin(time * 0.8) * 0.012, (2 * size) / width, (2 * size) / height];
    const drift = Math.sin(time * 0.45) * 0.05;

    gl.viewport(0, 0, width * ratio, height * ratio);
    gl.depthMask(true);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const half = (part, { x, y, angle, tilt }, glass) => {
      gl.useProgram(shells.made);
      gl.uniform4fv(shells.at.frame, frame);
      gl.uniformMatrix3fv(shells.at.turn, false, rotation(angle + drift, tilt));
      gl.uniform3f(shells.at.shift, x, y, 0);
      gl.uniform1f(shells.at.glass, glass);
      gl.bindVertexArray(part.array);
      gl.drawArrays(gl.TRIANGLES, 0, part.count);
    };
    gl.disable(gl.BLEND);
    half(body, now.body, 0);
    gl.enable(gl.BLEND);
    gl.useProgram(points.made);
    gl.uniform4fv(points.at.frame, frame);
    gl.uniform1f(points.at.pixels, size * ratio);
    place(places, now, rotation(now.cap.angle + drift, now.cap.tilt), time);
    gl.bindVertexArray(cloud.array);
    gl.bindBuffer(gl.ARRAY_BUFFER, cloud.buffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, places);
    gl.drawArrays(gl.POINTS, 0, cloud.count);
    gl.depthMask(false);
    gl.enable(gl.CULL_FACE);
    for (const hidden of [gl.FRONT, gl.BACK]) {
      gl.cullFace(hidden);
      half(cap, now.cap, 1);
    }
    gl.disable(gl.CULL_FACE);
  };
}

/**
 * A capsule that opens on each `.screen` of `story` (a ref) and closes between two, following the scroll: one scene per
 * screen. Without `story` it fills its box and plays by itself from `scene`. Decorative: without WebGL the background
 * stays plain. Paused, it shows the open scene, still.
 */
export default function Pill({ paused, story, scene = 0, className }) {
  const canvas = useRef(null);
  const control = useRef(null);

  useEffect(() => {
    const element = canvas.current;
    const gl = element.getContext('webgl2', { antialias: true });
    if (!gl) return;
    const paint = painter(gl);
    let frame = 0;
    let last = 0;
    let time = 0;
    let stopped = false;
    let visible = false;
    let progress = scene - 0.62; // closed, about to open

    /** 0 on the first screen, 1 on the second; -1 before the story, and past the last one while it leaves. */
    const scrolled = () => {
      const boxes = [...story.current.querySelectorAll('.screen')].map((s) => s.getBoundingClientRect());
      const at = boxes.findLastIndex((box) => box.top <= 0);
      if (at < 0) return -Math.min(1, boxes[0].top / innerHeight);
      // A screen taller than the window is read first; only its last window height leads to the next one.
      const read = Math.max(0, boxes[at].height - innerHeight);
      return at + Math.min(1, Math.max(0, -boxes[at].top - read) / (boxes[at].height - read));
    };
    const show = () => {
      if (element.width > 1) paint(element.clientWidth, element.clientHeight, element.width / element.clientWidth, time, progress, !story);
    };
    const tick = (now) => {
      frame = requestAnimationFrame(tick);
      const passed = Math.min(0.05, (now - last) / 1000);
      last = now;
      time += passed * (story ? 0.6 : 1);
      if (story) {
        // Follows the scroll at its own calm pace, faster only when left several screens behind.
        const lag = scrolled() - progress;
        progress += Math.sign(lag) * Math.min(Math.abs(lag) * (1 - Math.exp(-passed * 4)), passed * 0.36 * Math.max(1, lag * lag));
      }
      else progress += passed * (0.12 + 0.5 * Math.min(1, Math.abs(progress - Math.round(progress)) * 4)); // lingers on each scene
      show();
    };
    const run = () => {
      cancelAnimationFrame(frame);
      if (visible && !stopped) return void (frame = requestAnimationFrame(tick));
      if (stopped) progress = story ? Math.max(0, Math.round(scrolled())) : scene;
      show();
    };
    // Stopped, the scroll still changes the scene, without the movement in between.
    const settle = () => {
      if (stopped && visible && progress !== Math.max(0, Math.round(scrolled()))) run();
    };
    if (story) addEventListener('scroll', settle, { passive: true });
    const resize = new ResizeObserver(() => {
      const ratio = Math.min(devicePixelRatio, 2);
      element.width = Math.round(element.clientWidth * ratio);
      element.height = Math.round(element.clientHeight * ratio);
      show();
    });
    resize.observe(element);
    const sight = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      run();
    });
    sight.observe(element);
    control.current = (next) => {
      stopped = next;
      run();
    };
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener('scroll', settle);
      resize.disconnect();
      sight.disconnect();
      // Browsers keep few WebGL contexts: give this one back once the canvas is really gone.
      setTimeout(() => element.isConnected || gl.getExtension('WEBGL_lose_context')?.loseContext());
    };
  }, [story, scene]);
  useEffect(() => control.current?.(paused), [paused, scene]);

  return <canvas ref={canvas} className={className} aria-hidden="true" />;
}
