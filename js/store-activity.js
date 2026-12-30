// Consent and event collection for the storefront's private customer activity report.
const preference = 'spa_journey_choice_v1';
const visitKey = 'spa_activity_visit_v1';
const idleLimit = 30 * 60 * 1000;
export const storefrontAnalytics = location.hostname === 'www.shivpremagencies.in'
  && location.pathname !== '/admin.html' && !navigator.globalPrivacyControl && navigator.doNotTrack !== '1'
  && new URLSearchParams(location.search).get('analytics_test') !== '1';
export function journeyChoice() {
  try { return localStorage.getItem(preference); } catch { return null; }
}
function allowed() {
  try { return storefrontAnalytics && journeyChoice() === 'granted' && localStorage.getItem('spa_analytics_consent') === 'granted'; }
  catch { return false; }
}
let pageVisit = '', attentionTimer, remaining = 15000, visibleSince = 0;
function pagePath() {
  const href = document.querySelector('link[rel=canonical]')?.href;
  if (!href) return '/404.html';
  try { return new URL(href).pathname.replace(/^\/index\.html$/, '/'); } catch { return '/404.html'; }
}
function send(visit, kind, target = '', items = []) {
  if (visit.step >= 500 || !allowed()) return;
  visit.step++;
  visit.last = Date.now();
  sessionStorage.setItem(visitKey, JSON.stringify(visit));
  const event = {id:crypto.randomUUID(), visit:visit.id, step:visit.step, at:new Date().toISOString(), kind, page:pagePath(), target, items};
  fetch('/api/store-activity', {method:'POST', credentials:'omit', referrerPolicy:'no-referrer', keepalive:true,
    headers:{'Content-Type':'application/json'}, body:JSON.stringify(event)}).catch(()=>{});
}
function updateClock() {
  clearTimeout(attentionTimer);
  if (visibleSince) remaining -= Math.max(0, performance.now()-visibleSince);
  visibleSince = 0;
  if (document.visibilityState !== 'visible' || !allowed() || remaining <= 0) return;
  visibleSince = performance.now();
  attentionTimer = setTimeout(() => { visibleSince = 0; remaining = 0; if (document.visibilityState === 'visible') record('attention'); },remaining);
}
function snapshot(cart) {
  return (Array.isArray(cart) ? cart : []).slice(0,100).filter(p=>p && p.sku && Number(p.litres)>0)
    .map(p=>p.quantity_unit === '100ml'
      ? {sku:p.sku, qty:Number(p.litres)*100, unit:'ml'}
      : {sku:p.sku, qty:Number(p.litres), unit:p.quantity_unit === 'ml' ? 'ml' : 'kg'});
}
function visitState() {
  if (!allowed()) return null;
  const now = Date.now();
  let v = JSON.parse(sessionStorage.getItem(visitKey) || 'null');
  if (!v || now-v.last >= idleLimit || now-v.start >= 86400000) v = {id:crypto.randomUUID(), start:now, last:now, step:0};
  if (pageVisit !== v.id) {
    pageVisit = v.id;
    send(v,'page');
    if (v.step === 1) {
      const bag = snapshot(JSON.parse(localStorage.getItem('spa_cart') || '[]'));
      const box = JSON.parse(localStorage.getItem('spa_sample_box') || '[]');
      if (bag.length) send(v,'bag','carried_bag',bag);
      if (Array.isArray(box) && box.length) send(v,'bag','carried_box',sampleItems(box));
    }
    remaining = 15000; visibleSince = 0; updateClock();
  }
  return v;
}
function record(kind, target, items) {
  try { const v=visitState(); if(v) send(v,kind,target,items); } catch { /* Analytics is optional. */ }
}
export function paymentVisit() {
  try { const v=visitState(); return v ? {visit:v.id,page:pagePath()} : undefined; } catch { return undefined; }
}
export function setJourneyChoice(value) {
  try {
    localStorage.setItem(preference,value);
    if(value==='granted') visitState();
    else { sessionStorage.removeItem(visitKey); pageVisit=''; clearTimeout(attentionTimer); }
  } catch {}
}
export function recordBag(cart) { record('bag','bag',snapshot(cart)); }
function sampleItems(skus) { return skus.slice(0,7).map(sku=>({sku,qty:10,unit:'ml'})); }
export function recordSamples(skus) { record('bag','box',sampleItems(skus)); }
export function recordCommerce(name,payload) {
  if(name==='view_item' && payload.items?.[0]?.item_id) record('product',String(payload.items[0].item_id));
  if(name==='begin_checkout') record('checkout',pagePath()==='/sample-box.html' ? 'box' : 'bag');
  if(name==='generate_lead') record('click','enquiry_sent');
}
const controls = [
  ['#cart-btn,#pp-cart','open_bag'],['#checkout-btn,#sample-checkout','checkout_button'],
  ['[data-product-buy] button,[data-buy],#pp-buynow','buy_now'],['[data-add],#pp-add','add_item'],
  ['[data-remove]','remove_item'],['[data-cart-step]','change_quantity'],['[data-pack]','choose_pack'],
  ['[data-filter],[data-sample-filter]','filter'],['[data-wishlist-id],#pp-save','save_item'],
  ['[data-view]','open_product'],['[data-select-sample],[data-remove-sample]','select_sample'],
  ['#header-search-toggle,#storefront-search-trigger,#catalogue-search-toggle','open_search'],
  ['a[href^="tel:"]','phone'],['a[href^="mailto:"]','email'],['a[href*="wa.me/"],a[href*="whatsapp.com/"]','whatsapp']
];
if (storefrontAnalytics) {
  const start=()=>{try { visitState(); } catch {}};
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',start,{once:true}); else start();
  document.addEventListener('visibilitychange',updateClock);
  window.addEventListener('pageshow', e=>{if(e.persisted){pageVisit='';start();}});
  window.addEventListener('storage',e=>{
    if(e.key===preference && !allowed()){try{sessionStorage.removeItem(visitKey);}catch{} pageVisit='';clearTimeout(attentionTimer);}
    else if(e.key===preference) start();
  });
  document.addEventListener('change',e=>{if(e.target.matches?.('[data-product-pack]')) record('click','choose_pack');});
  document.addEventListener('click',e=>{
    if(!allowed() || !e.isTrusted) return;
    const el=e.target.closest?.('a,button,[data-view]');
    if(!el || el.closest('[data-analytics-consent]')) return;
    const action=controls.find(([selector])=>el.matches(selector));
    if(action) return record('click',action[1]);
    if(el.tagName==='A' && el.origin===location.origin){
      if(el.pathname===location.pathname && el.hash) return record('click',el.hash==='#contact'?'contact_section':'page_section');
      if(el.pathname==='/' || /^\/[a-z0-9-]+\.html$/.test(el.pathname)) record('click',el.pathname);
    }
  },true);
}
