from pathlib import Path
import json

import matplotlib

matplotlib.use('Agg')
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
from scipy.special import expit
from scipy.optimize import minimize
from scipy.stats import norm


ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / 'local-runs'
OUT = ROOT / 'Results v4' / 'White Standalone Pricing'
SOURCES = (RAW / 'v4-paired-30413ada64d8' / 'responses.jsonl',
           RAW / 'white-price-grid-b49da70b1e26' / 'responses.jsonl')
PRICES = (23, 27.07, 32.05, 37, 42)
FIXED = 43 / (1.1124 / .2156) + 1.41


def fit(data, center):
    x = np.column_stack([np.ones(len(data)), data.price.to_numpy() - center])
    y = data.buy.to_numpy()
    def objective(beta):
        eta = x @ beta
        return np.logaddexp(0,eta).sum() - y @ eta, x.T @ (expit(eta)-y)
    result = minimize(objective,[0.,0.],jac=True,method='BFGS')
    assert np.max(np.abs(objective(result.x)[1])) < 1e-4
    return result.x, x, y


def main():
    observations = []
    for file in SOURCES:
        for row in map(json.loads, file.read_text(encoding='utf-8').splitlines()):
            if row['menu'].startswith('White only'):
                observations.append(dict(persona=row['persona'], price=float(row['menu'].split()[-1]),
                                         buy=int(row['choice'] == 'W'), thinking=row['thinking_observed']))
    data = pd.DataFrame(observations).sort_values(['price', 'persona'])
    assert len(data) in (149,150) and data['thinking'].all() and not data.duplicated(['persona','price']).any()
    assert set(data.price) == set(PRICES) and data.persona.nunique() == 30
    missing = sorted(set((p,price) for p in data.persona.unique() for price in PRICES)
                     - set(zip(data.persona,data.price)))
    assert len(missing)==150-len(data)
    center = data.price.mean()
    beta,x,y=fit(data,center)
    transform = np.array([[1,-center],[0,1]])
    coefficients = transform @ beta
    prob = expit(x @ beta)
    bread = np.linalg.inv(x.T @ (x*(prob*(1-prob))[:,None]))
    scores = x*(y-prob)[:,None]
    cluster_scores = np.stack([scores[data.persona.to_numpy()==persona].sum(axis=0) for persona in data.persona.unique()])
    n, groups = len(data), len(cluster_scores)
    vcov = transform @ bread @ (cluster_scores.T @ cluster_scores) @ bread @ transform.T
    errors = np.sqrt(np.diag(vcov) * groups/(groups-1) * (n-1)/(n-2))
    p_values = 2*norm.sf(np.abs(coefficients/errors))
    counts = data.groupby('price').buy.agg(['sum','count','mean']).reset_index().rename(
        columns={'sum':'buys','count':'personas','mean':'observed_buy_share'})
    prices = np.arange(round(100*min(PRICES)), round(100*max(PRICES))+1) / 100
    q = expit(coefficients[0] + coefficients[1] * prices)
    curve = pd.DataFrame(dict(price_sgd=prices, predicted_buy_share=q, revenue_per_1000=1000*q*prices,
                              contribution_per_1000=1000*q*(.61*prices-FIXED)))
    picks = []
    for metric in ['revenue_per_1000', 'contribution_per_1000']:
        best = curve.loc[curve[metric].idxmax()].to_dict()
        best.update(objective=metric, at_boundary=best['price_sgd'] in (min(PRICES), max(PRICES)))
        picks.append(best)
    OUT.mkdir(parents=True, exist_ok=True)
    counts.to_csv(OUT / 'observed-by-price.csv',index=False)
    curve.to_csv(OUT / 'fitted-pricing-grid.csv',index=False)
    pd.DataFrame(picks).to_csv(OUT / 'white-pricing-optima.csv',index=False)
    pd.DataFrame({'term':['Intercept','Price'],'estimate':coefficients,'cluster_se':errors,'p_value':p_values}).to_csv(OUT / 'logit-coefficients.csv',index=False)
    if missing:
        persona, price = missing[0]
        bounds = []
        for decision in (0,1):
            filled = pd.concat([data, pd.DataFrame([dict(persona=persona,price=price,buy=decision,thinking=False)])])
            fitted = transform @ fit(filled,center)[0]
            share = expit(fitted[0]+fitted[1]*prices)
            bounds.append(dict(persona=persona,missing_price=price,assumed_decision=decision,
                               revenue_optimum=prices[np.argmax(share*prices)],
                               contribution_optimum=prices[np.argmax(share*(.61*prices-FIXED))]))
        pd.DataFrame(bounds).to_csv(OUT / 'missing-response-sensitivity.csv',index=False)
    figure, axes = plt.subplots(2,1,figsize=(9,6.5),layout='constrained',sharex=True)
    axes[0].plot(prices,q*100,color='#276e68',label='Binary Logit')
    axes[0].scatter(counts.price,counts.observed_buy_share*100,color='#a75d47',zorder=3,label='Observed share')
    for row in counts.itertuples():
        axes[0].annotate(f'{int(row.buys)}/{int(row.personas)}',(row.price,row.observed_buy_share*100),xytext=(0,7),
                         textcoords='offset points',ha='center')
    axes[0].set(title='White Phantom Quartz | Standalone pricing',ylabel='Synthetic purchase share (%)',ylim=(0,105))
    for index,(metric,color,label) in enumerate([('revenue_per_1000','#276e68','Revenue'),
                                                ('contribution_per_1000','#a75d47','Contribution')]):
        winner=picks[index]
        axes[1].plot(prices,curve[metric],color=color,label=f"{label} max at S${winner['price_sgd']:.2f}")
        axes[1].scatter(winner['price_sgd'],winner[metric],color=color,zorder=3)
    axes[1].set(xlabel='Standalone item price (SGD)',ylabel='SGD per 1,000 modeled visits')
    for ax in axes:
        ax.spines[['top','right']].set_visible(False)
        ax.legend(frameon=False)
        ax.grid(axis='y',alpha=.22)
    figure.savefig(OUT/'White Standalone Pricing.png',dpi=165)
    print(counts.to_string(index=False)); print(pd.DataFrame(picks).to_string(index=False))
    print(f'Price coefficient {coefficients[1]:.4f}; clustered p-value {p_values[1]:.4g}')


if __name__ == '__main__':
    main()
