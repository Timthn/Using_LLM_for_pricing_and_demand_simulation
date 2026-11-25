const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require(path.join(process.argv[2], 'playwright'));

const products = [
  { page: 'rose-quartz', filename: 'mozambique-rose-quartz', size: '10 mm', prices: ['15.99', '19.00', '22.99', '27.00', '32.00'] },
  { page: 'white-phantom', filename: 'white-phantom-quartz', size: '12 mm', prices: ['27.07', '32.05'] },
];
const directory = path.resolve('LLM Simulation', 'screenshots');
const version = 'v4';
const requested = process.argv.slice(3);
if (requested.length) {
  const white = requested[0] === 'white';
  const prices = white ? requested.slice(1) : requested;
  assert.ok(prices.length && prices.every(price => /^\d+\.\d{2}$/.test(price)));
  const product = products[white ? 1 : 0];
  products.splice(0, products.length, {...product, prices});
}

async function preparePage(page, product) {
  const source = path.resolve('Product Page Mockups', `${product.page}.html`);
  await page.goto(pathToFileURL(source).href);
  await page.locator('.photo').evaluate(image => image.decode());
  await page.locator('.supplier-evidence img').evaluate(image => image.decode());
  await page.addStyleTag({ content: `
    .store-links, footer, .sections section:last-child, [role=status] { display: none; }
    .store-identity { padding-block: 12px; }
    .crumb { margin-block: 12px; }
    .hero { padding: 24px; gap: 28px; }
    .sections { gap: 12px; margin-block: 12px; }
    .sections section { padding: 16px 20px; }
    .sections h2 { font-size: 18px; }
    .sections p, .sections dl { margin-block: 8px; }
    .sections dd, .sections dt, .sections p { font-size: 15px; }
    .price { font-variant-numeric: tabular-nums; }
  ` });
  await page.locator('.listing-price .meta').evaluate(node => { node.textContent = 'Delivery to Singapore included'; });
  await page.getByRole('heading', { name: 'Shipping to Singapore' }).locator('..').locator('p').evaluate(node => {
    node.textContent = 'Dispatch from Ketang, Shanwei, China, with cross-border delivery to Singapore. Delivery is included in the displayed price. Estimated arrival appears at checkout.';
  });
  assert.equal(await page.locator('.listing-variant').innerText(), `${product.size} round beads`);
  assert.match(await page.locator('.return-link').innerText(), /15-Day Free Returns/);
  assert.ok(await page.locator('.supplier-evidence img').isVisible());
  assert.doesNotMatch(await page.locator('main').innerText(), /3A|5A|quality tier/i);
}

(async () => {
  const browser = await chromium.launch({
    executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true,
  });
  try {
    const page = await browser.newPage({ viewport: { width: 1200, height: 800 }, deviceScaleFactor: 1 });
    for (const product of products) {
      await preparePage(page, product);
      const originalText = (await page.locator('body').innerText()).replace(/S\$\d+\.\d{2}/g, '[PRICE]');
      let dimensions;
      for (const price of product.prices) {
        await page.locator('.price').evaluate((node, amount) => {
          node.textContent = `S$${amount}`;
          node.dataset.price = amount;
        }, price);
        const visible = await page.locator('body').innerText();
        assert.deepEqual(visible.match(/S\$\d+\.\d{2}/g), [`S$${price}`]);
        assert.ok(!visible.toLowerCase().includes('preview price'));
        assert.equal(visible.replace(/S\$\d+\.\d{2}/g, '[PRICE]'), originalText);
        const name = `${product.filename}_sgd-${price}_${version}.png`;
        const file = path.join(directory, name);
        const png = await page.screenshot({ path: file, fullPage: true, animations: 'disabled' });
        const size = [png.readUInt32BE(16), png.readUInt32BE(20)];
        dimensions ??= size;
        assert.deepEqual(size, dimensions);
        assert.ok((await fs.stat(file)).size > 10000);
        console.log(`${name} | ${size.join(' x ')} | visible price S$${price}`);
      }
    }
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
