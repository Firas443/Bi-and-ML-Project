import { readFileSync } from 'node:fs';

/** Parameters of the notebooks' fitted models, written by ml/export_models.py. */
export const MODELS = JSON.parse(readFileSync(new URL('./models.json', import.meta.url)));
const { demand, segments, cash, sales } = MODELS;
const FORESTS = Object.fromEntries(
  ['cash', 'sales'].map((name) => [name, JSON.parse(readFileSync(new URL(`./${name}-forest.json`, import.meta.url)))]),
);

const clamp = (x, [low, high]) => Math.min(high, Math.max(low, x));

/** Ridge: log-change of next week's quantity, one term per feature. */
export function scoreDemand(features, group) {
  const terms = Object.fromEntries(
    demand.features.map((name, i) => [name, (demand.coef[i] * (features[name] - demand.mean[i])) / demand.scale[i]]),
  );
  const change = Object.values(terms).reduce((a, b) => a + b, demand.intercept + demand.groups[group]);
  return { terms, units: Math.max(0, Math.exp(features.log_qty + change) - 1) * demand.factor };
}

/** K-Means: distance to each centre, nearest first. */
export function scoreSegments(features) {
  const point = segments.features.map((name, i) => {
    const value = segments.log.includes(name) ? Math.log1p(features[name]) : features[name];
    return (value - segments.mean[i]) / segments.scale[i];
  });
  return segments.segments
    .map(({ name, action, center }) => ({ name, action, distance: Math.hypot(...center.map((c, i) => c - point[i])) }))
    .sort((a, b) => a.distance - b.distance);
}

/** Isolation Forest: what gets isolated in few steps is unusual. Below 0, the notebook asks for a check. `on`: the category columns set to 1. */
export function scoreUnusual(name, features, on) {
  const [model, forest] = [MODELS[name], FORESTS[name]];
  const point = model.features.map((column, i) => (features[column] - model.mean[i]) / model.scale[i]);
  for (const column of on) point[column] = 1;
  let path = 0;
  for (const [column, value, right] of forest) {
    let node = 0;
    while (column[node] >= 0) node = (point[column[node]] ?? 0) <= value[node] ? node + 1 : right[node];
    path += value[node];
  }
  return -(2 ** (-path / (forest.length * model.path))) - model.offset;
}

const FACTORS = {
  sales: ['log_qty', 'r_lag1', 'r_lag3', 'r_ma4'],
  calendar: ['next_holidays', 'next_working_days', 'next_week_sin', 'next_week_cos'],
  weather: ['w_temp_mean', 'w_temp_min', 'w_temp_max', 'w_rain_mm', 'w_rainy_days', 'w_sunshine_h', 'w_radiation_mj'],
  epidemics: ['e_flu', 'e_resp_infection', 'e_diarrhoea', 'e_chickenpox'],
  discount: ['discount_rate_pct'],
};

/** `input` is already checked. Values stay inside what the notebook observed: the model knows nothing beyond. */
function predictDemand({ group, month, holiday, discount, ...input }) {
  const sales = [input.s3, input.s2, input.s1, input.s0];
  const now = Math.log1p(input.s0);
  const features = {
    ...demand.months[month],
    ...demand.usual[group],
    log_qty: now,
    r_lag1: now - Math.log1p(input.s1),
    r_lag3: now - Math.log1p(input.s3),
    r_ma4: now - Math.log1p(sales.reduce((a, b) => a + b) / 4),
    discount_rate_pct: discount,
    next_holidays: holiday,
    next_working_days: 6 - holiday,
    w_temp_mean: input.temperature,
    w_rain_mm: input.rain,
    w_sunshine_h: input.sun,
    e_flu: input.flu,
    e_diarrhoea: input.gastro,
  };
  for (const [name, [leader, slope, base]] of Object.entries(demand.linked)) features[name] = slope * features[leader] + base;
  for (const [name, limits] of Object.entries(demand.limits)) if (name !== 'log_qty') features[name] = clamp(features[name], limits);
  const { terms, units } = scoreDemand(features, group);
  const effects = Object.entries(FACTORS).map(([name, columns]) => [name, Math.expm1(columns.reduce((sum, c) => sum + terms[c], 0))]);
  return { units, effects: Object.fromEntries(effects), accuracy: demand.accuracy, naive: demand.naive, testWeeks: demand.testWeeks };
}

