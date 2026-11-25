import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import {createRequire} from "node:module";
import {pathToFileURL} from "node:url";

const require = createRequire(path.join(process.argv[2], "package.json"));
const {Workbook, SpreadsheetFile} = await import(pathToFileURL(require.resolve("@oai/artifact-tool")).href);
const out = path.resolve("Optimal Pricing Analysis/Supplier Photo Simulation");
const coefficients = (await fs.readFile(path.join(out, "demand-function-parameters.csv"), "utf8"))
  .split(/\r?\n/).find(line => line.startsWith("Thinking on,")).split(",").slice(1).map(Number);
const [intercept, slope, order, minimum, maximum, visits] = coefficients;
assert.ok(coefficientSanity());
function coefficientSanity() {
  return coefficients.length === 6 && coefficients.every(Number.isFinite) && slope < 0 && visits > 0;
}

const wb = Workbook.create();
const overview = wb.worksheets.add("Revenue Comparison");
const grid = wb.worksheets.add("Price Grid");
const navy = "#203844", teal = "#256d65", text = "#26373d", muted = "#4e626b", pale = "#eaf5f1";
const money = '"S$"#,##0.00;[Red]-"S$"#,##0.00';
function value(sheet, cell, content) { sheet.getRange(cell).values = [[content]]; }
function formula(sheet, cell, content) { sheet.getRange(cell).formulas = [[content]]; }
function merged(sheet, range, content) {
  sheet.getRange(range).merge();
  sheet.getRange(range).getCell(0, 0).values = [[content]];
}
function band(sheet, range, fill = navy) {
  const format = sheet.getRange(range).format;
  format.fill = fill;
  format.font.color = "#FFFFFF";
  format.font.bold = true;
}
function theme(sheet, area, widths) {
  sheet.showGridLines = false;
  const fmt = sheet.getRange(area).format;
  fmt.font.name = "Segoe UI";
  fmt.font.color = text;
  fmt.font.size = 11;
  widths.forEach((px, i) => {
    const col = String.fromCharCode(65 + i);
    sheet.getRange(col + ":" + col).format.columnWidthPx = px;
  });
}
theme(overview, "A1:H30", [228,98,110,124,135,134,116,242]);
theme(grid, "A1:G1606", [100,140,140,140,140,135,170]);

merged(overview, "A1:H1", "Rose Quartz | Revenue-Optimal Pricing");
band(overview, "A1:H1");
overview.getRange("A1:H1").format.rowHeight = 37;
overview.getRange("A1:H1").format.font.size = 17;
merged(overview, "A2:H2", "Thinking ON · v4 supplier photography · Binary Logit · 30 personas across five observed prices");
merged(overview, "A3:H3", "Revenue estimates use 1,000 qualified visits and a 50/50 split of buy-first and browse-first prompts.");
overview.getRange("A2:H3").format.font.color = muted;
const header = ["Strategy","Price","Buy rate","Expected units","Estimated revenue","Optimal uplift","Optimal uplift %","Price status"];
for (const row of [5,13]) {
  overview.getRange("A" + row + ":H" + row).values = [header];
  band(overview, "A" + row + ":H" + row, teal);
  overview.getRange("A" + row + ":H" + row).format.rowHeight = 26;
}
const scenarioRows = [
  [6,"Demand-model optimum",null,"Inside the tested range"],
  [7,"Cost-plus baseline",15.87,"S$0.12 below tested range"],
  [8,"Competitor-price baseline",22.40,"Interpolated between test prices"],
  [14,"Cost-plus-derived test price",15.99,"Directly simulated price"],
  [15,"Competitor-derived test price",22.99,"Directly simulated price"],
];
for (const [r, label, price, status] of scenarioRows) {
  value(overview, "A" + r, label);
  if (price !== null) value(overview, "B" + r, price);
  value(overview, "H" + r, status);
  overview.getRange("A" + r + ":H" + r).format.rowHeight = 27;
  formula(overview, "C" + r, "=(1-$B$24)/(1+EXP(-($B$21+$B$22*B@)))+$B$24/(1+EXP(-($B$21+$B$22*B@+$B$23)))".replaceAll("@", r));
  formula(overview, "D" + r, "=C" + r + "*$B$20");
  formula(overview, "E" + r, "=B" + r + "*D" + r);
  if (r !== 6) {
    formula(overview, "F" + r, "=$E$6-E" + r);
    formula(overview, "G" + r, "=$E$6/E" + r + "-1");
  }
}
overview.getRange("A6:H6").format.fill = pale;
overview.getRange("A6:H6").format.font.bold = true;
overview.getRange("A6:H6").format.rowHeight = 30;
overview.getRange("B6:B15").setNumberFormat(money);
overview.getRange("C6:C15").setNumberFormat("0.0%");
overview.getRange("D6:D15").setNumberFormat("#,##0.0");
overview.getRange("E6:F15").setNumberFormat(money);
overview.getRange("G6:G15").setNumberFormat("0.0%");
merged(overview, "A10:H10", "Uplift is the optimum minus each row’s revenue. The S$15.87 projection uses a small out-of-range extrapolation.");
merged(overview, "A12:H12", "Comparison at baseline-derived prices included in the simulation");
band(overview, "A12:H12");
merged(overview, "A17:H17", "Revenue equals price × expected units. All units and revenue are projected from synthetic purchase choices.");
merged(overview, "A18:H18", "Sources: Thinking ON v4 demand-function-parameters.csv and original project cost-plus and Shopee competitor benchmarks.");
merged(overview, "A19:H19", "Model inputs and optimization settings");
band(overview, "A19:H19");
overview.getRange("A20:B27").values = [
  ["Qualified visits",visits],["Logit intercept",intercept],["Price coefficient / SGD",slope],
  ["Buy-first coefficient",order],["Buy-first share",0.5],
  ["Lowest simulated price",minimum],["Highest simulated price",maximum],["Search increment",0.01],
];
const notes = [
  "Shared modeled exposure.", "Fitted on the Thinking ON sample.",
  "Price measured in SGD.", "Effect of displaying Buy before Keep browsing.",
  "The experiment uses equal groups for the two option orders.",
  "Lower search bound.", "Upper search bound.", "Evaluate candidate prices to the nearest cent.",
];
notes.forEach((note, i) => merged(overview, "C" + (20+i) + ":H" + (20+i), note));
overview.getRange("B21:B23").setNumberFormat("0.000000");
overview.getRange("B24").setNumberFormat("0%");
overview.getRange("B25:B27").setNumberFormat(money);
overview.getRange("B20:B24").format.fill = "#EAF3FF";
overview.getRange("B20:B24").format.font.color = "#1757A0";
overview.getRange("A20:H27").format.rowHeight = 22;

