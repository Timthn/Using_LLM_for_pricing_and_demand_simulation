import csv
import json
from collections import Counter
from pathlib import Path

import matplotlib

matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.patches import Patch
from matplotlib.ticker import PercentFormatter


ROOT = Path(__file__).resolve().parents[1]
RESULTS = ROOT / 'Results v4'
RUN = ROOT / 'local-runs' / 'v4-paired-30413ada64d8' / 'responses.jsonl'
CHOICES = {'R': ('Rose quartz', '#a24662', 'white'),
           'W': ('White phantom', '#2c6f80', 'white'),
           'N': ('No purchase', '#dce3e9', '#243946')}
LABELS = {'Rose only': 'Rose only · S$27.82',
          'White only 27.07': 'White only · S$27.07',
          'White only 32.05': 'White only · S$32.05',
          'Both 27.07': 'Both · White S$27.07',
          'Both 32.05': 'Both · White S$32.05'}


def plot_panel(axis, groups, title):
    for index, (label, group) in enumerate(groups):
        counts = Counter(row['choice'] for row in group)
        cumulative = 0
        for key, (_, color, ink) in CHOICES.items():
            n = counts[key]
            if not n:
                continue
            share = n / len(group)
            axis.barh(index, share, left=cumulative, height=.65, color=color,
                      edgecolor='white', linewidth=.7, zorder=3)
            if share >= .08:
                axis.text(cumulative + share / 2, index, f'{n} ({share:.0%})', ha='center', va='center',
                          color=ink, fontweight='semibold', fontsize=9)
            elif key == 'N':
                axis.text(1.012,index,f'{n} ({share:.0%})',ha='left',va='center',color='#465969',fontsize=9)
            else:
                axis.text(cumulative+share/2,index,str(n),ha='center',va='center',color=ink,fontsize=8)
            cumulative += share
        assert abs(cumulative - 1) < 1e-12
    axis.set_yticks(range(len(groups)), [label for label, _ in groups], fontsize=10)
    axis.invert_yaxis()
    axis.set_xlim(0, 1.085)
    axis.set_xticks([0,.25,.5,.75,1])
    axis.xaxis.set_major_formatter(PercentFormatter(1, decimals=0))
    axis.set_title(title, loc='left', color='#243946', fontweight='bold', fontsize=12, pad=10)
    axis.spines[:].set_visible(False)
    axis.tick_params(axis='both', length=0, pad=7, colors='#465969')
    axis.grid(axis='x', color='#e6ebef', zorder=0)
    axis.set_axisbelow(True)


def main():
    rows = [json.loads(line) for line in RUN.read_text(encoding='utf-8').splitlines()]
    assert len({(r['menu'], r['persona'], r['order']) for r in rows}) == len(rows) == 210
    with (RESULTS / 'assortment-comparison.csv').open(newline='', encoding='utf-8') as handle:
        summary = list(csv.DictReader(handle))
    menus = []
    for item in summary:
        menu = item['menu']
        group = [row for row in rows if row['menu'] == menu]
        assert len(group) == int(item['requests'])
        for sku, field in zip('RWN', ('rose_share', 'white_share', 'no_buy_share')):
            assert abs(sum(row['choice'] == sku for row in group) / len(group) - float(item[field])) < 1e-12
        menus.append((f'{LABELS[menu]}   (n={len(group)})', group))
    orders = []
    for menu in ('Both 27.07', 'Both 32.05'):
        for code, first in [('default', 'Rose first'), ('swapped', 'White first')]:
            group = [row for row in rows if row['menu'] == menu and row['order'] == code]
            assert len(group) == 30
            orders.append((f'White S${menu.split()[-1]} · {first}', group))

    fig, axes = plt.subplots(2, 1, figsize=(11.5, 7.0), gridspec_kw={'height_ratios': [1.15, 1]})
    fig.subplots_adjust(left=.27, right=.97, bottom=.105, top=.845, hspace=.55)
    fig.text(.045,.956,'Simulated shopper choices', fontsize=25, fontweight='bold', color='#243946')
    fig.text(.047,.908,'DeepSeek Thinking ON  ·  30 synthetic personas  ·  210 responses', fontsize=11, color='#465969')
    legend = [Patch(facecolor=color, label=label) for label, color, _ in CHOICES.values()]
    fig.legend(handles=legend, loc='upper right', bbox_to_anchor=(.97,.971), frameon=False, ncol=3, fontsize=10)
    plot_panel(axes[0], menus, 'Choices by assortment')
    plot_panel(axes[1], orders, 'Dual-product menus by display order · 30 responses per row')
    fig.text(.27,.027,'Dual menus show each profile both orders. These are synthetic choices, not store conversions.',
             fontsize=10,color='#465969')
    target = RESULTS / 'Simulated Choice Shares.png'
    fig.savefig(target, dpi=170, facecolor='white')
    print(f'Verified {len(rows)} responses against the result CSV. Saved {target}')


if __name__ == '__main__':
    main()
