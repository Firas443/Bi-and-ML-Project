import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { MODELS, predict, scoreDemand, scoreSegments, scoreUnusual } from './models.js';

const samples = JSON.parse(readFileSync(new URL('./models.samples.json', import.meta.url)));

const demand = {
  group: 'TOILETTE', month: 1, holiday: 0, discount: 8, s3: 400, s2: 420, s1: 380, s0: 410,
  temperature: 5, rain: 20, sun: 25, flu: 300, gastro: 90,
};
const customer = { type: 'laboratoire', recency: 60, tenure: 110, orders: 2, basket: 70, products: 3, discount: 20, margin: 15 };

test('the site predicts the same as the notebook models', () => {
  for (const { features, group, units } of samples.demand) {
    assert.ok(Math.abs(scoreDemand(features, group).units - units) < 1e-3 * (1 + units), group);
  }
  for (const { features, segment } of samples.segments) assert.equal(scoreSegments(features)[0].name, segment);
  for (const name of ['cash', 'sales']) {
    for (const { features, on, score } of samples[name]) assert.ok(Math.abs(scoreUnusual(name, features, on) - score) < 1e-5, `${name} ${score}`);
  }
});

test('a sales peak is expected to come back down, and a small laboratory is recognised', () => {
  const flat = predict('demande', demand);
  const peak = predict('demande', { ...demand, s0: 900 });
  assert.ok(peak.units / 900 < flat.units / 410);
  assert.ok(peak.effects.sales < flat.effects.sales);
  assert.equal(predict('segments', customer).segments[0].name, 'Petits laboratoires');
});

test('an ordinary cash operation passes, a large one at night is to be checked', () => {
  const usual = { till: '1', amount: 45, hour: 11, weekday: 1, month: 1, minutes: 5, recent: 6, today: 18, cancels: 1, walkIn: 1 };
  const plain = predict('caisse', usual);
  const odd = predict('caisse', { ...usual, amount: 2000, hour: 0, minutes: 480, recent: 0, today: 0 });
  assert.ok(!plain.check && plain.place < plain.limit);
  assert.ok(odd.check && odd.place > odd.limit && odd.rank >= 97 && odd.effects.amount > 0 && odd.effects.moment > 0);
  assert.equal(predict('caisse', { ...usual, till: '3' }), null);
  assert.ok(Number.isFinite(predict('caisse', { ...usual, amount: -1e9 }).place));
});

test('an ordinary sale passes, an accumulation is to be checked, and the business rules answer on their own', () => {
  const usual = { seller: '1', channel: 'counter', family: 'TOILETTE', price: 30, usualPrice: 30, cost: 20, discount: 20, quantity: 1, lines: 3, hour: 11, weekday: 1 };
  const plain = predict('ventes', usual);
  assert.ok(!plain.check);
  assert.deepEqual(plain.rules, { discount: false, cost: false, quantity: false });
  const odd = predict('ventes', { ...usual, channel: 'delivery_note', discount: 60, quantity: 50 });
  assert.ok(odd.check && odd.effects.quantity > 0 && odd.effects.document > 0);
  assert.deepEqual(odd.rules, { discount: true, cost: true, quantity: true });
  for (const family of Object.keys(MODELS.demand.groups)) assert.ok(predict('ventes', { ...usual, family }), family);
  assert.equal(predict('ventes', { ...usual, family: 'X' }), null);
  assert.ok(Number.isFinite(predict('ventes', { ...usual, cost: 0, price: 1e9 }).place));
});

test('wrong input gets no prediction, extreme input a finite one', () => {
  assert.equal(predict('constructor', demand), null);
  assert.equal(predict('demande', null), null);
  assert.equal(predict('demande', { ...demand, group: 'X' }), null);
  assert.equal(predict('demande', { ...demand, flu: '300' }), null);
  assert.ok(Number.isFinite(predict('demande', { ...demand, s0: 0, s1: 0, s2: 0, s3: 0, flu: 1e9 }).units));
  assert.ok(predict('segments', { ...customer, recency: 181, tenure: 1 }).segments.every((s) => s.closeness > 0 && s.closeness <= 1));
});