merged(grid, "A1:G1", "Price grid | maximize revenue within the simulated range");
band(grid, "A1:G1");
grid.getRange("A1:G1").format.rowHeight = 32;
merged(grid, "A2:G2", "Revenue derivative is in SGD of modeled revenue per S$1 change in price. Near zero at an interior maximum.");
grid.getRange("A4:G4").values = [["Price","Browse-first buy rate","Buy-first buy rate","Balanced buy rate","Expected units","Estimated revenue","Revenue derivative"]];
band(grid, "A4:G4", teal);
const ref = "'Revenue Comparison'!";
const lo = Math.round(minimum * 100);
const hi = Math.round(maximum * 100);
const last = 5 + hi - lo;
const prices = Array.from({length: hi - lo + 1}, (_, i) => [(lo + i)/100]);
grid.getRange("A5:A" + last).values = prices;
const gridFormulas = prices.map((_, i) => {
  const r = i + 5;
  const a = "A" + r, b = "B" + r, c = "C" + r, d = "D" + r, e = "E" + r;
  const eta = ref + "$B$21+" + ref + "$B$22*" + a;
  const mix = ref + "$B$24";
  return [
    "=1/(1+EXP(-(" + eta + ")))",
    "=1/(1+EXP(-(" + eta + "+" + ref + "$B$23)))",
    "=(1-" + mix + ")*" + b + "+" + mix + "*" + c,
    "=" + d + "*" + ref + "$B$20",
    "=" + a + "*" + e,
    "=" + ref + "$B$20*(" + d + "+" + a + "*" + ref + "$B$22*((1-" + mix + ")*" + b +
      "*(1-" + b + ")+" + mix + "*" + c + "*(1-" + c + ")))",
  ];
});
grid.getRange("B5:G" + last).formulas = gridFormulas;
grid.getRange("A5:A" + last).setNumberFormat(money);
grid.getRange("B5:D" + last).setNumberFormat("0.00%");
grid.getRange("E5:E" + last).setNumberFormat("#,##0.00");
grid.getRange("F5:G" + last).setNumberFormat(money);
const rg = "'Price Grid'!$F$5:$F$" + last;
formula(overview, "B6", "=INDEX('Price Grid'!$A$5:$A$" + last + ",MATCH(MAX(" + rg + ")," + rg + ",0))");

wb.recalculate();
function independentRevenue(price) {
  const eta = intercept + slope * price;
  const probability = 0.5 / (1 + Math.exp(-eta)) + 0.5 / (1 + Math.exp(-eta - order));
  return price * visits * probability;
}
const best = prices.map(([p]) => p).reduce((a,b) => independentRevenue(b) > independentRevenue(a) ? b : a);
const get = (sheet, address) => sheet.getRange(address).values[0][0];
assert.equal(best, 27.82);
assert.equal(get(overview, "B6"), best);
for (const [r, , price] of scenarioRows) {
  assert.ok(Math.abs(get(overview, "E" + r) - independentRevenue(price ?? best)) < 1e-6);
}
const optimumGridRow = 5 + Math.round(best * 100) - lo;
assert.ok(Math.abs(get(grid, "G" + optimumGridRow)) < 1);
for (const r of [7,8]) {
  assert.ok(Math.abs(get(overview, "G" + r) - (independentRevenue(best) / independentRevenue(get(overview,"B"+r)) - 1)) < 1e-10);
}
const file = path.join(out, "Revenue Optimal Pricing Comparison.xlsx");
await (await SpreadsheetFile.exportXlsx(wb)).save(file);
const preview = await wb.render({sheetName: overview.name, range: "A1:H27", scale: 1, format: "png"});
await fs.writeFile(path.join(import.meta.dirname, "revenue-optimum-workbook-preview.png"), new Uint8Array(await preview.arrayBuffer()));
console.log(JSON.stringify(scenarioRows.map(([r,name]) => ({name, price: get(overview,"B"+r),
  revenue: get(overview,"E"+r), uplift: get(overview,"F"+r), pct: get(overview,"G"+r)}))));
