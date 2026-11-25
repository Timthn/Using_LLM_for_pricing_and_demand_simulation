import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';

const resolve = createRequire(path.join(process.argv[2], 'package.json'));
const {Workbook, SpreadsheetFile, FileBlob} = await import(pathToFileURL(resolve.resolve('@oai/artifact-tool')).href);
const root = path.join(import.meta.dirname, '..');
const output = path.join(root, 'Results v4');
const rawFolder = path.join(root, 'local-runs', 'v4-paired-30413ada64d8');
const rows = (await fs.readFile(path.join(rawFolder, 'responses.jsonl'), 'utf8')).trim().split('\n').map(JSON.parse);
if(process.argv[4]) {
  const supplemental = path.join(root,'local-runs',process.argv[4],'responses.jsonl');
  rows.push(...(await fs.readFile(supplemental,'utf8')).trim().split('\n').map(JSON.parse));
}
const wb = Workbook.create();
const main = wb.worksheets.add('Assortment');
const paid = wb.worksheets.add('Paid Traffic Scenarios');
const transitions = wb.worksheets.add('Paired Transitions');
const inputs = wb.worksheets.add('Inputs');
const choices = wb.worksheets.add('Simulated Choices');
const menus = [['Rose only',27.82,0],['White only 27.07',0,27.07],['White only 32.05',0,32.05],
               ['Both 27.07',27.82,27.07],['Both 32.05',27.82,32.05]];
if(process.argv[3]) {
  const amount=Number(process.argv[3]), price=amount.toFixed(2);
  menus.push([`White only ${price}`,0,amount],[`Both ${price}`,27.82,amount]);
}
const menuEnd=7+menus.length, dataEnd=4+rows.length;
const money = '#,##0.00;[Red](#,##0.00);0.00';
const pct = '0.0%';
const set = (s, a, v) => {s.getRange(a).values = [[v]];};
const fx = (s, a, v) => {s.getRange(a).formulas = [[v]];};
const values = (s, range, v) => {s.getRange(range).values = v;};
function band(s, a, fill='#244653', color='#FFFFFF') {
  const f=s.getRange(a).format; f.fill=fill; f.font.color=color; f.font.bold=true;
}
function note(s, range, v) {
  const a=s.getRange(range); a.merge(); a.getCell(0,0).values=[[v]]; a.format.wrapText=true;
}
function base(s, title, widths, last, n) {
  s.showGridLines=false;
  const f=s.getRange(`A1:${last}${n}`).format;
  f.font.name='Segoe UI'; f.font.size=10; f.font.color='#22343C'; f.rowHeightPx=27; f.verticalAlignment='center';
  widths.forEach((width,i)=>s.getRange(`${String.fromCharCode(65+i)}:${String.fromCharCode(65+i)}`).format.columnWidthPx=width);
  note(s,`A1:${last}1`,title); band(s,`A1:${last}1`);
  s.getRange('A1').format.font.size=17; s.getRange('1:1').format.rowHeightPx=40;
}
function header(s, row, last, cols) {
  values(s,`A${row}:${last}${row}`,[cols]); band(s,`A${row}:${last}${row}`,'#376E6A');
  const a=s.getRange(`A${row}:${last}${row}`); a.format.wrapText=true; a.format.rowHeightPx=37;
  s.freezePanes.freezeRows(row);
}

base(inputs,'Assumptions and unit economics',[262,115,570],'C',17);
header(inputs,4,'C',['Input','Value','Basis']);
values(inputs,'A5:C14',[
  ['Comparison traffic',1000,'Visits for synthetic comparison and paid clicks for the stress test.'],
  ['RMB per SGD',1.1124/.2156,'Same exchange rate as the cost and competitor workbooks.'],
  ['Non-ad percentage fees',.24,'Commission 16%, transaction 3%, and technical support 5% are working rates.'],
  ['Sales-based ads in comparison',.15,'Base assortment comparison only. Paid scenarios instead use CPC.'],
  ['Rose non-percentage cost (SGD)',null,'26 g × RMB 0.70 + RMB 1 packing + RMB 3 domestic, plus S$1.41 SLS.'],
  ['White non-percentage cost (SGD)',null,'39 g × RMB 1.00 + RMB 1 packing + RMB 3 domestic, plus S$1.41 SLS.'],
  ['Illustrative paid CPC (SGD)',.30,'Editable illustration. Actual CPC was not available.'],
  ['Additional loss per refunded order',0,'SGD. Optionally enter extra reverse-logistics or handling cost.'],
  ['Return-cost treatment',null,'Full refunds. Original fees, sourcing and outbound costs retained. No resale recovery.'],
  ['Paid conversion inputs',null,'2% from the Taobao practitioner interview; 3.5% and 5% sensitivity scenarios.'],
]);
fx(inputs,'B9','=(26*0.7+1+3)/B6+1.41'); fx(inputs,'B10','=(39*1+1+3)/B6+1.41');
inputs.getRange('B7:B8').setNumberFormat(pct); inputs.getRange('B6').setNumberFormat('0.0000');
inputs.getRange('B9:B12').setNumberFormat(money); inputs.getRange('B11:B12').format.fill='#E5F1FB';
note(inputs,'A16:C16','10% is a Shopee scenario assumption. 15% is a conservative transfer from the Taobao interview.');
note(inputs,'A17:C17','Alimama click-to-sale definition: https://www.alimama.com/college_detail.htm?contentId=418');

