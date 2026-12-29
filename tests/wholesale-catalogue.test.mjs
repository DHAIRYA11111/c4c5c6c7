import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {wholesaleCatalogue} from '../scripts/wholesale-catalogue.mjs';
import {filterOils} from '../js/wholesale-catalogue.js';
import {isSampleProduct} from '../js/sample-box-model.js';
import {cartShipping} from '../js/shipping.js';
import {packPricing} from '../js/product-pricing.js';
import catalogue from '../content/catalogue-snapshot.json' with {type: 'json'};
import pages from '../content/product-pages.json' with {type: 'json'};

const money = new Intl.NumberFormat('en-IN', {style:'currency',currency:'INR'});
const render = products => wholesaleCatalogue(products, pages, p => p.name, String, money);

test('every available SKU has a crawlable link, correct sample path and delivered pack prices', () => {
  const rows = new Map([...render(catalogue.products).matchAll(/<li data-sku="([^"]+)"([\s\S]*?)<\/li>/g)]
    .map(([,sku,row]) => [sku,row]));
  const products = catalogue.products.filter(p => p.active !== false);
  assert.equal(rows.size, products.length);
  for (const product of products) {
    const row = rows.get(product.sku);
    assert.ok(row?.includes('href="' + pages[product.sku] + '"'), product.sku);
    assert.equal(row.includes('href="/sample-box.html?fragrance=' + encodeURIComponent(product.sku) + '"'), isSampleProduct(product));
    assert.equal(row.includes('data-trial'), !isSampleProduct(product));
    for (const kg of [0.5,1,5]) {
      const total = packPricing(product.price_per_kg,kg).total + cartShipping([{litres:kg}]);
      assert.ok(row.includes('data-kg="' + kg + '" data-paise="' + Math.round(total * 100) + '"'), product.sku);
      assert.ok(row.includes(money.format(total)));
    }
  }
});

test('invalid, missing and inactive entries cannot be quoted from a listing', () => {
  const p = catalogue.products[0];
  assert.equal(render([{...p, active:false}, {...p, price_per_kg:0}, {...p,sku:'NO-PAGE'}]), '');
});

test('search, scent, application and inclusive rupee budgets use the selected pack', () => {
  const items = [
    {name:'Zest',range:'candle',scents:['fresh'],search:'c039zest',prices:{'0.5':86030,1:170060}},
    {name:'Aqua',range:'fragrance-oil',scents:['fresh'],search:'fo023aqua',prices:{'0.5':69030,1:140060}}
  ];
  const options = {search:'',range:'',scent:'',pack:'0.5',budget:'',sort:'featured'};
  const matches = opts => filterOils(items,{...options,...opts}).map(i=>i.name);
  assert.deepEqual(matches({search:'FO-023'}), ['Aqua']);
  assert.deepEqual(matches({range:'candle',scent:'fresh',budget:'860.30'}), ['Zest']);
  assert.deepEqual(matches({range:'candle',budget:'860.29'}), []);
  assert.deepEqual(matches({scent:'woody'}), []);
  assert.deepEqual(matches({pack:'1',budget:'860.30'}), []);
  assert.deepEqual(matches({sort:'lowest'}), ['Aqua','Zest']);
  assert.deepEqual(matches({}), ['Zest','Aqua']);
});

test('support build includes the catalogue before the quote form and keeps the sitemap date aligned', async () => {
  const read = file => readFile(new URL('../scripts/' + file,import.meta.url),'utf8');
  const generator = await read('generate-support-pages.mjs');
  assert.ok(generator.indexOf('${priceComparison}') > 0 && generator.indexOf('${priceComparison}') < generator.indexOf('id="wholesale-quote-form"'));
  const date = generator.match(/'wholesale-fragrance-oils.html': '([0-9-]+)'/)[1];
  assert.ok((await read('finalize-sitemap.mjs')).includes("'wholesale-fragrance-oils.html', '" + date + "'"));
});
