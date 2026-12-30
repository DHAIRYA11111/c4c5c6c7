import {BOTTLE_SHIPPING, shippingCharge} from './shipping.js';
import {trackEcommerce, ecommerceItem} from './ecommerce.js';
import {BOTTLE, PACK_OPTIONS, packLabel, packLandingPath, packPricing, christmasPrice} from './product-pricing.js';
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
// Keep the volume token distinct from numeric weights, including legacy ?pack=0.5 links.
const parsePack = value => value === BOTTLE ? BOTTLE : Number(value);
const requestedPack = parsePack(new URLSearchParams(location.search).get('pack'));
if (PACK_OPTIONS.includes(requestedPack)) selector.value = String(requestedPack);
function updatePack() {
 const pack = parsePack(selector.value);
 const price = packPricing(rate, pack);
 const label = packLabel(pack);
 const shipping = pack === BOTTLE ? BOTTLE_SHIPPING : shippingCharge(Math.round(pack * 1000));
 const delivered = money(price.total + shipping);
 if (sale) {
  sale.hidden = !regularRate;
  if (regularRate) sale.querySelector('del').textContent = money(packPricing(regularRate, pack).total);
 }
 document.querySelector('[data-pack-heading]').textContent = label.toUpperCase() + ' PACK';
 document.querySelector('[data-pack-label]').textContent = label;
 document.querySelector('[data-pack-total]').textContent = money(price.total);
 document.querySelector('[data-pack-delivered]').textContent = delivered;
 document.querySelector('[data-sticky-pack]').textContent = label;
 document.querySelector('[data-sticky-price]').textContent = delivered + ' delivered';
 document.querySelector('[data-pack-shipping]').textContent = money(shipping);
 document.querySelector('[data-pack-base]').textContent = money(price.base);
 for (const option of quickPacks) {
  const selected = parsePack(option.dataset.quickPack);
  option.querySelector('strong').textContent = money(packPricing(rate, selected).total);
  if (selected === pack) option.setAttribute('aria-current', 'true');
  else option.removeAttribute('aria-current');
 }
 for (const quote of document.querySelectorAll('[data-pack-quote]')) {
  const destination = new URL(quote.href);
  destination.searchParams.delete('pack');
  destination.searchParams.delete('quantity');
  destination.searchParams.set(pack === BOTTLE ? 'pack' : 'quantity', String(pack));
  quote.href = destination.href;
 }
 if (!unavailable) {
  for (const buy of document.querySelectorAll('[data-product-buy]')) {
   buy.querySelector('[name=pack]').value = String(pack);
  }
  const buyLabel = document.querySelector('[data-buy-label]');
  if (buyLabel) buyLabel.textContent = 'Buy now · ' + label;
 }
}
selector.addEventListener('change', () => {
 const url = new URL(location.href);
 const pack = parsePack(selector.value);
 const target = new URL(packLandingPath(canonicalPath, pack), location.origin);
 url.pathname = target.pathname;
 url.searchParams.delete('pack');
 for (const [key, value] of target.searchParams) url.searchParams.set(key, value);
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
const initialPack = parsePack(selector.value);
const viewItem = initialPack === BOTTLE ? ecommerceItem(analyticsProduct, 1, BOTTLE) : ecommerceItem(analyticsProduct, initialPack);
trackEcommerce('view_item',{currency:'INR',value:viewItem.price,items:[viewItem]});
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
  document.querySelectorAll('[data-product-buy]').forEach(form=>{ const link=document.createElement('a'); link.dataset.packQuote=''; link.href=document.querySelector('[data-pack-quote]').href; link.textContent='Ask about availability'; form.replaceWith(link); });
  for (const variant of group.hasVariant) if(variant.offers)variant.offers.availability='https://schema.org/OutOfStock';
 }else{
  rate = Number(data.price_per_kg);
  regularRate = christmasPrice(data) ? data.original_price_per_kg : null;
  document.querySelector('[data-kg-base]').textContent=money(data.price_per_kg);
  for (const variant of group.hasVariant) {
   const pack = variant.size === packLabel(BOTTLE) ? BOTTLE : variant.weight.value;
   if(variant.offers)variant.offers.price=packPricing(rate,pack).total.toFixed(2);
   for (const cell of document.querySelectorAll(`[data-price-row="${pack}"] td`)) {
    cell.innerHTML=money(packPricing(rate,pack).total) + (cell.querySelector('small') ? ' <small>incl. GST</small>' : '');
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
  const selected = parsePack(selector.value);
  const url = new URL(packLandingPath(canonicalPath, selected), location.origin).href;
  const name = document.querySelector('h1')?.textContent.trim() || 'Shiv Prem Agencies';
  status.textContent = '';
  linkField.hidden = true;
  shareButton.disabled = true;
  try {
    if (navigator.share) {
      try {
        await navigator.share({ title: name + ' · ' + packLabel(selected) + ' | Shiv Prem Agencies', url });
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


const sticky = document.querySelector('[data-sticky-buy]');
const primaryBuy = document.querySelector('[data-product-buy] .product-button');
if (sticky && primaryBuy && 'IntersectionObserver' in window) {
 let pastBuy = false;
 const renderSticky = () => {
  const blocked = unavailable || document.querySelector('dialog[open], [data-analytics-consent], .drawer.open, [aria-modal="true"]:not([hidden],[inert],dialog:not([open])), .spa-shop[open], .spa-notifications[open]')
   || document.activeElement?.matches('input, select, textarea, [contenteditable="true"]');
  sticky.hidden = !pastBuy || Boolean(blocked) || !primaryBuy.isConnected;
 };
 const observer = new IntersectionObserver(([entry]) => {
  pastBuy = !entry.isIntersecting && entry.boundingClientRect.bottom <= 0;
  renderSticky();
 });
 observer.observe(primaryBuy);
 document.addEventListener('focusin', renderSticky);
 document.addEventListener('focusout', () => requestAnimationFrame(renderSticky));
 new MutationObserver(renderSticky).observe(document.body, {
  childList: true, subtree: true, attributes: true, attributeFilter: ['open', 'class','aria-modal']
 });
 sticky.querySelector('[data-sticky-action]').addEventListener('click', () => {
  if (primaryBuy.isConnected && !unavailable) primaryBuy.click();
 });
}

const enlarge = document.querySelector('[data-enlarge]');
const art = document.querySelector('.product-portrait .product-art');
if (art && enlarge && typeof HTMLDialogElement !== 'undefined') {
  enlarge.hidden = false;
  function showImage() {
    const dialog = document.createElement('dialog');
    dialog.className = 'product-image-view';
    dialog.setAttribute('aria-label', 'Image for ' + document.body.dataset.productSku);
    const close = document.createElement('button');
    close.type = 'button';
    close.textContent = 'Close image';
    close.onclick = () => dialog.close();
    const caption = document.createElement('p');
    caption.textContent = enlarge.parentElement.firstChild.textContent;
    dialog.append(close, art.cloneNode(true), caption);
    dialog.addEventListener('close', () => { dialog.remove(); enlarge.focus(); }, {once:true});
    dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
    document.body.append(dialog);
    dialog.showModal();
  }
  enlarge.onclick = showImage;
  art.addEventListener('click', showImage);
}