base(choices,'Synthetic responses | DeepSeek Thinking ON',[160,105,105,80,115,575],'F',dataEnd+1);
header(choices,4,'F',['Menu','Display order','Persona ID','Choice','Rose-only choice','Reason']);
const baseline=new Map(rows.filter(x=>x.menu==='Rose only').map(x=>[x.persona,x.choice]));
assert.equal(rows.length,menus.length===5?210:300); assert.equal(baseline.size,30);
values(choices,`A5:F${dataEnd}`,rows.slice().sort((a,b)=>a.menu.localeCompare(b.menu)||a.persona.localeCompare(b.persona)||a.order.localeCompare(b.order))
  .map(x=>[x.menu,x.order,x.persona,x.choice,baseline.get(x.persona),x.reason]));
choices.getRange(`F5:F${dataEnd}`).format.wrapText=true; choices.getRange(`F5:F${dataEnd}`).format.rowHeightPx=48;

base(main,'Shopee Singapore | Assortment',[176,92,92,92,100,100,95,118,126,140,126,126],'L',menuEnd+4);
note(main,'A2:L2','Rose S$27.82 fixed at the simulated revenue optimum. Each dual menu uses both display orders for all 30 profiles.');
note(main,'A3:L3','All comparisons use 1,000 simulated visits, 15% revenue-based ads and zero modeled refunds. Values use SGD.');
set(main,'A4','Contribution winner'); set(main,'A5','Revenue winner');
fx(main,'B4',`=INDEX(A8:A${menuEnd},MATCH(MAX(J8:J${menuEnd}),J8:J${menuEnd},0))`);
fx(main,'B5',`=INDEX(A8:A${menuEnd},MATCH(MAX(I8:I${menuEnd}),I8:I${menuEnd},0))`);
band(main,'A4:L5','#DDEFEA','#244653');
header(main,7,'L',['Menu','Rose price','White price','Responses','Rose share','White share','No purchase','Orders / 1k','Revenue / 1k','Contribution / 1k','Δ revenue vs Rose','Δ contrib. vs Rose']);
const raw="'Simulated Choices'!";
for (const [i,m] of menus.entries()) {
  const n=i+8;
  values(main,`A${n}:C${n}`,[m]);
  fx(main,`D${n}`,`=COUNTIF(${raw}$A$5:$A$${dataEnd},A${n})`);
  for (const [j,k] of [...'RWN'].entries()) fx(main,`${'EFG'[j]}${n}`,`=COUNTIFS(${raw}$A$5:$A$${dataEnd},A${n},${raw}$D$5:$D$${dataEnd},"${k}")/D${n}`);
  fx(main,`H${n}`,`=(E${n}+F${n})*Inputs!$B$5`);
  fx(main,`I${n}`,`=(E${n}*B${n}+F${n}*C${n})*Inputs!$B$5`);
  fx(main,`J${n}`,`=I${n}*(1-Inputs!$B$7-Inputs!$B$8)-Inputs!$B$5*(E${n}*Inputs!$B$9+F${n}*Inputs!$B$10)`);
  fx(main,`K${n}`,`=I${n}-$I$8`); fx(main,`L${n}`,`=J${n}-$J$8`);
  if(i%2===0) main.getRange(`A${n}:L${n}`).format.fill='#EDF5F5';
}
main.getRange(`E8:G${menuEnd}`).setNumberFormat(pct); main.getRange(`H8:L${menuEnd}`).setNumberFormat(money);
main.getRange(`B8:C${menuEnd}`).setNumberFormat('0.00;[Red](0.00);"–"');
note(main,`A${menuEnd+3}:L${menuEnd+3}`,'Direct synthetic choice shares. The higher observed dual-menu Rose share may depend on display order and prompt context.');

