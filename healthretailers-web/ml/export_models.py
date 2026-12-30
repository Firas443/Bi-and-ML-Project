"""Runs the team's own notebook cells, then writes what the site needs to predict:
server/models.json (parameters), server/models.samples.json (test values) and src/months.json (typical weather per month).
No sales row and no customer is written. Run: python ml/export_models.py"""
import contextlib, io, json, os, tempfile
from pathlib import Path

import matplotlib
matplotlib.use('Agg')
import numpy as np
import pandas as pd

SITE = Path(__file__).resolve().parents[1]
ROOT = SITE.parent
os.environ['HEALTH_RETAILERS_DATA'] = str(ROOT / 'Bi-and-ML-Project/work/data')


def run(notebook, cells, cwd):
    code = json.loads((ROOT / notebook).read_text(encoding='utf8'))['cells']
    scope = {}
    os.chdir(cwd)
    with contextlib.redirect_stdout(io.StringIO()):
        for i in cells:
            if code[i]['cell_type'] == 'code':
                exec(''.join(code[i]['source']), scope)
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


def write(path, data):
    (SITE / path).write_text(json.dumps(data, ensure_ascii=False, indent=1) + '\n', encoding='utf8')


d, d_samples = demand()
s, s_samples = segments()
write('server/models.json', {'demand': d, 'segments': s})
write('server/models.samples.json', {'demand': d_samples, 'segments': s_samples})
order = (10, 11, 12, 1, 2, 3, 4)
keep = ('w_temp_mean', 'w_rain_mm', 'w_sunshine_h', 'e_flu', 'e_diarrhoea')
write('src/months.json', [{'month': m, **{k: d['months'][m][k] for k in keep}} for m in order])
print('forecast accuracy', d['accuracy'], 'naive', d['naive'], '|', len(s['segments']), 'segments')
print({k: v for k, v in d['limits'].items()})