function predictSegment({ type, recency, tenure, orders, basket, products, discount, margin }) {
  const age = Math.max(tenure, recency);
  const ranked = scoreSegments({
    recency_days: recency,
    tenure_days: age,
    n_documents: orders,
    avg_basket_ht: basket,
    revenue_ht: orders * basket,
    purchases_per_month: orders / Math.max(age / 30.44, 1),
    n_products: products,
    discount_rate_pct: discount,
    margin_rate_pct: margin,
    is_laboratory: Number(type === 'laboratoire'),
    type_unknown: Number(type === 'inconnu'),
  });
  return { segments: ranked.map(({ name, action, distance }) => ({ name, action, closeness: ranked[0].distance / distance || 1 })) };
}

/** `swaps`: per factor, the same case with that factor back to usual, as [features, on]. */
function verdict(name, features, on, swaps) {
  const { percentiles, alerts } = MODELS[name];
  const score = scoreUnusual(name, features, on);
  const [low, high] = [percentiles[0], percentiles[100]];
  const place = (value) => clamp((high - value) / (high - low), [0, 1]);
  return {
    check: score < 0,
    rank: clamp(percentiles.filter((p) => p > score).length - 1, [0, 99]),
    place: place(score),
    limit: place(0),
    effects: Object.fromEntries(
      Object.entries(swaps).map(([factor, [changed, columns = on]]) => [factor, scoreUnusual(name, { ...features, ...changed }, columns) - score]),
    ),
    alerts,
  };
}
const pick = (from, names) => Object.fromEntries(names.map((name) => [name, from[name]]));

const CASH_FACTORS = {
  amount: ['amount_log_signed', 'gap_vs_register_median', 'amount_z_vs_user'],
  moment: ['hour', 'weekday', 'month', 'is_saturday'],
  pace: ['minutes_since_previous_on_register', 'ops_last_60min_register', 'user_ops_today_before'],
  cancels: ['user_past_cancel_rate'],
  customer: ['is_walk_in_customer'],
};

function predictCash({ till, amount, hour, weekday, month, minutes, recent, today, cancels, walkIn }) {
  const { median, mean, std } = cash.tills[till];
  const amounts = (value) => ({
    amount_log_signed: Math.sign(value) * Math.log1p(Math.abs(value)),
    gap_vs_register_median: value - median,
    amount_z_vs_user: (value - mean) / std,
  });
  const lastHour = minutes > 60 ? 0 : Math.max(1, recent);
  const features = {
    ...amounts(amount),
    hour,
    weekday,
    month,
    is_saturday: Number(weekday === 5),
    minutes_since_previous_on_register: minutes,
    ops_last_60min_register: lastHour,
    user_ops_today_before: Math.max(today, lastHour),
    user_past_cancel_rate: cancels / 100,
    is_walk_in_customer: walkIn,
  };
  const usual = { ...cash.usual, ...amounts(median) };
  const swaps = Object.fromEntries(Object.entries(CASH_FACTORS).map(([name, columns]) => [name, [pick(usual, columns)]]));
  return verdict('cash', features, [cash.tills[till].column], swaps);
}