base(transitions,'Cannibalization and demand expansion',[150,118,109,109,90,90,110,130],'H',65);
note(transitions,'A2:H2','Compare each profile against its Rose-only choice. Balanced rows pool 30 profiles in both display orders.');
header(transitions,4,'H',['Menu','Display order','Before','After','Matched','Choices','Share','Per 1,000 visits']);
let t=5;
for(const menu of menus.filter(x=>x[0].startsWith('Both'))) for (const order of ['default','swapped','balanced']) {
  for(const before of ['R','N']) for(const after of ['R','W','N']) {
    values(transitions,`A${t}:D${t}`,[[menu[0],order,before,after]]);
    const criteria = `${raw}$A$5:$A$${dataEnd},A${t}` + (order==='balanced' ? '' : `,${raw}$B$5:$B$${dataEnd},B${t}`);
    fx(transitions,`E${t}`,`=COUNTIFS(${criteria})`);
    fx(transitions,`F${t}`,`=COUNTIFS(${criteria},${raw}$E$5:$E$${dataEnd},C${t},${raw}$D$5:$D$${dataEnd},D${t})`);
    fx(transitions,`G${t}`,`=F${t}/E${t}`); fx(transitions,`H${t}`,`=G${t}*Inputs!$B$5`);
    if(order==='balanced') transitions.getRange(`A${t}:H${t}`).format.fill='#DDEFEA';
    t++;
  }
}
transitions.getRange(`G5:G${t-1}`).setNumberFormat(pct); transitions.getRange(`H5:H${t-1}`).setNumberFormat(money);
note(transitions,`A${t+1}:H${t+1}`,'R = rose, W = white, N = no purchase. R → W is cannibalization; N → W is incremental White demand.');

base(paid,'Paid traffic stress test | Assortment winner',[110,96,100,95,95,118,120,125,110,125,125],'K',19);
note(paid,'A2:K2','Winner is selected by contribution in the assortment comparison. All monetary values are SGD.');
set(paid,'A3','Winner'); fx(paid,'B3','=Assortment!B4');
note(paid,'A4:K4','The paid target anchors Rose-only click-to-order conversion. The winner keeps its relative choice shares.');
note(paid,'A5:K5','Full refunds. Original costs retained. Illustrative CPC replaces the 15% revenue-based ad assumption.');
header(paid,7,'K',['Rose-only CVR','Refund rate','Anchor factor','Rose orders','White orders','Gross revenue','Net revenue','Before ads','Ad spend','After ads','Break-even CPC']);
let row=8;
for (const conversion of [.02,.035,.05]) for(const returns of [.10,.15]) {
  values(paid,`A${row}:B${row}`,[[conversion,returns]]);
  const idx=`MATCH($B$3,Assortment!$A$8:$A$${menuEnd},0)`;
  fx(paid,`C${row}`,`=A${row}/Assortment!$E$8`);
  fx(paid,`D${row}`,`=Inputs!$B$5*C${row}*INDEX(Assortment!$E$8:$E$${menuEnd},${idx})`);
  fx(paid,`E${row}`,`=Inputs!$B$5*C${row}*INDEX(Assortment!$F$8:$F$${menuEnd},${idx})`);
  fx(paid,`F${row}`,`=D${row}*INDEX(Assortment!$B$8:$B$${menuEnd},${idx})+E${row}*INDEX(Assortment!$C$8:$C$${menuEnd},${idx})`);
  fx(paid,`G${row}`,`=F${row}*(1-B${row})`);
  fx(paid,`H${row}`,`=G${row}-F${row}*Inputs!$B$7-D${row}*Inputs!$B$9-E${row}*Inputs!$B$10-(D${row}+E${row})*B${row}*Inputs!$B$12`);
  fx(paid,`I${row}`,'=Inputs!$B$11*Inputs!$B$5');
  fx(paid,`J${row}`,`=H${row}-I${row}`); fx(paid,`K${row}`,`=H${row}/Inputs!$B$5`);
  if(row%2===0) paid.getRange(`A${row}:K${row}`).format.fill='#EDF5F5';
  row++;
}
paid.getRange('A8:B13').setNumberFormat(pct); paid.getRange('C8:C13').setNumberFormat('0.0000');
paid.getRange('D8:J13').setNumberFormat(money); paid.getRange('K8:K13').setNumberFormat('0.000');
paid.getRange('A8:B13').format.font.color='#126193';
note(paid,'A16:K16','Actual CPC, return freight, taxes and fixed overhead are not observed. CPC and additional return loss are editable in Inputs.');

