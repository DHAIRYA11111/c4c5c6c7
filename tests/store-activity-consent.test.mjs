import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {webcrypto} from 'node:crypto';

const source=await readFile(new URL('../js/store-activity.js',import.meta.url),'utf8');
function browser(privacy=false) {
  const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};};
  const localStorage=storage(),sessionStorage=storage(),calls=[];
  const context=vm.createContext({URL,URLSearchParams,crypto:webcrypto,Date,location:new URL('https://www.shivpremagencies.in/candle-fragrances.html?email=private'),
    localStorage,sessionStorage,navigator:{globalPrivacyControl:privacy},performance:{now:()=>5},setTimeout:()=>1,clearTimeout:()=>{},
    window:{addEventListener(){}},document:{readyState:'complete',visibilityState:'visible',addEventListener(){},querySelector:()=>({href:'https://www.shivpremagencies.in/candle-fragrances.html'})},
    fetch:(_,r)=>{calls.push(JSON.parse(r.body));return Promise.resolve();}});
  vm.runInContext(source.replace(/^export /gm,'')+'\nthis.api={setJourneyChoice,recordBag,paymentVisit};',context);
  return {localStorage,sessionStorage,calls,api:context.api};
}
test('old consent, refusal and withdrawal never collect a journey',()=>{
  const {api,calls,localStorage,sessionStorage}=browser();
  localStorage.setItem('spa_analytics_consent','granted');
  const cart=[{sku:'C-036',litres:2,quantity_unit:'kg',name:'extra',email:'extra'}];
  api.recordBag(cart);assert.equal(calls.length,0);
  api.setJourneyChoice('granted');api.recordBag(cart);
  assert.deepEqual(calls.map(e=>e.kind),['page','bag']);
  assert.equal(calls[0].page,'/candle-fragrances.html');
  assert.deepEqual(calls[1].items,[{sku:'C-036',qty:2,unit:'kg'}]);
  assert.equal(api.paymentVisit().visit,calls[0].visit);
  api.setJourneyChoice('denied');api.recordBag(cart);
  assert.equal(calls.length,2);assert.equal(api.paymentVisit(),undefined);assert.equal(sessionStorage.getItem('spa_activity_visit_v1'),null);
});
test('privacy control takes precedence over a saved grant',()=>{
  const {api,calls,localStorage}=browser(true);localStorage.setItem('spa_analytics_consent','granted');
  api.setJourneyChoice('granted');api.recordBag([]);assert.equal(calls.length,0);
});

test('consented bags record each 100 ml bottle as volume and retain historical units',()=>{
  const {api,calls,localStorage}=browser();
  localStorage.setItem('spa_analytics_consent','granted');
  api.setJourneyChoice('granted');
  api.recordBag([
    {sku:'C-039',litres:'3',quantity_unit:'100ml',name:'private'},
    {sku:'C-039',litres:.5,quantity_unit:'kg'},
    {sku:'AG-005',litres:10,quantity_unit:'ml'}
  ]);
  assert.deepEqual(calls.at(-1).items,[
    {sku:'C-039',qty:300,unit:'ml'},
    {sku:'C-039',qty:.5,unit:'kg'},
    {sku:'AG-005',qty:10,unit:'ml'}
  ]);
});