function predictSale({ seller, channel, family, price, usualPrice, cost, discount, quantity, lines, hour, weekday }) {
  const { usual, limits } = sales;
  const margin = (100 * (price * (1 - discount / 100) - cost)) / cost;
  const gap = (quantity - sales.quantity.mean) / sales.quantity.std;
  const features = {
    discount_pct: discount,
    unit_price_ht: price,
    quantity,
    margin_gap_pct: margin,
    price_gap_vs_product_pct: clamp((100 * (price - usualPrice)) / usualPrice, limits.price_gap_vs_product_pct),
    qty_z_vs_product: clamp(gap, limits.qty_z_vs_product),
    lines_in_document: lines,
    seller_past_avg_discount: sales.sellers[seller].discount,
    hour,
    weekday,
    is_saturday: Number(weekday === 5),
  };
  const on = (c, s, f) => [sales.channels[c], sales.sellers[s].column, sales.families[f]];
  return {
    ...verdict('sales', features, on(channel, seller, family), {
      discount: [pick(usual, ['discount_pct'])],
      price: [pick(usual, ['unit_price_ht', 'margin_gap_pct', 'price_gap_vs_product_pct'])],
      quantity: [pick(usual, ['quantity', 'qty_z_vs_product'])],
      document: [pick(usual, ['lines_in_document']), on('counter', seller, family)],
      family: [{}, on(channel, seller, 'TOILETTE')],
      seller: [{ seller_past_avg_discount: sales.sellers[1].discount }, on(channel, '1', family)],
      moment: [pick(usual, ['hour', 'weekday', 'is_saturday'])],
    }),
    // The notebook keeps these rules out of the model and uses them to check it.
    rules: { discount: discount > 50, cost: margin < 0, quantity: Math.abs(gap) > 3 },
  };
}

// A list holds the accepted values; a number is brought back inside its range.
const units = { range: [0, 2000] };
const PREDICTORS = {
  demande: {
    predict: predictDemand,
    fields: {
      group: Object.keys(demand.groups),
      month: Object.keys(demand.months).map(Number),
      holiday: [0, 1],
      discount: { range: [0, 30] },
      s3: units, s2: units, s1: units, s0: units,
      temperature: { range: demand.limits.w_temp_mean },
      rain: { range: demand.limits.w_rain_mm },
      sun: { range: demand.limits.w_sunshine_h },
      flu: { range: demand.limits.e_flu },
      gastro: { range: demand.limits.e_diarrhoea },
    },
  },
  segments: {
    predict: predictSegment,
    fields: {
      type: ['particulier', 'laboratoire', 'inconnu'],
      recency: { range: [0, 181] },
      tenure: { range: [1, 212] },
      orders: { range: [1, 1500] },
      basket: { range: [30, 3700] },
      products: { range: [1, 1300] },
      discount: { range: [0, 25] },
      margin: { range: [3, 56] },
    },
  },
  ventes: {
    predict: predictSale,
    fields: {
      seller: Object.keys(sales.sellers),
      channel: Object.keys(sales.channels),
      family: Object.keys(sales.families),
      price: { range: [1, 450] },
      usualPrice: { range: [1, 450] },
      cost: { range: [1, 450] },
      discount: { range: [0, 100] },
      quantity: { range: [1, 100] },
      lines: { range: [1, 82] },
      hour: { range: [0, 23] },
      weekday: [0, 1, 2, 3, 4, 5],
    },
  },
  caisse: {
    predict: predictCash,
    fields: {
      till: Object.keys(cash.tills),
      amount: { range: [-5000, 5000] },
      hour: { range: [0, 23] },
      weekday: [0, 1, 2, 3, 4, 5],
      month: [10, 11, 12, 1, 2, 3],
      minutes: { range: [0, 2880] },
      recent: { range: [0, 28] },
      today: { range: [0, 170] },
      cancels: { range: [0, 5] },
      walkIn: [0, 1],
    },
  },
};

/** Returns the prediction, or null when the model does not exist or a value is missing or of the wrong kind. */
export function predict(model, body) {
  if (!Object.hasOwn(PREDICTORS, model)) return null;
  const { fields, predict: run } = PREDICTORS[model];
  const input = {};
  for (const [name, rule] of Object.entries(fields)) {
    const value = body?.[name];
    if (Array.isArray(rule) ? !rule.includes(value) : !Number.isFinite(value)) return null;
    input[name] = Array.isArray(rule) ? value : clamp(value, rule.range);
  }
  return run(input);
}
