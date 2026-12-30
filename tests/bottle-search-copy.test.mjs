import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {packDescription, bottleSections} from '../scripts/pack-search-copy.mjs';
import {BOTTLE, PACK_OPTIONS, packLabel} from '../js/product-pricing.js';
import {BOTTLE_SHIPPING, shippingCharge} from '../js/shipping.js';

const snapshot = JSON.parse(await readFile(new URL('../content/catalogue-snapshot.json', import.meta.url), 'utf8'));
test('each product has a distinct pack description with its own shipping fee and comparison section', () => {
  for (const pack of PACK_OPTIONS) {
    const descriptions = new Set();
    const rate = pack === BOTTLE ? BOTTLE_SHIPPING : shippingCharge(pack * 1000);
    for (const product of snapshot.products) {
      const description = packDescription(product,pack);
      assert.ok(bottleSections[product.category], product.sku);
      assert.ok(description.includes(packLabel(pack)), description);
      assert.ok(description.includes('₹' + rate), description);
      assert.ok([...description].length <= 160, description);
      assert.equal(descriptions.has(description),false,description);
      descriptions.add(description);
    }
  }
});

test('separate rose and Poshak references remain identifiable without invented attributes for new stock', () => {
  const rose = {name:'Rose 600', category:'agarbatti', sku:'AG-007'};
  assert.match(packDescription(rose), /Rose 600.*AG-007.*100 ml.*Rose 200.*AG-006/);
  assert.match(packDescription({...rose, name:'Poshak', sku:'AG-039'}), /Poshak.*AG-039.*AG-020/);
  assert.doesNotMatch(packDescription({...rose,name:'Changed name'}), /rose|powder|petal/i);
  assert.match(packDescription({name:'Brut',sku:'FO-001',category:'fragrance-oil'}),/Brut-inspired perfume oil/);
});
