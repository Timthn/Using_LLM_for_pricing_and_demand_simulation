# Final analysis scripts

[Final Analysis.ipynb](../../../Final%20Analysis.ipynb) verifies and summarizes the published workbooks with Python and `openpyxl`. It runs offline and is the easiest entry point for presentation work.

The scripts here preserve the generation workflow:

- `render-vision-inputs.cjs` renders price-specific v4 inputs from the product page mockups using Node.js, Playwright, and Chrome.
- `evaluate-supplier-logit.py` evaluates the rose supplier-photo runs. It uses Python with NumPy, pandas, SciPy, scikit-learn and statsmodels, the local run exports, and `Optimal Pricing Analysis/Supplier Photo Simulation/inputs.json` to locate both runs.
- `build-revenue-optimum-workbook.mjs` uses the fitted rose model parameters and `@oai/artifact-tool` to generate the standalone rose revenue workbook. Pass the directory containing the Node package as the first argument.
- `run-assortment-v4.py` constructs and validates the five-menu paired design and the white-only price grid using the local v4 images and persona file. It is a dry run by default. The `--live` flag makes paid requests and requires a DeepSeek credential configured in the process environment.
- `summarize-v4.py`, `fit-white-pricing.py`, and `plot-simulated-choices.py` produce the economic summaries, the fitted white standalone results and the choice-share visuals using local JSONL logs. The white fit uses SciPy in addition to NumPy, pandas and Matplotlib.
- `build-v4-workbook.mjs` builds the formula-driven assortment and sensitivity workbook from the archived run and analysis outputs. Pass the directory containing `@oai/artifact-tool` as the first argument.

For regeneration, run from the repository root with the original v4 input assets and `local-runs/` files from the project workspace. Paid requests are unnecessary when using the archived runs. The published Excel workbooks and charts can be read without local credentials or API access.
