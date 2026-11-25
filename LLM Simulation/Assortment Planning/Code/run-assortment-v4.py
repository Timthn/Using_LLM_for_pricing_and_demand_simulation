import argparse
import base64
import hashlib
import json
import os
import random
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path


ROOT = Path(__file__).resolve().parents[2]
MENUS = {'Rose only': [('R', 27.82)], 'White only 27.07': [('W', 27.07)],
         'White only 32.05': [('W', 32.05)], 'Both 27.07': [('R', 27.82), ('W', 27.07)],
         'Both 32.05': [('R', 27.82), ('W', 32.05)]}
SYSTEM = ('You are the shopper described by the profile. Decide as you would on a normal shopping day. '
          'Buying one item or continuing to browse are equally valid responses. Return only JSON.')
PROMPT = ('On a regular shopping day in Singapore, you click on an ad for a crystal bracelet and '
          'see the listing or listings below. You have never purchased from this shop. Age: {age}. '
          'Gender: {gender}. Occupation or current status: {occupation}. Crystal jewellery purchase '
          'history: {purchase_experience}. Viewing time in Singapore: {viewing_time}. '
          'Review every listing and its supplier photo before deciding. Consider appearance, total price, '
          'wrist fit, delivery and returns. Keep unknown personal measurements uncertain. '
          'Letters identify listings only. Choose at most one bracelet based on your preferences, '
          'or continue browsing without buying. Return JSON with choice ({labels} or NONE) and a short reason.')
MODEL = 'deepseek-flash'


def image_path(sku, price):
    slug = 'mozambique-rose-quartz' if sku == 'R' else 'white-phantom-quartz'
    return ROOT / 'screenshots' / f'{slug}_sgd-{price:.2f}_v4.png'


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--live', action='store_true')
    parser.add_argument('--white-grid', action='store_true')
    parser.add_argument('--white-candidate', type=float)
    parser.add_argument('--workers', type=int, choices=range(1,11), default=4)
    args = parser.parse_args()
    if args.white_candidate is not None:
        price = args.white_candidate
        assert 23 <= price <= 42 and price not in (27.07, 32.05)
        menus = {f'White only {price:.2f}': [('W', price)], f'Both {price:.2f}': [('R', 27.82), ('W', price)]}
        name = 'white-candidate'
    elif args.white_grid:
        menus = {f'White only {price:.2f}': [('W', price)] for price in (23, 37, 42)}
        name = 'white-price-grid'
    else:
        menus = MENUS
        name = 'v4-paired'
    personas = json.loads((ROOT / 'Personas.json').read_text(encoding='utf-8'))
    options = {item for menu in menus.values() for item in menu}
    assets = {item: image_path(*item).read_bytes() for item in options}
    images = {item: 'data:image/png;base64,' + base64.b64encode(data).decode() for item, data in assets.items()}
    metadata = dict(model=MODEL, thinking='enabled', reasoning_effort='low', menus=menus,
                    system=SYSTEM, prompt=PROMPT, personas=personas,
                    assets={image_path(*item).name: hashlib.sha256(data).hexdigest() for item, data in assets.items()})
    digest = hashlib.sha256(json.dumps(metadata, sort_keys=True).encode()).hexdigest()[:12]
    out = ROOT / 'Assortment Planning' / 'local-runs' / f'{name}-{digest}'
    trials = [(name, 'swapped' if reverse else 'default', persona, list(reversed(menu)) if reverse else menu)
              for name, menu in menus.items() for persona in personas
              for reverse in (range(2) if len(menu) == 2 else range(1))]
    assert len({p['persona_id'] for p in personas}) == 30 and len(trials) == (210 if menus == MENUS else 90)
    random.Random(4420).shuffle(trials)
    print(f'{len(trials)} scheduled choices | {out}', flush=True)
    if not args.live:
        return
    from openai import OpenAI
    key = os.getenv('DEEPSEEK_API_KEY') or os.getenv('DeepseekIEDA4000I_API_KEY')
    if not key:
        raise SystemExit('DeepSeek credential is unavailable.')
    out.mkdir(parents=True, exist_ok=True)
    (out / 'run-settings.json').write_text(json.dumps(metadata, indent=2), encoding='utf-8')
    log = out / 'responses.jsonl'
    done = {(row['menu'], row['order'], row['persona'])
            for row in map(json.loads, log.read_text(encoding='utf-8').splitlines())} if log.exists() else set()
    with OpenAI(api_key=key, base_url='https://api.deepseek.com', timeout=95, max_retries=1) as client:
        def submit(trial):
            name, order, persona, menu = trial
            labels = 'AB'[:len(menu)]
            content = [{'type': 'text', 'text': PROMPT.format(**persona, labels=' or '.join(labels))}]
            for label, item in zip(labels, menu):
                content.extend([{'type': 'text', 'text': f'Option {label}'},
                                {'type': 'image_url', 'image_url': {'url': images[item], 'detail': 'high'}}])
            choice_map = dict(zip(labels, (item[0] for item in menu))) | {'NONE': 'N'}
            for _ in range(2):
                response = client.chat.completions.create(
                    model=MODEL, messages=[{'role': 'system', 'content': SYSTEM}, {'role': 'user', 'content': content}],
                    max_tokens=2048, response_format={'type': 'json_object'}, reasoning_effort='low',
                    extra_body={'thinking': {'type': 'enabled'}})
                result = response.choices[0]
                try:
                    answer = json.loads(result.message.content or '')
                    choice = choice_map[answer['choice'].strip().upper()]
                    reason = answer['reason'].strip()
                except (ValueError, KeyError, TypeError, AttributeError):
                    continue
                if reason and result.finish_reason == 'stop':
                    return dict(menu=name, order=order, persona=persona['persona_id'], choice=choice,
                                reason=reason, response_id=response.id, model=response.model,
                                thinking_observed=bool(getattr(result.message, 'reasoning_content', None)))
            raise ValueError('Unparseable response after retry')

        remaining = [trial for trial in trials if (trial[0], trial[1], trial[2]['persona_id']) not in done]
        failures = []
        with ThreadPoolExecutor(max_workers=args.workers) as pool, log.open('a', encoding='utf-8') as handle:
            futures = {pool.submit(submit, trial): trial for trial in remaining}
            for future in as_completed(futures):
                trial = futures[future]
                try:
                    row = future.result()
                except Exception as error:
                    failures.append((trial[0], trial[1], trial[2]['persona_id'], type(error).__name__,
                                     getattr(error, 'status_code', None)))
                    if len(failures) == 1:
                        print(f'First failure: {failures[0]}', flush=True)
                    if len(failures) >= 4 and not done and len({item[3] for item in failures}) == 1:
                        for pending in futures:
                            pending.cancel()
                        break
                    continue
                handle.write(json.dumps(row, ensure_ascii=False) + '\n')
                handle.flush()
                done.add((row['menu'], row['order'], row['persona']))
                if len(done) % 15 == 0:
                    print(f'{len(done)}/{len(trials)} valid choices', flush=True)
    if len(done) != len(trials):
        raise SystemExit(f'{len(done)}/{len(trials)} valid choices. Failures: {failures[:5]}')


if __name__ == '__main__':
    main()
