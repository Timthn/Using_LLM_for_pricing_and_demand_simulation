from pathlib import Path
import json

import numpy as np
import pandas as pd
from scipy.special import expit
from sklearn.metrics import brier_score_loss, log_loss, roc_auc_score
from sklearn.model_selection import GroupKFold
from statsmodels.genmod.families import Binomial
from statsmodels.genmod.generalized_linear_model import GLM


out = Path('Optimal Pricing Analysis/Supplier Photo Simulation')
paths = json.loads((out / 'inputs.json').read_text(encoding='utf-8'))['runs']

features = {
    'Intercept only': [],
    'Order only': ['buy_first'],
    'Price + order': ['price_sgd', 'buy_first'],
}
metrics, full_coefficients, predictions, equations, coverage = [], [], [], [], []


def design(frame, columns):
    x = frame[columns].copy()
    x.insert(0, 'const', 1.0)
    return x


for mode, run in paths.items():
    file = Path(run) / 'responses.csv'
    data = pd.read_csv(file).sort_values(['persona_id', 'price_sgd']).reset_index(drop=True)
    groups = data['persona_id']
    assert len(data) == 150 and groups.nunique() == 30
    assert data[['photo_detail', 'description_detail']].notna().all().all()
    coverage.append({'mode': mode, 'responses': len(data),
                     'photo_reported_unreadable': data['photo_detail'].str.contains('unreadable', case=False).sum(),
                     'description_reported_unreadable': data['description_detail'].str.contains('unreadable', case=False).sum()})
    rows = data[['persona_id', 'price_sgd', 'buy_first', 'decision']].copy()
    rows.insert(0, 'mode', mode)
    rows['fold'] = -1
    splits = list(GroupKFold(n_splits=5).split(data, data.decision, groups=groups))
    for fold, (train, test) in enumerate(splits, 1):
        assert set(groups.iloc[train]).isdisjoint(groups.iloc[test])
        rows.loc[test, 'fold'] = fold
    for label, columns in features.items():
        x = design(data, columns)
        estimate = np.empty(len(data))
        for train, test in splits:
            fit = GLM(data.decision.iloc[train], x.iloc[train], family=Binomial()).fit()
            estimate[test] = fit.predict(x.iloc[test])
        rows[label + ' probability'] = estimate
        metrics.append({'mode': mode, 'model': label, 'personas': groups.nunique(),
                        'group_folds': 5, 'roc_auc': roc_auc_score(data.decision, estimate),
                        'brier': brier_score_loss(data.decision, estimate),
                        'log_loss': log_loss(data.decision, estimate)})
    predictions.append(rows)

    x = design(data, features['Price + order'])
    fit = GLM(data.decision, x, family=Binomial()).fit(cov_type='cluster', cov_kwds={'groups': groups})
    assert fit.converged and np.isfinite(fit.params).all()
    report = pd.DataFrame({'coefficient': fit.params, 'cluster_se': fit.bse, 'p_value': fit.pvalues,
                           'ci95_low': fit.conf_int()[0], 'ci95_high': fit.conf_int()[1]})
    report.index.name = 'term'
    report = report.reset_index()
    report.insert(0, 'mode', mode)
    full_coefficients.append(report)
    a, b, c = fit.params
    price_min, price_max = data.price_sgd.min(), data.price_sgd.max()
    equations.append({'mode': mode, 'intercept': a, 'price_coefficient_per_sgd': b,
                      'buy_first_coefficient': c, 'price_min_sgd': price_min, 'price_max_sgd': price_max,
                      'visits_reference': 1000})
    curve = pd.read_csv(Path(run) / 'demand-curve.csv')
    eta = a + b * curve.price_sgd
    assert np.allclose((expit(eta) + expit(eta + c)) / 2, curve.purchase_probability)

evaluation = pd.DataFrame(metrics)
coefficient_table = pd.concat(full_coefficients, ignore_index=True)
functions = pd.DataFrame(equations)
evaluation.to_csv(out / 'logit-grouped-validation.csv', index=False)
coefficient_table.to_csv(out / 'logit-clustered-coefficients.csv', index=False)
pd.concat(predictions, ignore_index=True).to_csv(out / 'logit-holdout-predictions.csv', index=False)
functions.to_csv(out / 'demand-function-parameters.csv', index=False)
pd.DataFrame(coverage).to_csv(out / 'product-observation-coverage.csv', index=False)

lines = [
    '# Supplier-photo demand functions', '',
    'p is price in SGD, s=1 when Buy is listed first, and sigma(x)=1/(1+exp(-x)).',
    'Conditional buy probability is sigma(a + b*p + c*s).',
    'For N qualified visits and balanced option order, D(p)=N/2 * [sigma(a + b*p) + sigma(a + b*p + c)].',
    'The tested price range is S$15.99 to S$32.00.', '',
]
for record in equations:
    lines.append(f"- {record['mode']}: a={record['intercept']:.6f}, "
                 f"b={record['price_coefficient_per_sgd']:.6f}, c={record['buy_first_coefficient']:.6f}.")
lines += ['', 'Grouped five-fold validation holds out entire personas. This measures prediction of synthetic choices.'
           ' Brier score and log loss are smaller when better. ROC AUC is larger when better.',
          'Coefficient standard errors cluster the repeated choices by persona.']
(out / 'Demand Functions.md').write_text('\n'.join(lines) + '\n', encoding='utf-8')
print(evaluation.round(4).to_string(index=False))
print(coefficient_table.round(4).to_string(index=False))
print(functions.round(5).to_string(index=False))
