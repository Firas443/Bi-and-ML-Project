"""Runs the team's own notebook cells, then writes what the site needs to predict:
server/models.json (parameters), server/*-forest.json (trees), server/models.samples.json (test values)
and src/months.json (typical weather per month). No sales row, no customer and no employee name is written. Run: python ml/export_models.py"""
import contextlib, io, json, os, tempfile
from pathlib import Path

import matplotlib
matplotlib.use('Agg')
import numpy as np
import pandas as pd

SITE = Path(__file__).resolve().parents[1]
ROOT = SITE.parent
os.environ['HEALTH_RETAILERS_DATA'] = str(ROOT / 'Bi-and-ML-Project/work/data')


def run(notebook, cells, cwd, replace=()):
    code = json.loads((ROOT / notebook).read_text(encoding='utf8'))['cells']
    scope = {}
    os.chdir(cwd)
    with contextlib.redirect_stdout(io.StringIO()):
        for i in cells:
            if code[i]['cell_type'] == 'code':
                source = ''.join(code[i]['source'])
                for old, new in replace:
                    source = source.replace(old, new)
                exec(source, scope)
    os.chdir(ROOT)
    return scope


def floats(values):
    return [round(float(v), 8) for v in values]


def demand():
    g = run('2_Prevision_demande/health_retailers_demand_forecast_ridge_merged.ipynb', (2, 4, 6, 8, 10, 12, 14, 22, 29), ROOT / '2_Prevision_demande')
    train, test, model, factor = g['train'], g['test'], g['ridge'].best_estimator_, g['f_ridge']
    truth = test['y_next_qty'].sum()
    accuracy = lambda pred: 1 - np.abs(test['y_next_qty'] - pred).sum() / truth
    mine, naive = accuracy(g['forecast'](g['ridge'], test, factor)), accuracy(test['qty'])
    assert round(mine, 3) == 0.761 and round(naive, 3) == 0.733, 'not the scores of the notebook'

    features = g['FEATURES']
    prep, ridge = model.named_steps['prep'], model.named_steps['model']
    num = prep.named_transformers_['num']
    groups = [str(c) for c in prep.named_transformers_['group'].categories_[0]]
    n = len(features)

    weeks = pd.concat([train, test]).drop_duplicates('week_start')
    # Measures the visitor does not set follow the one they set, as observed over the real weeks.
    linked = {}
    for follower, leader in (('w_temp_min', 'w_temp_mean'), ('w_temp_max', 'w_temp_mean'), ('w_rainy_days', 'w_rain_mm'),
                             ('w_radiation_mj', 'w_sunshine_h'), ('e_resp_infection', 'e_flu')):
        slope, base = np.polyfit(weeks[leader], weeks[follower], 1)
        linked[follower] = [leader, *floats((slope, base))]
    external = g['EXTERNAL']
    months = {}
    for month, rows in weeks.groupby(weeks['week_start'].dt.month):
        middle = rows.sort_values('week_start').iloc[len(rows) // 2]
        months[int(month)] = {**{c: round(float(rows[c].median()), 1) for c in external},
                              **{c: round(float(middle[c]), 4) for c in ('next_week_sin', 'next_week_cos')}}
    usual = train.groupby('group')[['r_docs', 'log_price', 'counter_share_pct']].median().fillna(train[['log_price', 'counter_share_pct']].median())
    limits = {c: floats((train[c].min(), train[c].max())) for c in ('log_qty', 'r_lag1', 'r_lag3', 'r_ma4')}
    limits |= {c: floats((weeks[c].min(), weeks[c].max())) for c in external}

    rng = np.random.default_rng(1)
    sample = pd.DataFrame({c: rng.uniform(train[c].min(), train[c].max(), 12) for c in features})
    sample['group'] = [groups[i % len(groups)] for i in range(12)]
    sample['qty'] = np.expm1(sample['log_qty'])
    samples = [{'features': dict(zip(features, floats(row[features]))), 'group': row['group'], 'units': round(float(u), 6)}
               for (_, row), u in zip(sample.iterrows(), g['forecast'](g['ridge'], sample, factor))]
    return {
        'features': features, 'mean': floats(num.named_steps['scale'].mean_), 'scale': floats(num.named_steps['scale'].scale_),
        'coef': floats(ridge.coef_[:n]), 'groups': dict(zip(groups, floats(ridge.coef_[n:]))), 'intercept': floats([ridge.intercept_])[0],
        'factor': round(factor, 8), 'accuracy': round(mine, 3), 'naive': round(naive, 3), 'testWeeks': int(test['week_start'].nunique()),
        'linked': linked, 'limits': limits, 'months': months,
        'usual': {k: dict(zip(usual.columns, floats(v))) for k, v in zip(usual.index, usual.to_numpy())},
    }, samples


# K-Means label -> name and action, as written in the report (table segment_client).
SEGMENTS = [
    ('Grands comptes', 'Fidéliser : suivi personnalisé', 4),
    ('Achat isolé ancien', 'Relancer une dernière fois', 5),
    ('Particuliers occasionnels', 'Proposer une offre de réachat', 17),
    ('Petits laboratoires', 'Proposer un réassort régulier', 16),
    ('Ponctuels, type inconnu', 'Compléter la fiche, puis relancer', 12),
    ('Gros paniers récents', 'Transformer en client régulier', 6),
]


def segments():
    with tempfile.TemporaryDirectory() as tmp:   # the notebook writes its charts and tables next to itself
        g = run('1_KMeans_clients/health_retailers_customer_segmentation_complete_commented.ipynb', range(29), tmp)
    c, km, prep = g['c'], g['km'], g['preprocessor']
    assert c['segment'].value_counts().sort_index().tolist() == [s[2] for s in SEGMENTS], 'segments changed: check SEGMENTS'
    log, plain = g['log_cols'], g['plain_cols']
    scalers = [prep.named_transformers_[k].named_steps['scale'] for k in ('log', 'plain')]

    rng = np.random.default_rng(1)
    kept = log + plain
    low, high = c[kept].astype(float).min(), c[kept].astype(float).quantile(0.95)
    sample = pd.DataFrame({k: rng.uniform(low[k], high[k], 24) for k in kept})
    labels = km.predict(prep.transform(sample))
    samples = [{'features': dict(zip(kept, floats(row))), 'segment': SEGMENTS[k][0]} for row, k in zip(sample[kept].to_numpy(), labels)]
    return {
        'features': kept, 'log': log, 'mean': floats(np.concatenate([s.mean_ for s in scalers])),
        'scale': floats(np.concatenate([s.scale_ for s in scalers])),
        'segments': [{'name': n, 'action': a, 'center': floats(center)} for (n, a, _), center in zip(SEGMENTS, km.cluster_centers_)],
    }, samples


def isolation(iso, prep, num, train, encoded, alerts):
    """An Isolation Forest as plain numbers, and its trees."""
    scaler = prep.named_transformers_['num'].named_steps['scaler']

    # Average path still to go in a leaf of n operations, same formula as scikit-learn.
    def rest(n):
        return 0 if n <= 1 else 1 if n == 2 else 2 * (np.log(n - 1) + np.euler_gamma) - 2 * (n - 1) / n

    trees = []
    for estimator in iso.estimators_:
        t, depth = estimator.tree_, np.zeros(estimator.tree_.node_count)
        for i in np.flatnonzero(t.feature >= 0):
            assert t.children_left[i] == i + 1
            depth[[t.children_left[i], t.children_right[i]]] = depth[i] + 1
        leaf = t.feature < 0
        # One node = column, threshold, right child; the left child is the next node. A leaf = -1, path length, 0.
        value = np.where(leaf, depth + [rest(n) for n in t.n_node_samples], t.threshold)
        trees.append([np.where(leaf, -1, t.feature).tolist(), [round(float(v), 6) for v in value],
                      np.where(leaf, 0, t.children_right).tolist()])
    return {
        'features': num, 'mean': floats(scaler.mean_), 'scale': floats(scaler.scale_),
        'usual': {c: round(float(train[c].median()), 6) for c in num},
        'offset': round(float(iso.offset_), 8), 'path': round(float(rest(iso.max_samples_)), 8),
        'percentiles': floats(np.percentile(iso.decision_function(encoded), range(101))),
        'alerts': round(alerts, 4),
    }, trees


def isolation_samples(iso, prep, num, train, categories):
    """Made-up rows to compare the site with Python; `on` = the one-hot columns that are 1."""
    rng = np.random.default_rng(1)
    low, high = train[num].quantile(0.001), train[num].quantile(0.999)
    sample = pd.DataFrame({c: rng.uniform(low[c], high[c], 24) for c in num})
    for c, values in categories.items():
        sample[c] = [values[i % len(values)] for i in range(24)]
    encoded = prep.transform(sample)
    return [{'features': dict(zip(num, floats(row))), 'on': [int(k) for k in len(num) + np.flatnonzero(code[len(num):])], 'score': round(float(s), 6)}
            for row, code, s in zip(sample[num].to_numpy(), encoded, iso.decision_function(encoded))]


def cash():
    data = ROOT / 'Bi-and-ML-Project/work/data'
    with tempfile.TemporaryDirectory() as tmp:   # the notebook writes its charts and tables next to itself
        g = run('4_Anomalies_caisse/health_retailers_cash_anomaly_v2_executed.ipynb', (3, 5, 8, 11, 15, 18, 21, 23, 29), tmp,
                [(r"Path(r'C:\Users\firas\Downloads\Healthcare\Healthcare')", f'Path({str(data)!r})'), ("/ 'fichiers'", "/ 'original'")])
    train, holdout, iso, prep, num = g['train'], g['holdout'], g['iso'], g['preprocessor'], g['num_cols']
    assert (int(holdout['flagged_for_review'].sum()), len(holdout)) == (35, 1942), 'not the alerts of the notebook'
    columns = list(g['names'])

    # Only the two busy tills: the others have at most 40 operations. Their names are people's names, so they are numbered.
    names = sorted(train['cashier'].value_counts().index[:2])
    tills = {}
    for number, name in enumerate(names, 1):
        amount = train.loc[train['cashier'] == name, 'amount']
        tills[str(number)] = {'column': columns.index(f'cat__cashier_{name}'), 'median': round(float(amount.median()), 2),
                              'mean': round(float(amount.mean()), 2), 'std': round(float(amount.std()), 2)}
    model, trees = isolation(iso, prep, num, train, g['X_train'], 35 / 1942)
    return {**model, 'tills': tills}, trees, isolation_samples(iso, prep, num, train, {'cashier': names})


def sales():
    with tempfile.TemporaryDirectory() as tmp:
        g = run('5_Ventes_a_controler/health_retailers_sales_anomaly_complete_commented.ipynb', (5, 7, 10, 13, 16, 19, 22, 25, 31), tmp)
    train, holdout, iso, prep, num = g['train'], g['holdout'], g['model'], g['preprocessor'], g['num_cols']
    assert (int(holdout['flagged_for_review'].sum()), len(holdout)) == (84, 5140), 'not the alerts of the notebook'
    columns = list(g['names'])
    column = lambda kind, value: columns.index(f'cat__{kind}_{value}')

    # The three sellers with the longest history, numbered: their names are people's names.
    names = list(train['seller'].value_counts().index[:3])
    channels = ['counter', 'delivery_note', 'invoice']
    families = sorted(train['family'].unique())
    history = pd.DataFrame({'mean': g['past_mean'], 'std': g['past_std']}).query('std > 0').median()
    model, trees = isolation(iso, prep, num, train, g['X_train'], 84 / 5140)
    return {
        **model,
        'sellers': {str(i): {'column': column('seller', n), 'discount': round(float(train.loc[train['seller'] == n, 'seller_past_avg_discount'].iloc[-1]), 4)}
                    for i, n in enumerate(names, 1)},
        'channels': {c: column('channel', c) for c in channels}, 'families': {c.replace('_', ' '): column('family', c) for c in families},   # same spelling as the demand model
        # Quantity history of a typical product, since the visitor does not choose a real one.
        'quantity': {k: round(float(v), 4) for k, v in history.items()},
        'limits': {c: floats((train[c].min(), train[c].max())) for c in ('price_gap_vs_product_pct', 'qty_z_vs_product')},
    }, trees, isolation_samples(iso, prep, num, train, {'channel': channels, 'seller': names, 'family': families})


def write(path, data):
    (SITE / path).write_text(json.dumps(data, ensure_ascii=False, indent=1) + '\n', encoding='utf8')


d, d_samples = demand()
s, s_samples = segments()
c, c_trees, c_samples = cash()
v, v_trees, v_samples = sales()
write('server/models.json', {'demand': d, 'segments': s, 'cash': c, 'sales': v})
write('server/models.samples.json', {'demand': d_samples, 'segments': s_samples, 'cash': c_samples, 'sales': v_samples})
for name, trees in (('cash', c_trees), ('sales', v_trees)):
    (SITE / f'server/{name}-forest.json').write_text('[\n' + ',\n'.join(json.dumps(t, separators=(',', ':')) for t in trees) + '\n]\n', encoding='utf8')
order = (10, 11, 12, 1, 2, 3, 4)
keep = ('w_temp_mean', 'w_rain_mm', 'w_sunshine_h', 'e_flu', 'e_diarrhoea')
write('src/months.json', [{'month': m, **{k: d['months'][m][k] for k in keep}} for m in order])
print('forecast accuracy', d['accuracy'], 'naive', d['naive'], '|', len(s['segments']), 'segments |', len(c_trees), '+', len(v_trees), 'trees')
print({k: v for k, v in d['limits'].items()})
