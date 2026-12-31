import test from 'node:test';
import assert from 'node:assert/strict';
import {merchantCorrections} from '../lib/merchant-corrections.js';
import handler from '../api/merchant-corrections.js';

const products = ['C-013','C-017','DH-008','AG-023'].map(sku => ({sku, price_per_kg:1800}));
const item = (feed, id) => [...feed.matchAll(/<item>(.*?)<\/item>/gs)].map(match => match[1]).find(value => value.includes(`<g:id>${id}</g:id>`));

test('exported existing IDs receive eight current GST prices and checkout shipping for all 27 offers', () => {
  const feed = merchantCorrections(products);
  assert.equal([...feed.matchAll(/<item>/g)].length, 27);
  assert.equal([...feed.matchAll(/<g:shipping>/g)].length, 27);
  for (const [kg, price] of [[1, '2124.00'], [6, '12744.00'], [7, '14868.00']]) {
    assert.ok(item(feed, `AG-023_ag-023-${kg}kg`).includes(`<g:price>${price} INR</g:price>`));
  }
  assert.equal([...feed.matchAll(/<g:price>/g)].length, 35);
  assert.equal(new Set([...feed.matchAll(/<g:id>(.*?)<\/g:id>/g)].map(match => match[1])).size, 27);
  assert.match(item(feed,'AG-023_ag-023-2kg'), /<g:price>4248.00 INR<\/g:price>/);
  assert.match(item(feed,'AG-023_ag-023-10kg'), /<g:price>21240.00 INR<\/g:price>/);
  assert.match(item(feed,'AG-023_ag-023-9kg'), /<g:shipping><g:country>IN<\/g:country><g:price>2720.00 INR<\/g:price>/);
  assert.match(item(feed,'C-013_c-013-5kg'), /<g:price>1520.00 INR<\/g:price>/);
  assert.match(item(feed,'DH-008_dh-008-500g'), /<g:price>170.00 INR<\/g:price>/);
  assert.match(item(feed,'christmas-candle-fragrance-kit'), /<g:price>50.00 INR<\/g:price>/);
  assert.doesNotMatch(feed, /shipping_weight|image_link|<g:description>|structured_description|availability|item_group_id/);
});

test('missing, inactive and invalid live prices fail instead of publishing partial or guessed corrections', () => {
  for (const invalid of [0, -1, 'not a price', Infinity]) {
    assert.throws(() => merchantCorrections(products.map(product => product.sku === 'AG-023' ? {...product,price_per_kg:invalid} : product)));
  }
  assert.throws(() => merchantCorrections(products.filter(product => product.sku !== 'AG-023')));
  assert.throws(() => merchantCorrections(products.map(product => ({...product,active:false}))));
});

test('catalogue outage returns non-cacheable 503 with no inventory replacement', async () => {
  const originalFetch = globalThis.fetch;
  const priorUrl = process.env.VITE_SUPABASE_URL, priorKey = process.env.VITE_SUPABASE_ANON_KEY;
  process.env.VITE_SUPABASE_URL = 'https://catalogue.invalid';
  process.env.VITE_SUPABASE_ANON_KEY = 'test';
  globalThis.fetch = async () => ({ok:false});
  const headers = {}; let status, body;
  const res = {setHeader:(name,value) => {headers[name]=value;}, status:value => {status=value;return res;}, end:value => {body=value;return res;}};
  try {
    await handler({method:'GET'},res);
    assert.equal(status,503);
    assert.equal(headers['Cache-Control'],'no-store');
    assert.doesNotMatch(body, /<item>/);
  } finally {
    globalThis.fetch=originalFetch;
    if(priorUrl===undefined) delete process.env.VITE_SUPABASE_URL; else process.env.VITE_SUPABASE_URL=priorUrl;
    if(priorKey===undefined) delete process.env.VITE_SUPABASE_ANON_KEY; else process.env.VITE_SUPABASE_ANON_KEY=priorKey;
  }
});
