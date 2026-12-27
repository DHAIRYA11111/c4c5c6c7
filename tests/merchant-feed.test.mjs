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
  assert.equal(items.length,11);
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
 const [candle]=productOffers(xml,'C-030'),[perfume]=productOffers(xml,'FO-001');
 assert.match(candle,/<g:product_type>Candle fragrance oil<\/g:product_type>/);
 assert.match(candle,/for candle-making applications/);
 assert.match(candle,/<g:price>1062.00 INR<\/g:price>/);
 assert.match(candle,/<g:price>170.00 INR<\/g:price>/);
 assert.match(perfume,/<g:product_type>Perfume fragrance oil<\/g:product_type>/);
 assert.match(perfume,/for perfumery applications/);
});

test('weight-based packs publish a comparable per-kilogram price', () => {
 const xml = render([fixture('C-030', 'Lavender Oil', 'candle')]);
 const packed = productOffers(xml, 'C-030');
 assert.equal(packed.length, 11);
 for (const [index, item] of packed.entries()) {
  const kg = index || 0.5;
  const url = kg === 0.5
   ? 'https://www.shivpremagencies.in/fragrance-c-030.html?pack=0.5'
   : `https://www.shivpremagencies.in/packs/fragrance-c-030/${kg}kg.html`;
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
 const [mogra]=productOffers(xml,'AG-004');
 assert.match(mogra,/<g:digital_source_type>trained_algorithmic_media<\/g:digital_source_type>/);
 assert.match(mogra,/<g:content>Morgrra .*Arabian jasmine.*Pack size: 500 g\.<\/g:content>/);
 assert.doesNotMatch(mogra,/<g:description>/);
 assert.match(productOffers(xml,'C-008')[1],/<g:content>Orange &amp; Cinnamon .*Pack size: 1 kg\.<\/g:content>/);
 const discovery=offers(xml).at(-1);
 assert.match(discovery,/<g:structured_description><g:digital_source_type>trained_algorithmic_media<\/g:digital_source_type><g:content>Build a Discovery Box/);
 assert.doesNotMatch(discovery,/<g:description>/);
});
