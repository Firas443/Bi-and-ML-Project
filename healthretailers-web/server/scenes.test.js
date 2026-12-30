import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MENUS, PAGES } from '../shared/pages.js';
import { GOALS, MODELS } from '../src/goals.js';
import { GRAINS, SCENES, pose } from '../src/scenes.js';

test('every menu entry has its own scene, and every grain stays in the frame', () => {
  assert.equal(SCENES.length, MENUS.length);
  for (const { grain } of SCENES) {
    for (let i = 0; i < GRAINS; i++) {
      for (const time of [0, 7.3, 400]) {
        const p = grain(i, time);
        assert.ok(p.every(Number.isFinite) && Math.abs(p[0]) < 3.3 && Math.abs(p[1]) < 3.3, `${i} ${p}`);
      }
    }
  }
});

test('the capsule is open on each screen, one closed piece between two, and never jumps', () => {
  for (let p = -1; p < 14; p += 0.5) {
    const { open, cap, body } = pose(p);
    assert.equal(open, Number.isInteger(p) ? 1 : 0);
    if (!open) assert.ok(cap.x === 0 && body.y === 0 && Math.abs(Math.cos(cap.angle - body.angle) + 1) < 1e-9);
  }
  for (let p = -1; p < 14; p += 0.002) {
    for (const half of ['cap', 'body']) {
      const [a, b] = [pose(p)[half], pose(p + 0.002)[half]];
      assert.ok(Math.hypot(a.x - b.x, a.y - b.y, Math.sin(a.angle) - Math.sin(b.angle), Math.cos(a.angle) - Math.cos(b.angle)) < 0.1, `${half} ${p}`);
    }
  }
});

test('every report page has its objectives, and every model sits on a page of its own menu', () => {
  assert.deepEqual(Object.keys(GOALS).sort(), PAGES.map((p) => p.slug).sort());
  for (const model of MODELS) assert.equal(PAGES.find((p) => p.slug === model.page)?.menu, model.menu);
});
