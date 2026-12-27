import test from 'node:test';
import assert from 'node:assert/strict';
import snapshot from '../content/catalogue-snapshot.json' with {type:'json'};
import {isSampleProduct, sampleRange, fillSamples, normaliseSelection, toggleSample, resolveSampleIds, sampleTotals} from '../js/sample-box-model.js';
import {BASE_SHIPPING} from '../js/shipping.js';

const {products} = snapshot;
const skus = ['AG-001','C-001','DH-001','EO-001','SD-001','S-001','SD-002'];
test('one box can contain all ranges and keeps the packing order',()=>{
 const chosen=skus.reduce((s,sku)=>toggleSample(s,sku,products),[]);
 assert.deepEqual(chosen,skus);
 assert.deepEqual(normaliseSelection([...skus,skus[3]],products),skus);
 assert.deepEqual(resolveSampleIds(chosen,products),skus.map(sku=>products.find(p=>p.sku===sku).id));
 assert.equal(sampleTotals().total+BASE_SHIPPING,1049);
 assert.equal(sampleTotals().volumeMl,70);
});
test('perfume oils, stale picks, duplicate codes and unavailable products cannot reach payment',()=>{
 assert.ok(products.some(p=>p.category==='fragrance-oil'));
 assert.ok(products.filter(p=>p.category==='fragrance-oil').every(p=>!isSampleProduct(p)));
 assert.deepEqual(normaliseSelection(['FO-001','SD-002','bad','EO-001'],products),['SD-002','EO-001']);
 assert.throws(()=>toggleSample([],'FO-001',products));
 for(const bad of ['FO-001','AG-001','not-a-product'])assert.throws(()=>resolveSampleIds([...skus.slice(0,-1),bad],products));
 assert.throws(()=>resolveSampleIds(skus,products.map(p=>p.sku==='SD-001'?{...p,active:false}:p)));
 assert.throws(()=>resolveSampleIds(skus.slice(1),products));
 assert.throws(()=>toggleSample(skus,'SD-003',products));
});
test('fill remaining respects the chosen range and retains previous picks',()=>{
 for(const range of ['agarbatti','dhoop','soap-detergent','candle','essential-oil']){
  const group=products.filter(p=>sampleRange(p)===range);
  const filled=fillSamples(['C-001'],group);
  assert.equal(filled[0],'C-001');
  assert.equal(new Set(filled).size,7);
  assert.ok(filled.slice(1).every(sku=>group.some(p=>p.sku===sku)));
 }
});
