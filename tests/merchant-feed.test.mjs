import test from 'node:test';
import assert from 'node:assert/strict';
import {merchantFeed} from '../lib/merchant-feed.js';
import snapshot from '../content/catalogue-snapshot.json' with {type:'json'};
import profiles from '../content/merchant-fragrance-profiles.json' with {type:'json'};

const fixture=(sku,name,category='essential-oil')=>({sku,name,category,price_per_kg:1800,active:true,image_url:`/assets/products/${sku.toLowerCase()}-pack-photo.webp`});
const render=products=>merchantFeed(products,Object.fromEntries(products.map(product=>[product.sku,`/fragrance-${product.sku.toLowerCase()}.html`])));
const offers=xml=>[...xml.matchAll(/<item>(.*?)<\/item>/gs)].map(match=>match[1]);
const productOffers=(xml,sku)=>offers(xml).filter(item=>item.includes(`<g:item_group_id>${sku}</g:item_group_id>`));

test('database rows without kind retain verified ingredient types and neutral application copy',()=>{
 const products=[fixture('EO-023','Lavender Oil'),fixture('EO-014','Jojoba Oil'),fixture('EO-017','Rosewater'),fixture('EO-027','Cassia Paste')];
 const xml=render(products);
 for(const [sku,kind] of [['EO-023','Essential oil'],['EO-014','Carrier or plant oil'],['EO-017','Floral water'],['EO-027','Paste ingredient']]){
  const items=productOffers(xml,sku);
  assert.equal(items.length,12);
  for(const item of items){
   assert.ok(item.includes(`<g:product_type>${kind}</g:product_type>`));
   assert.match(item,/request product-specific specifications before use/i);
   assert.doesNotMatch(item,/Incense fragrance|incense and dhoop applications|candle-making applications|perfumery applications/);
  }
 }
});

test('unknown ingredient SKU uses a neutral fallback instead of inventing a type',()=>{
 const [item]=productOffers(render([fixture('EO-NEW','New ingredient')]),'EO-NEW');
 assert.match(item,/<g:product_type>Oil or ingredient<\/g:product_type>/);
 assert.doesNotMatch(item,/Incense fragrance|incense and dhoop applications/);
});

test('illustrations and missing or inactive product photos remain excluded',()=>{
 const products=[
  {...fixture('EO-023','Lavender Oil'),image_url:'/assets/catalogue-illustrations/lavender-oil.webp'},
  {...fixture('EO-014','Jojoba Oil'),image_url:'/assets/catalogue-containers/shiv-prem-silver-bottle.webp'},
  {...fixture('EO-017','Rosewater'),image_url:null},
  {...fixture('EO-027','Cassia Paste'),active:false}
 ];
 const xml=render(products);
 for(const product of products)assert.equal(productOffers(xml,product.sku).length,0);
 assert.equal(offers(xml).length,1); // The independently configured discovery box.
});

test('Shopping descriptions retain the use and pack pricing of candle and perfume products',()=>{
 const xml=render([fixture('C-030','Lavender Oil','candle'),fixture('FO-001','Brut','fragrance-oil')]);
 const candle=productOffers(xml,'C-030').find(item=>item.includes('<g:id>C-030-500G</g:id>'));
 const [perfume]=productOffers(xml,'FO-001');
 assert.match(candle,/<g:product_type>Candle fragrance oil<\/g:product_type>/);
 assert.match(candle,/for candle-making applications/);
 assert.match(candle,/<g:price>1062.00 INR<\/g:price>/);
 assert.match(candle,/<g:price>170.00 INR<\/g:price>/);
 assert.match(perfume,/<g:product_type>Perfume fragrance oil<\/g:product_type>/);
 assert.match(perfume,/for perfumery applications/);
});

test('weight-based packs publish a comparable per-kilogram price', () => {
 const xml = render([fixture('C-030', 'Lavender Oil', 'candle')]);
 const packed = productOffers(xml, 'C-030').filter(item => item.includes('<g:shipping_weight>'));
 assert.equal(packed.length, 11);
 for (const [index, item] of packed.entries()) {
  const kg = index || 0.5;
  const suffix = kg === 0.5 ? '500g' : kg+'kg';
  const url = `https://www.shivpremagencies.in/packs/fragrance-c-030/${suffix}.html`;
  assert.ok(item.includes(`<g:id>C-030-${suffix.toUpperCase()}</g:id>`));
  assert.ok(item.includes(`<g:link>${url}</g:link>`));
  assert.ok(item.includes('<g:canonical_link>https://www.shivpremagencies.in/fragrance-c-030.html</g:canonical_link>'));
  assert.ok(item.includes(`<g:unit_pricing_measure>${kg}kg</g:unit_pricing_measure>`));
  assert.ok(item.includes('<g:unit_pricing_base_measure>1kg</g:unit_pricing_base_measure>'));
  assert.ok(item.includes(`<g:price>${(2124 * kg).toFixed(2)} INR</g:price>`));
 }
 const discovery = offers(xml).find(item => item.includes('<g:id>spa-discovery-7</g:id>'));
 assert.doesNotMatch(discovery, /<g:unit_pricing_/);
});

