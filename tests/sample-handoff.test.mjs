import test from 'node:test';
import assert from 'node:assert/strict';
import { sampleByCode, sampleLinkState, fillSamples, isSampleProduct } from '../js/sample-box-model.js';
import catalogue from '../content/catalogue-snapshot.json' with {type:'json'};
import pages from '../content/product-pages.json' with {type:'json'};

const {products} = catalogue;

test('a sample link adds once and cannot displace seven other picks', () => {
  const code = 'C-039';
  const saved = fillSamples([], products.filter(p=>p.sku!==code));
  assert.equal(sampleLinkState(code, saved, products).state, 'full');
  assert.equal(saved.includes(code), false);
  const partial = saved.slice(1);
  assert.equal(sampleLinkState(code, partial, products).state, 'add');
  assert.equal(sampleLinkState(code, [...partial, code], products).state, 'selected');
  assert.equal(sampleLinkState('FO-023', partial, products).state, 'unavailable');
});

test('exact reorder codes accept spaces and case without substituting similarly named oils', () => {
  for (const code of ['C-039',' c039 ', 'c 039']) {
    const product = sampleByCode(code, products);
    assert.equal(pages[product.sku], '/fragrance-c-039-vanilla-candle.html');
  }
  for (const code of ['039', 'C-03', 'C-0399', 'vanilla', 'FO-023', '']) {
    assert.equal(sampleByCode(code, products), undefined);
  }
  assert.equal(sampleByCode('C-039', [{sku:'C-039', category:'candle', active:false}]), undefined);
  for (const item of products.filter(isSampleProduct)) {
    assert.equal(sampleByCode(item.sku, products).sku, item.sku);
    assert.ok(pages[item.sku]?.startsWith('/'));
  }
});
