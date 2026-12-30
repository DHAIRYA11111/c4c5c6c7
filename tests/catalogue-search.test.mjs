import { test } from 'node:test';
import assert from 'node:assert/strict';
import snapshot from '../content/catalogue-snapshot.json' with { type:'json' };
import {
  matchesCatalogueQuery, searchCatalogue, namedCollection, resultListing, searchPack, searchProductUrl
} from '../js/catalogue-search.js';

const search = query => searchCatalogue(snapshot.products, query);
const codes = query => search(query).map(p => p.sku);

test('all active stock codes resolve to their own result, including compact input and comparison descriptions', () => {
  for (const {sku} of snapshot.products) {
    assert.deepEqual(codes(sku), [sku]);
    assert.deepEqual(codes(sku.toLowerCase().replace('-', '')), [sku]);
  }
  assert.deepEqual(codes('fo 23'), ['FO-023']);
  assert.deepEqual(codes('SKU C‑039'), ['C-039']);
  assert.deepEqual(codes('ag_2'), ['AG-002']);
  assert.deepEqual(codes('FO-999'), []);
  assert.deepEqual(codes('C-039 perfume'), []);
});

test('scent, application and supported pack match in any order and direct buyers to the requested pack', () => {
  const query = '500 g fragrance oil for candle making vanilla';
  assert.equal(codes(query)[0], 'C-039');
  assert.ok(search(query).every(p => p.category === 'candle'));
  assert.equal(searchPack(query), 0.5);
  assert.equal(searchProductUrl('/vanilla.html', searchPack(query)), '/vanilla.html?pack=0.5');
  assert.equal(searchProductUrl('/all-products.html?p=C-039', searchPack('C039 5kg')), '/all-products.html?p=C-039&pack=5');
  assert.equal(searchPack('1,000 ml'), undefined);
  assert.equal(searchPack('1000g'), 1);
  assert.deepEqual(codes('500 ml vanilla'), []);
  assert.deepEqual(codes('FO-023 250g'), []);
  assert.equal(searchPack('Maxi 500'), undefined);
  assert.deepEqual(codes('Maxi 500'), ['FO-002']);
});

test('search separates dhoop, incense sticks, perfume concentrates and carrier oils', () => {
  assert.deepEqual(codes('धूप गुलाब'), ['DH-006']);
  assert.deepEqual(codes('dhup gulaab'), ['DH-006']);
  assert.deepEqual(codes('agar batti perfume'), codes('अगरबत्ती'));
  assert.ok(codes('agarbatti').every(sku => sku.startsWith('AG-')));
  assert.ok(codes('dhoop').every(sku => sku.startsWith('DH-')));
  assert.deepEqual(codes('invictus perfume concentrate'), ['FO-023']);
  assert.deepEqual(codes('lavender essential oil'), ['EO-023']);
  assert.deepEqual(codes('jojoba essential oil'), []);
  assert.deepEqual(codes('jojoba carrier oil'), ['EO-014']);
  assert.equal(codes('soap rose')[0], 'SD-054');
});

test('punctuation, spacing and accent variants preserve product identity', () => {
  assert.deepEqual(codes('oudh candle'), codes('oud candle'));
  assert.ok(codes('oud candle').includes('C-006'));
  assert.ok(codes('oudh candle').includes('C-023'));
  assert.deepEqual(codes('pineapple perfume'), ['FO-003']);
  assert.deepEqual(codes('limmensite'), ['FO-052']);
  assert.equal(codes('cedar and balsam candle')[0], 'C-013');
});

test('search uses only notes with verification and source', () => {
  const product={name:'Test', category:'candle', notes:{top:['Marigold']}};
  assert.equal(matchesCatalogueQuery(product,'marigold'),false);
  product.notes_verified=true;
  assert.equal(matchesCatalogueQuery(product,'marigold'),false);
  product.notes_source='Catalogue';
  assert.equal(matchesCatalogueQuery(product,'marigold'),true);
});

test('category and multi-range links preserve the intended results and encode the query', () => {
  assert.equal(namedCollection('Candle fragrance oils').path, '/candle-fragrances.html');
  assert.equal(namedCollection('soap & detergent').path, '/soap-detergent-cosmetic-fragrances.html');
  assert.equal(namedCollection('dhoop'), undefined);
  assert.equal(namedCollection('Candle fragrance oils 500 g'), undefined);
  assert.equal(resultListing(search('C039'), 'C039'), '/candle-fragrances.html?search=C039');
  assert.equal(resultListing(search('lavender'), 'rose & lavender'), '/all-products.html?search=rose%20%26%20lavender');
});

test('100 ml searches and direct links select a bottle for every catalogue SKU', () => {
  for (const {sku} of snapshot.products) {
    assert.deepEqual(codes(sku + ' 100 ml'), [sku]);
  }
  for (const query of ['100ml', '100 ML', '100 millilitres', '100 ml bottle']) {
    assert.equal(searchPack(query), '100ml');
    assert.equal(search(query).length, snapshot.products.length);
  }
  assert.equal(codes('100 ml vanilla candle')[0], 'C-039');
  assert.deepEqual(codes('FO023 100ml'), ['FO-023']);
  assert.equal(namedCollection('candle 100ml'), undefined);
  assert.equal(searchProductUrl('/vanilla.html', searchPack('100ml')), '/vanilla.html?pack=100ml');
  assert.equal(searchProductUrl('/all-products.html?p=FO-023', '100ml'), '/all-products.html?p=FO-023&pack=100ml');
});

test('unsupported volumes and small weights never substitute for the 100 ml bottle', () => {
  for (const query of ['10 ml', '50ml', '100 g', '0.1kg', '500ml', '1,100ml']) {
    assert.equal(searchPack(query), undefined);
    assert.deepEqual(codes('C039 ' + query), []);
  }
  assert.equal(searchProductUrl('/vanilla.html', '10ml'), '/vanilla.html');
  assert.equal(searchPack('1000g vanilla'), 1);
});