test('every catalogue product has distinct Shopping copy',()=>{
 const copy = snapshot.products.map(p => p.category === 'soap-detergent' ? p.description : profiles[p.sku]);
 assert.ok(copy.every(Boolean));
 assert.equal(new Set(copy).size, snapshot.products.length);
});

test('generated Shopping copy uses only the structured description and the selected pack size',()=>{
 const xml=render([fixture('AG-004','Morgrra','agarbatti'),fixture('C-008','Orange & Cinnamon','candle')]);
 const [,mogra]=productOffers(xml,'AG-004');
 assert.match(mogra,/<g:digital_source_type>trained_algorithmic_media<\/g:digital_source_type>/);
 assert.match(mogra,/<g:content>Morgrra .*Arabian jasmine.*Pack size: 500 g\.<\/g:content>/);
 assert.doesNotMatch(mogra,/<g:description>/);
 assert.match(productOffers(xml,'C-008')[2],/<g:content>Orange &amp; Cinnamon .*Pack size: 1 kg\.<\/g:content>/);
 const discovery=offers(xml).at(-1);
 assert.match(discovery,/<g:structured_description><g:digital_source_type>trained_algorithmic_media<\/g:digital_source_type><g:content>Build a Discovery Box/);
 assert.doesNotMatch(discovery,/<g:description>/);
});

test('100 ml offers use their own pack ID, GST price and flat shipping without any kg assumption',()=>{
 const xml = render([fixture('C-008','Orange & Cinnamon','candle')]);
 const items = productOffers(xml,'C-008');
 const bottles = items.filter(item=>item.includes('<g:id>C-008-100ML</g:id>'));
 assert.equal(items.length,12);
 assert.equal(bottles.length,1);
 const [bottle] = bottles;
 assert.match(bottle, /Pack size: 100 ml\./);
 assert.ok(bottle.includes('<g:link>https://www.shivpremagencies.in/fragrance-c-008.html?pack=100ml</g:link>'));
 assert.ok(bottle.includes('<g:canonical_link>https://www.shivpremagencies.in/fragrance-c-008.html</g:canonical_link>'));
 assert.ok(bottle.includes('<g:price>212.40 INR</g:price>'));
 assert.ok(bottle.includes('<g:shipping><g:country>IN</g:country><g:price>80.00 INR</g:price></g:shipping>'));
 assert.ok(bottle.includes('<g:size>100 ml</g:size>'));
 assert.ok(bottle.includes('<g:unit_pricing_measure>100ml</g:unit_pricing_measure>'));
 assert.doesNotMatch(bottle, /shipping_weight|[0-9]\s*kg/);
 const box = offers(xml).at(-1);
 assert.ok(box.includes('<g:id>spa-discovery-7</g:id>'));
 assert.ok(box.includes('<g:price>50.00 INR</g:price>'));
 assert.doesNotMatch(box,/100ML|shipping_weight|unit_pricing/);
});

test('a mismatched optimised photo cannot qualify a SKU for Shopping',()=>{
 const p=fixture('AG-004','Morgrra','agarbatti');
 const xml=merchantFeed([p],{[p.sku]:'/fragrance-ag-004.html'},{[p.image_url]:'/assets/agarbatti-4.webp'});
 assert.equal(productOffers(xml,p.sku).length,0);
});

test('100 ml Shopping titles identify each product and application without doubling candle or oil',()=>{
 const products = [
  fixture('C-004','Rose Oil','candle'),fixture('EO-008','Rose Oil'),
  fixture('C-003','Pumpkin Spice Candle','candle'),fixture('FO-001','Brut','fragrance-oil'),
  fixture('AG-020','Poshak','agarbatti'),fixture('AG-039','Poshak','agarbatti')
 ];
 const xml = render(products);
 const names = ['Rose Candle Fragrance Oil','Rose Essential Oil','Pumpkin Spice Candle Fragrance Oil',
  'Brut-Inspired Perfume Fragrance Oil','Poshak Agarbatti Fragrance (AG-020)','Poshak Agarbatti Fragrance (AG-039)'];
 products.forEach(({sku}, index)=>{
  const [item] = productOffers(xml,sku);
  assert.ok(item.includes(`<g:structured_title><g:digital_source_type>trained_algorithmic_media</g:digital_source_type><g:content>${names[index]}, 100 ml</g:content></g:structured_title>`));
  assert.doesNotMatch(item, /<g:title>|<g:description>/);
 });
});

test('100 ml bottle descriptions show reviewed scent suggestions for a matching identity only',()=>{
 const candle = fixture('C-008','Orange Cinnamon','candle');
 const [item] = productOffers(render([candle]),candle.sku);
 assert.match(item,/Orange Cinnamon Candle Fragrance Oil \(C-008\)\. Pack size: 100 ml\. Sweet orange peel/);
 assert.match(item,/Suggested scent notes include orange zest, cinnamon and clove\./);
 const renamed = {...candle,name:'New fragrance'};
 const [newItem] = productOffers(render([renamed]),renamed.sku);
 assert.doesNotMatch(newItem,/orange zest|sweet orange peel|cinnamon|clove/i);
 const changedType = fixture('EO-023','New ingredient');
 const [changed] = productOffers(render([changedType]),changedType.sku);
 assert.match(changed,/<g:product_type>Oil or ingredient<\/g:product_type>/);
 assert.doesNotMatch(changed,/essential oil|lavender/i);
});
