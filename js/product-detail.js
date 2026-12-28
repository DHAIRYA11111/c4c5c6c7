import {shippingCharge} from './shipping.js';
import {trackEcommerce, ecommerceItem} from './ecommerce.js';
import {PACK_SIZES_KG, packLabel, packLandingPath, packPricing, christmasPrice} from './product-pricing.js';
const money=n=>'₹'+Number(n).toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2});
const schemaElement = document.querySelector('#product-schema');
const schemaData = JSON.parse(schemaElement.textContent);
const group = schemaData['@graph'].find(item => item['@type'] === 'ProductGroup');
const selector = document.querySelector('[data-product-pack]');
const quickPacks = [...document.querySelectorAll('[data-quick-pack]')];
const canonicalPath = new URL(document.querySelector('link[rel="canonical"]').href).pathname;
let rate = Number(document.body.dataset.pricePerKg);
const sale = document.querySelector('[data-sale-rate]');
let regularRate = sale && !sale.hidden ? rate / .9 : null;
let unavailable = false;
const requestedPack = Number(new URLSearchParams(location.search).get('pack'));
if (PACK_SIZES_KG.includes(requestedPack)) selector.value = String(requestedPack);
function updatePack() {
 const kg = Number(selector.value), label = packLabel(kg), price = packPricing(rate, kg);
 if (sale) {
  sale.hidden = !regularRate;
  if (regularRate) sale.querySelector('del').textContent = money(packPricing(regularRate, kg).total);
 }
 document.querySelector('[data-pack-heading]').textContent = label.toUpperCase() + ' PACK';
 document.querySelector('[data-pack-label]').textContent = label;
 document.querySelector('[data-pack-total]').textContent = money(price.total);
 document.querySelector('[data-pack-delivered]').textContent=money(price.total+shippingCharge(Math.round(kg*1000)));
 document.querySelector('[data-sticky-pack]').textContent=label;
 document.querySelector('[data-sticky-price]').textContent=money(price.total+shippingCharge(Math.round(kg*1000)))+' delivered';
 document.querySelector('[data-pack-shipping]').textContent = money(shippingCharge(Math.round(kg * 1000)));
 document.querySelector('[data-pack-base]').textContent = money(price.base);
 for (const pack of quickPacks) {
  const weight = Number(pack.dataset.quickPack);
  pack.querySelector('strong').textContent = money(packPricing(rate, weight).total);
  if (weight === kg) pack.setAttribute('aria-current', 'true');
  else pack.removeAttribute('aria-current');
 }
 if (!unavailable) {
  for (const buy of document.querySelectorAll('[data-product-buy]')) {
   buy.querySelector('[name=pack]').value = String(kg);
  }
  const buyLabel = document.querySelector('[data-buy-label]');
  if (buyLabel) buyLabel.textContent = 'Buy now · ' + label;
 }
}
selector.addEventListener('change', () => {
 const url = new URL(location.href);
 const kg = Number(selector.value);
 url.pathname = kg === 0.5 ? canonicalPath : packLandingPath(canonicalPath, kg);
 url.searchParams.delete('pack');
 history.replaceState(null, '', url.pathname + url.search + url.hash);
 updatePack();
});
for (const pack of quickPacks) {
 pack.addEventListener('click', event => {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  selector.value = pack.dataset.quickPack;
  selector.dispatchEvent(new Event('change'));
 });
}
updatePack();
const analyticsProduct={sku:document.body.dataset.productSku,name:document.querySelector('h1').textContent,price_per_kg:rate,category:group?.name};
trackEcommerce('view_item',{currency:'INR',value:ecommerceItem(analyticsProduct,Number(selector.value)).price,items:[ecommerceItem(analyticsProduct,Number(selector.value))]});
async function refreshProduct(){
 const origin = import.meta.env.VITE_SUPABASE_URL;
 const apiKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
 if (!origin || !apiKey) return;
 const url = new URL('/rest/v1/products', origin);
 url.searchParams.set('select', 'active,price_per_kg,original_price_per_kg');
 url.searchParams.set('sku', 'eq.' + document.body.dataset.productSku);
 url.searchParams.set('limit', '1');
 const response = await fetch(url, {
  headers: {apikey: apiKey},
  signal: AbortSignal.timeout(8000)
 });
 if (!response.ok) return;
 const [data] = await response.json();
 if(!data||!data.active){
  unavailable = true;
  document.querySelector('#product-stock').textContent='This fragrance is currently unavailable. Contact our team for alternatives.';
  document.querySelectorAll('[data-product-buy]').forEach(form=>{ const link=document.createElement('a'); link.href='/#contact'; link.textContent='Ask about availability'; form.replaceWith(link); });
  for (const variant of group.hasVariant) if(variant.offers)variant.offers.availability='https://schema.org/OutOfStock';
 }else{
  rate = Number(data.price_per_kg);
  regularRate = christmasPrice(data) ? data.original_price_per_kg : null;
  document.querySelector('[data-kg-base]').textContent=money(data.price_per_kg);
  for (const variant of group.hasVariant) {
   const kg = variant.weight.value;
   if(variant.offers)variant.offers.price=packPricing(rate,kg).total.toFixed(2);
   for (const cell of document.querySelectorAll(`[data-price-row="${kg}"] td`)) {
    cell.innerHTML=money(packPricing(rate,kg).total) + (cell.querySelector('small') ? ' <small>incl. GST</small>' : '');
   }
  }
  updatePack();
 }
 schemaElement.textContent=JSON.stringify(schemaData);
}
refreshProduct().catch(()=>{});


const shareButton = document.querySelector('[data-product-share]');
shareButton?.addEventListener('click', async () => {
  const status = document.querySelector('[data-share-status]');
  const linkField = document.querySelector('[data-share-link]');
  const url = document.querySelector('link[rel="canonical"]')?.href || location.origin + location.pathname;
  const name = document.querySelector('h1')?.textContent.trim() || 'Shiv Prem Agencies';
  status.textContent = '';
  linkField.hidden = true;
  shareButton.disabled = true;
  try {
    if (navigator.share) {
      try {
        await navigator.share({ title: name + ' | Shiv Prem Agencies', url });
        return;
      } catch (error) {
        if (error.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      status.textContent = 'Link copied.';
    } catch {
      linkField.value = url;
      linkField.hidden = false;
      linkField.focus();
      linkField.select();
      status.textContent = 'Copy the selected product link.';
    }
  } finally {
    shareButton.disabled = false;
  }
});

const sticky=document.querySelector('[data-sticky-buy]');
const purchase=document.querySelector('.product-purchase');
const stickyAllowed=()=>!unavailable&&!document.querySelector('dialog[open], [data-analytics-consent]')&&!/INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName||'');
if(sticky&&purchase){const observer=new IntersectionObserver(([entry])=>{sticky.hidden=entry.isIntersecting||entry.boundingClientRect.top>0||!stickyAllowed();});observer.observe(purchase);document.addEventListener('focusin',()=>{sticky.hidden=true;});new MutationObserver(()=>{if(!stickyAllowed())sticky.hidden=true;}).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['open']});document.querySelector('[data-sticky-action]').onclick=()=>{document.querySelector('[data-product-buy]')?.requestSubmit();};}
