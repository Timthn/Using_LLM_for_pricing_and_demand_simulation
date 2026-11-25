import csv
import json
import sys
from collections import Counter
from itertools import product
from pathlib import Path

import matplotlib

matplotlib.use('Agg')
import matplotlib.pyplot as plt


ROOT = Path(__file__).resolve().parents[1]
RUN = ROOT / 'local-runs' / 'v4-paired-30413ada64d8'
OUT = ROOT / 'Results v4'
LABELS = ['Rose only', 'White only 27.07', 'White only 32.05', 'Both 27.07', 'Both 32.05']
PRICES = [(27.82, 0), (0, 27.07), (0, 32.05), (27.82, 27.07), (27.82, 32.05)]
FX = 1.1124 / .2156
COST = (22.2 / FX + 1.41, 43 / FX + 1.41)
PLATFORM = .24
ADS = .15
CLICKS = 1000
CPC = .30  # Illustration, not an observed rate.


def save_csv(name, rows):
    with (OUT / name).open('w', newline='', encoding='utf-8') as handle:
        writer = csv.DictWriter(handle, fieldnames=list(rows[0]))
        writer.writeheader()
        writer.writerows(rows)


def main():
    rows = [json.loads(line) for line in (RUN / 'responses.jsonl').read_text(encoding='utf-8').splitlines()]
    if len(sys.argv) == 3:
        candidate = float(sys.argv[1])
        LABELS.extend([f'White only {candidate:.2f}',f'Both {candidate:.2f}'])
        PRICES.extend([(0,candidate),(27.82,candidate)])
        candidate_log = ROOT / 'local-runs' / sys.argv[2] / 'responses.jsonl'
        rows.extend(map(json.loads, candidate_log.read_text(encoding='utf-8').splitlines()))
    keys = {(r['menu'], r['order'], r['persona']) for r in rows}
    ids = {r['persona'] for r in rows}
    expected = {(menu, order, pid) for menu in LABELS for pid in ids
                for order in (('default', 'swapped') if menu.startswith('Both') else ('default',))}
    assert len(ids) == 30 and len(rows) == len(keys) == len(expected) and keys == expected
    base = {r['persona']: r['choice'] for r in rows if r['menu'] == 'Rose only'}
    OUT.mkdir(parents=True, exist_ok=True)
    summary, transitions = [], []
    for menu, (rose, white) in zip(LABELS, PRICES):
        selected = [r for r in rows if r['menu'] == menu]
        counts = Counter(r['choice'] for r in selected)
        q = [counts[choice] / len(selected) for choice in 'RWN']
        revenue = CLICKS * (rose * q[0] + white * q[1])
        contribution = revenue * (1 - PLATFORM - ADS) - CLICKS * (q[0]*COST[0] + q[1]*COST[1])
        summary.append(dict(menu=menu, rose_price=rose, white_price=white, requests=len(selected),
                            rose_share=q[0], white_share=q[1], no_buy_share=q[2],
                            revenue=revenue, contribution=contribution))
        if menu.startswith('Both'):
            for order in ['default', 'swapped', 'balanced']:
                matching = [r for r in selected if order == 'balanced' or r['order'] == order]
                counts = Counter((base[r['persona']], r['choice']) for r in matching)
                for before, after in product('RN', 'RWN'):
                    share = counts[before, after] / len(matching)
                    transitions.append(dict(menu=menu, order=order, before=before, after=after,
                                            comparisons=len(matching), count=counts[before, after],
                                            share=share, per_1000=share * CLICKS))
    winner = max(summary, key=lambda r: r['contribution'])
    benchmark = summary[0]['rose_share']
    assert benchmark > 0
    scenarios = []
    for conversion, returns in product((.02, .035, .05), (.10, .15)):
        factor = conversion / benchmark
        planned = [CLICKS * factor * winner[f'{sku}_share'] for sku in ('rose', 'white')]
        assert sum(planned) <= CLICKS
        gross = sum(n * winner[f'{sku}_price'] for n, sku in zip(planned, ('rose', 'white')))
        retained_revenue = gross * (1 - returns)
        before_ads = retained_revenue - PLATFORM * gross - sum(n * c for n, c in zip(planned, COST))
        scenarios.append(dict(menu=winner['menu'], rose_only_target=conversion, returns=returns,
                              rose_orders=planned[0], white_orders=planned[1], gross_revenue=gross,
                              net_revenue=retained_revenue, before_ads=before_ads, example_cpc=CPC,
                              after_ads=before_ads - CPC * CLICKS, break_even_cpc=before_ads / CLICKS))
    save_csv('assortment-comparison.csv', summary)
    save_csv('paired-transitions.csv', transitions)
    save_csv('paid-traffic-scenarios.csv', scenarios)
    fig, axes = plt.subplots(2, 1, figsize=(10, 7), layout='constrained')
    axes[0].barh(LABELS[::-1], [r['revenue'] for r in summary[::-1]], color='#d8e9e7', label='Revenue')
    axes[0].barh(LABELS[::-1], [r['contribution'] for r in summary[::-1]], color='#286f67', label='Contribution')
    axes[0].set(title='Fixed-price assortment comparison', xlabel='SGD per 1,000 simulated visits')
    axes[0].legend(loc='lower right', frameon=False)
    for returns, color in [(0.10, '#286f67'), (0.15, '#af593f')]:
        subset = [r for r in scenarios if r['returns'] == returns]
        axes[1].plot([100 * r['rose_only_target'] for r in subset], [r['break_even_cpc'] for r in subset],
                     marker='o', color=color, label=f'{returns:.0%} returns')
    axes[1].axhline(CPC, color='#66757b', linestyle='--', label='Illustrative S$0.30 CPC')
    axes[1].set(title=f"Paid traffic stress test | {winner['menu']}",
                xlabel='Rose-only paid click-to-order calibration (%)', ylabel='Break-even CPC (SGD)')
    axes[1].legend(frameon=False)
    for ax in axes:
        ax.spines[['top', 'right']].set_visible(False)
        ax.grid(axis='x' if ax is axes[0] else 'y', alpha=.22)
        ax.set_axisbelow(True)
    fig.savefig(OUT / 'Assortment and Paid Traffic.png', dpi=165)
    print(f"Verified {len(rows)} choices; {sum(r['thinking_observed'] for r in rows)} with reasoning; winner: {winner['menu']}")


if __name__ == '__main__':
    main()