const whiteDir=path.join(output,'White Standalone Pricing');
async function csvData(file) {
  const [header,...body]=(await fs.readFile(path.join(whiteDir,file),'utf8')).trim().split(/\r?\n/);
  const columns=header.split(',');
  return body.map(line=>Object.fromEntries(line.split(',').map((field,i)=>[columns[i],field])));
}
const whiteOptima=await csvData('white-pricing-optima.csv');
const whiteCounts=await csvData('observed-by-price.csv');
const whiteSensitivity=await csvData('missing-response-sensitivity.csv');
const white=wb.worksheets.add('White Standalone Pricing');
base(white,'White Phantom Quartz | Standalone price candidates',[285,138,133,144,159,145],'F',26);
note(white,'A2:F2','Binary Logit from synthetic purchase choices. The cent grid is limited to S$23–42.');
note(white,'A3:F3','One S$23 response was unavailable after an API payment error. Fits use 149 observed responses.');
header(white,5,'F',['Objective','Best price (SGD)','Model buy share','Revenue / 1,000','Contribution / 1,000','Tested boundary?']);
values(white,'A6:F7',whiteOptima.map(x=>[x.objective.startsWith('revenue')?'Revenue':'Contribution',Number(x.price_sgd),
  Number(x.predicted_buy_share),Number(x.revenue_per_1000),Number(x.contribution_per_1000),x.at_boundary==='True'?'Yes':'No']));
white.getRange('B6:B7').setNumberFormat(money); white.getRange('C6:C7').setNumberFormat(pct); white.getRange('D6:E7').setNumberFormat(money);
band(white,'A6:F6','#DDEFEA','#244653');
header(white,10,'F',['Price (SGD)','Purchase choices','Valid responses','Observed share','', '']);
for (const [i,x] of whiteCounts.entries()) {
  const n=i+11;
  values(white,`A${n}:C${n}`,[[Number(x.price),Number(x.buys),Number(x.personas)]]);
  fx(white,`D${n}`,`=B${n}/C${n}`);
}
white.getRange('A11:A15').setNumberFormat(money); white.getRange('D11:D15').setNumberFormat(pct);
header(white,17,'F',['Missing S$23 response','Revenue-best price','Contribution-best price','','','']);
values(white,'A18:C19',whiteSensitivity.map(x=>[x.assumed_decision==='0'?'Assume no purchase':'Assume purchase',
  Number(x.revenue_optimum),Number(x.contribution_optimum)]));
white.getRange('B18:C19').setNumberFormat(money);
note(white,'A21:F21','The standalone revenue optimum is a candidate for a new dual-product test. Its dual-menu share is unavailable.');
note(main,`A${menuEnd+4}:L${menuEnd+4}`,`White standalone revenue candidate S$${whiteOptima[0].price_sgd} is pending dual-menu validation.`);

wb.recalculate();
const [scenarioHeader, first, second] = (await fs.readFile(path.join(output,'paid-traffic-scenarios.csv'),'utf8')).trim().split(/\r?\n/);
const scenarioCols=scenarioHeader.split(',');
assert.equal(main.getRange('B4').values[0][0],first.split(',')[0]);
assert.ok(Math.abs(paid.getRange('J9').values[0][0]-Number(second.split(',')[scenarioCols.indexOf('after_ads')]))<1e-7);
const file=path.join(output,'Assortment and Paid Traffic Scenarios.xlsx');
await (await SpreadsheetFile.exportXlsx(wb)).save(file);
const imported=await SpreadsheetFile.importXlsx(await FileBlob.load(file));
assert.equal(imported.worksheets.getItem(paid.name).getRange('J9').formulas[0][0],'=H9-I9');
const preview = await wb.render({sheetName:paid.name,range:'A1:K16',scale:.9,format:'png'});
await fs.writeFile(path.join(rawFolder,'workbook-preview.png'),new Uint8Array(await preview.arrayBuffer()));
console.log(file);
