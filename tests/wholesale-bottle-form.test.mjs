import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {webcrypto} from 'node:crypto';
import * as pricing from '../js/product-pricing.js';
import * as shipping from '../js/shipping.js';

const source = await readFile(new URL('../js/wholesale-quote.js',import.meta.url),'utf8');

// Run the real form listeners in isolation. No requests or customer data.
function formAt(params) {
  const elements = new Map();
  function get(key) {
    if (!elements.has(key)) elements.set(key,{
      value:'', children:[], events:{}, addEventListener(name,fn){ this.events[name]=fn; },
      reportValidity(){return this.validity.valid;},
      focus(){}, scrollIntoView(){}, dispatchEvent(){},
      append(child){ this.children.push(child); },
      replaceChildren(...children){ this.options=this.children=children; },
      get selectedOptions(){return this.options.filter(o=>o.value===this.value);},
      get validity(){
        const v=Number(this.value);
        return {valid:v>=Number(this.min) && v<=Number(this.max) && (this.step!=='1'||Number.isInteger(v))};
      }
    });
    return elements.get(key);
  }
  const field = key=>get('quote-'+key);
  field('product').options=[{value:''},{value:'C-039',dataset:{application:'Candle making',name:'Vanilla',collection:'candle',page:'/vanilla.html',rate:'1800'}}];
  field('collection').options=[{value:'candle'}];
  field('intent').value='quote';
  get('#wholesale-quote-form').querySelector=get;
  const document={getElementById:get,querySelector:get,createElement:()=>({})};
  const location = new URL('https://shop.invalid/?sku=C-039&'+params);
  const setupCatalogue = (section,onRequest,initialPack) => {
    field('list').request = onRequest;
    field('list').initialPack = initialPack;
  };
  vm.runInNewContext(source.replace(/^import .*;$/gm,''), {document,location,crypto:webcrypto,URL,Event,setupCatalogue,...pricing,...shipping});
  return field;
}

test('product links prefill one bottle or a whole count and show GST plus shipping for each bottle',()=>{
  const single=formAt('pack=100ml');
  assert.equal(single('quantity').value,'1');
  assert.match(single('preview').children[1],/1 bottle of 100 ml.*292\.40/);
  const f=formAt('pack=100ml&quantity=3');
  assert.equal(f('unit').value,'100ml');
  assert.equal(f('quantity').step,'1');
  assert.equal(f('preview').children[0].href,'/vanilla.html?pack=100ml');
  assert.match(f('preview').children[1],/3 bottles of 100 ml.*877\.20.*637\.20.*240\.00/);
  f('unit').value='kg';
  f('unit').events.change();
  assert.equal(f('quantity').value,'1');
  assert.equal(f('quantity').step,'0.001');
  f('unit').value='100ml';
  f('unit').events.change();
  assert.equal(f('quantity').value,'3');
});

test('half-kilo links preserve the pack, trials disable quantities, fractional bottles have no price',()=>{
  const kg=formAt('quantity=0.5');
  assert.equal(kg('unit').value,'kg');
  assert.equal(kg('list').initialPack,'0.5');
  assert.equal(kg('preview').children[0].href,'/packs/vanilla/500g.html');
  assert.match(kg('preview').children[1],/500 g.*1,232\.00/);
  const sample=formAt('intent=sample&pack=100ml');
  assert.equal(sample('quantity').disabled,true);
  assert.equal(sample('unit').disabled,true);
  assert.doesNotMatch(sample('preview').children[1],/kg|bottle|₹/);
  const invalid=formAt('pack=100ml&quantity=0.5');
  assert.match(invalid('preview').children[1],/whole number/);
  let blocked=false;
  invalid('whatsapp').events.click({preventDefault(){blocked=true;}});
  assert.equal(blocked,true);
});

test('quote form defaults to a bottle and follows the selected comparison pack',()=>{
  const f=formAt('');
  assert.equal(f('list').initialPack,'100ml');
  assert.equal(f('unit').value,'100ml');
  assert.equal(f('quantity').value,'1');
  f('list').request('C-039','quote','5');
  assert.equal(f('unit').value,'kg');
  assert.equal(f('quantity').value,'5');
  assert.equal(f('preview').children[0].href,'/packs/vanilla/5kg.html');
  f('list').request('C-039','quote','100ml');
  assert.equal(f('quantity').value,'1');
  assert.equal(f('unit').value,'100ml');
  assert.match(f('preview').children[1],/1 bottle of 100 ml.*292\.40/);
  f('list').request('C-039','quote','0.5');
  assert.equal(f('quantity').value,'0.5');
  assert.equal(f('unit').value,'kg');
  assert.match(f('preview').children[1],/500 g.*1,232\.00/);
  f('list').request('C-039','sample','100ml');
  assert.equal(f('quantity').disabled,true);
  assert.equal(f('unit').disabled,true);
});
