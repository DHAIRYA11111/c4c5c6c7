import {isSampleProduct} from './sample-box-model.js';
import { searchCatalogue, searchPack, searchProductUrl } from './catalogue-search.js';
import {productDisplayName} from './product-identity.js';
import {BOTTLE_SHIPPING,shippingCharge,cartShipping,CHECKOUT_PRICING_VERSION} from './shipping.js';
import {promoTotals} from './promo-totals.js';
import {recordBag} from './store-activity.js';
import {trackEcommerce, trackCart, trackPurchase, ecommerceItem, cartItems} from './ecommerce.js';
import {BOTTLE, bottlePricing, PACK_OPTIONS, packLabel, packPricing, christmasPrice, refreshBagPrices} from './product-pricing.js';
import essentialOils from '../content/essential-oils.json';
import snapshot from '../content/catalogue-snapshot.json';
import { productDetailUrl } from './product-links.js';
import {ensureCheckoutProfile} from './supabase.js';
import '../readable-storefront.css';
import {paymentBrandsMarkup} from './payment-brands.js';
import {loadPublicCatalogue} from './public-catalogue.js';
import {initPromoCheckout,refreshPromoTotals,checkoutPromoCode,initWelcomeOffer} from './welcome-promo.js';
import { PERFUME_PRODUCTS } from './catalogue-perfume.js';
import './ui-icons.js';
import { DEFAULT_PRODUCTS } from './catalogue.js';
import {matchesScentDirection} from './scent-directions.js';
import { AGARBATTI_PRODUCTS } from './catalogue-agarbatti.js';
import { soapProducts } from './soap-products.js';
import { supabase, getCurrentProfile, friendlyError } from './supabase.js';
import { openRazorpayCheckout } from './razorpay.js';
import { recoverProductOrder } from './order-recovery.js';
import { isBottle, isValidCartItem, cartLinePrice, cartUnitPrice, cartQuantityLabel, cartPayload } from './cart-quantity.js';
import { isWishlisted, toggleWishlist, initWishlist } from './wishlist.js';
import { productImageMarkup, bindProductImageFallbacks } from './product-art.js';

const MODE = ['candle','agarbatti','fragrance-oil','essential-oil','all'].includes(document.body.dataset.catalogue) ? document.body.dataset.catalogue : 'candle';
const CATALOGUE_URL = MODE === 'all' ? '/all-products.html' : MODE === 'essential-oil' ? '/essential-oils.html' : MODE === 'fragrance-oil' ? '/fragrance-oils.html' : MODE === 'agarbatti' ? '/agarbatti-fragrances.html' : '/candle-fragrances.html';
const $ = selector => document.querySelector(selector);
const money = value => { const n = Number(value || 0); return `₹${n.toLocaleString('en-IN', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })}`; };
const escape = value => String(value ?? '').replace(/[&<>'"]/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[char]));

// ---- Storefront copy you can edit ------------------------------------------
const DEFAULT_PACK = BOTTLE;
const readPack = value => value === BOTTLE ? BOTTLE : Number(value);
const packFromUrl = readPack(new URLSearchParams(location.search).get('pack'));
const selectedCardPack = () => searchPack($('#search')?.value) ?? (PACK_OPTIONS.includes(packFromUrl) ? packFromUrl : DEFAULT_PACK);
const packUnit = size => size === BOTTLE ? BOTTLE : 'kg';
const packAmount = (size, count = 1) => size === BOTTLE ? count : Math.round(size * count * 100) / 100;
const packItem = (product, size) => ecommerceItem(product, packAmount(size), packUnit(size));
const TRUST_STRIP = ['EST. 2001', 'OLD DELHI', '500+ BRANDS SUPPLIED'];
const FEATURE_PILLS = MODE === 'essential-oil' ? ['Choose your pack size', 'Bulk quantities', 'Dispatch in 3–4 business days'] : MODE === 'fragrance-oil' ? ['Perfume-making concentrate', 'Wholesale quantities', 'Dispatch in 3–4 business days'] : MODE === 'agarbatti' ? ['Incense fragrance compound', 'Wholesale quantities', 'Dispatch in 3–4 business days'] : MODE === 'all' ? ['Candle, incense & perfume oils', 'Wholesale quantities', 'Dispatch in 3–4 business days'] : ['Candle fragrance oil', 'Wholesale quantities', 'Dispatch in 3–4 business days'];
const PAYMENT_METHODS = ['UPI', 'Cards', 'NetBanking'];   // edit to match what you will accept
// -----------------------------------------------------------------------------

const FALLBACK_PRODUCTS = MODE === 'all' ? [...DEFAULT_PRODUCTS, ...AGARBATTI_PRODUCTS, ...PERFUME_PRODUCTS, ...essentialOils, ...soapProducts] : MODE === 'essential-oil' ? essentialOils : MODE === 'fragrance-oil' ? PERFUME_PRODUCTS : MODE === 'agarbatti' ? AGARBATTI_PRODUCTS : DEFAULT_PRODUCTS;
const LOCAL_PRODUCTS = MODE === 'all' ? (snapshot.products.length ? snapshot.products : FALLBACK_PRODUCTS) : (snapshot.products.filter(p=>p.category===MODE).length ? snapshot.products.filter(p=>p.category===MODE) : FALLBACK_PRODUCTS);
let products = LOCAL_PRODUCTS.map(product => ({...product}));
let databaseProducts = false;
let cart = [], retiredPacksRemoved = false;
try { const saved = JSON.parse(localStorage.getItem('spa_cart') || '[]'); if (Array.isArray(saved)) { cart = saved.filter(isValidCartItem); if (cart.length !== saved.length) { retiredPacksRemoved = saved.some(item => item?.quantity_unit === 'ml'); localStorage.setItem('spa_cart', JSON.stringify(cart)); } } } catch { /* Start with an empty bag when saved browser data is damaged. */ }
let visible = Infinity, filter = 'all', direction = 'all';
let priceBounds = { min: 0, max: 0 }, priceMin = 0, priceMax = 0;
let cardObserver = null;
let currentProductPage = null, pack = DEFAULT_PACK, qty = 1;
let returnFocus = null, productReturnFocus = null, toastTimer = null;

function showToast(message) { const toast = $('#toast'); if (!toast) return; clearTimeout(toastTimer); toast.textContent = message; toast.classList.add('show'); toastTimer = setTimeout(() => toast.classList.remove('show'), 5000); }
function openDrawer(id) { const drawer = $(`#${id}`); if (!drawer) return; returnFocus = document.activeElement; document.querySelectorAll('.drawer.open').forEach(item => { item.classList.remove('open'); item.inert = true; item.setAttribute('aria-hidden','true'); }); drawer.inert = false; drawer.setAttribute('aria-hidden','false'); drawer.classList.add('open'); if ($('#product-page')?.classList.contains('open')) $('#product-page').inert = true; $('#overlay')?.classList.add('show'); setTimeout(() => (drawer.querySelector('button, a, input') || drawer).focus(), 40); }
function closeDrawers() { document.querySelectorAll('.drawer').forEach(drawer => { drawer.classList.remove('open'); drawer.inert = true; drawer.setAttribute('aria-hidden','true'); }); $('#overlay')?.classList.remove('show'); if ($('#product-page')?.classList.contains('open')) $('#product-page').inert = false; else document.body.style.overflow = ''; returnFocus?.focus?.(); }
function saveCart() { recordBag(cart); try { localStorage.setItem('spa_cart', JSON.stringify(cart)); } catch { showToast('Your bag could not be saved on this browser. Please keep this page open.'); } renderCart(); }
function productPrice(product) { return Number(product.price_per_kg ?? product.price); }
const ingredientBySku = new Map(essentialOils.map(p => [p.sku, p]));
const ingredientLabel = p => ingredientBySku.get(p.sku)?.kind || 'Essential oil';
function productTag(product) { if (MODE === 'essential-oil') return ingredientBySku.get(product.sku)?.family || 'Other ingredients'; if (MODE === 'all') return product.category || 'candle'; if (MODE === 'agarbatti') return (String(product.sku || '').startsWith('DH-') || product.tag === 'dhoop' || product.collection === 'dhoop') ? 'dhoop' : 'agarbatti'; return product.collection || product.tag || 'standard'; }
function productNotes(product) { if (product.notes_verified !== true || !product.notes_source) return null; const notes = product.notes; return notes && ['top','heart','base'].some(layer => Array.isArray(notes[layer]) && notes[layer].length) ? notes : null; }
function productUsage(product) { const value = Number(product.usage_percent ?? product.usagePercent); return value > 0 && value <= 100 ? value : null; }
function bumpCart() { const el = $('#cart-btn'); if (!el) return; el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
const collectionLabel = product => product.category === 'soap-detergent' ? 'Soap and detergent fragrance oil' : product.category === 'essential-oil' ? ingredientLabel(product) : MODE === 'all' ? ({candle:'Candle fragrance oil',agarbatti:'Agarbatti & dhoop fragrance', 'fragrance-oil':'Perfume fragrance oil'}[product.category] || 'Fragrance oil') : MODE === 'fragrance-oil' ? 'Perfume fragrance oil' : ({premium:'Premium blend',signature:'Signature collection',standard:'Candle fragrance',agarbatti:'Agarbatti fragrance',dhoop:'Dhoop compound'}[productTag(product)] || 'Fragrance oil');
const matchesDirection = product => matchesScentDirection(product, direction);
function findProduct(id) { const found = products.find(product => String(product.id) === String(id) || String(product.sku) === String(id)); if (found) return found; const local = LOCAL_PRODUCTS.find(product => String(product.id) === String(id)); return local ? products.find(product => product.sku === local.sku) || local : null; }

// ---- Price filter -----------------------------------------------------------
function computePriceBounds(list) {
  const prices = list.map(productPrice).filter(n => Number.isFinite(n) && n > 0);
  if (!prices.length) return { min: 0, max: 0 };
  return { min: Math.floor(Math.min(...prices) / 50) * 50, max: Math.ceil(Math.max(...prices) / 50) * 50 };
}
function updatePriceUI() {
  const minLabel = $('#price-min-label'), maxLabel = $('#price-max-label'), fill = $('#range-fill');
  if (!minLabel) return;
  minLabel.textContent = money(priceMin); maxLabel.textContent = money(priceMax);
  const range = (priceBounds.max - priceBounds.min) || 1;
  const left = ((priceMin - priceBounds.min) / range) * 100, right = ((priceMax - priceBounds.min) / range) * 100;
  fill.style.left = `${left}%`; fill.style.right = `${100 - right}%`;
}
function refreshPriceBounds() {
  priceBounds = computePriceBounds(products);
  priceMin = priceBounds.min; priceMax = priceBounds.max;
  const minEl = $('#price-min'), maxEl = $('#price-max');
  if (minEl && maxEl) {
    minEl.min = maxEl.min = priceBounds.min; minEl.max = maxEl.max = priceBounds.max;
    minEl.value = priceBounds.min; maxEl.value = priceBounds.max;
    minEl.step = maxEl.step = 50;
  }
  updatePriceUI();
}
function bindPriceFilter() {
  const minEl = $('#price-min'), maxEl = $('#price-max');
  if (!minEl || !maxEl) return;
  minEl.oninput = () => { priceMin = Math.min(Number(minEl.value), priceMax); minEl.value = priceMin; updatePriceUI(); visible = Infinity; renderProducts(); };
  maxEl.oninput = () => { priceMax = Math.max(Number(maxEl.value), priceMin); maxEl.value = priceMax; updatePriceUI(); visible = Infinity; renderProducts(); };
}

function filteredProducts() {
  const query = ($('#search')?.value || '').trim().toLowerCase();
  const list = searchCatalogue(products, query).filter(product => {
    const price = productPrice(product);
    return (filter === 'all' || productTag(product) === filter)
      && matchesDirection(product)
      && price >= priceMin && price <= priceMax;
  });
  const sort = $('#catalogue-sort')?.value;
  if (sort === 'price-low') list.sort((a,b) => productPrice(a) - productPrice(b));
  if (sort === 'price-high') list.sort((a,b) => productPrice(b) - productPrice(a));
  if (sort === 'name') list.sort((a,b) => a.name.localeCompare(b.name));
  return list;
}
function resetFilters() { filter = 'all'; direction = 'all'; visible = Infinity; $('#search').value = ''; $('#catalogue-sort').value = 'featured'; refreshPriceBounds(); document.querySelectorAll('[data-filter], [data-direction]').forEach(button => { const active = (button.dataset.filter || button.dataset.direction) === 'all'; button.classList.toggle('active',active); button.setAttribute('aria-pressed',String(active)); }); renderProducts(); }

function observeCards() {
  const cards = document.querySelectorAll('.pcard');
  if (!('IntersectionObserver' in window)) { cards.forEach(card => card.classList.add('in-view')); return; }
  if (cardObserver) cardObserver.disconnect();
  cardObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => { if (entry.isIntersecting) { entry.target.classList.add('in-view'); cardObserver.unobserve(entry.target); } });
  }, { threshold: 0.1 });
  cards.forEach(card => cardObserver.observe(card));
}

// ---- Bottle artwork (used whenever a product has no uploaded photo) ---------
const LABEL_COLOURS = ['#e5e3d0','#d6dfcc','#e0d7ca','#d9e2d8','#e5dacf','#d9d2bd','#d6ddcf','#e2ded0'];
function hashString(text) { let h = 0; for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) >>> 0; return h; }
function readableOn(hex) { const n = parseInt(hex.slice(1), 16); const lum = 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255); return lum > 150 ? '#1b1b1b' : '#f5f0e4'; }
function wrapWords(text, max, maxLines) {
  const lines = []; let line = '';
  for (const word of text.split(/\s+/).filter(Boolean)) {
    if (line && (`${line} ${word}`).length > max) { lines.push(line); line = word; } else line = line ? `${line} ${word}` : word;
  }
  if (line) lines.push(line);
  if (lines.length > maxLines) { const kept = lines.slice(0, maxLines); kept[maxLines - 1] += '…'; return kept; }
  return lines;
}
function bottleSVG(product) {
  const bg = LABEL_COLOURS[hashString(String(product.name || product.id || '')) % LABEL_COLOURS.length];
  const fg = readableOn(bg);
  const lines = wrapWords(String(product.name || '').toUpperCase(), 12, 3);
  const size = Math.max(...lines.map(l => l.length)) > 10 ? 8.2 : 9.6;
  const first = 172 - (lines.length - 1) * 5.5;
  const text = lines.map((l, i) => `<text x="100" y="${(first + i * 11).toFixed(1)}" text-anchor="middle" font-family="DM Sans,Arial,sans-serif" font-weight="700" font-size="${size}" letter-spacing=".6" fill="${fg}">${escape(l)}</text>`).join('');
  const ridges = Array.from({ length: 7 }, (_, i) => `<line x1="${83 + i * 6}" y1="12" x2="${83 + i * 6}" y2="48" stroke="#3a3a3a" stroke-width="1.2"/>`).join('');
  return `<svg class="bottle" viewBox="0 0 200 250" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${escape(productDisplayName(product))} representative bottle illustration">
<defs><linearGradient id="bt-glass" x1="0" x2="1"><stop offset="0" stop-color="#3a1b06"/><stop offset=".28" stop-color="#9a5a1e"/><stop offset=".55" stop-color="#6d3a10"/><stop offset="1" stop-color="#2a1204"/></linearGradient>
<linearGradient id="bt-shade" x1="0" x2="1"><stop offset="0" stop-color="#000" stop-opacity=".35"/><stop offset=".3" stop-color="#fff" stop-opacity=".12"/><stop offset=".7" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".4"/></linearGradient></defs>
<ellipse cx="100" cy="238" rx="56" ry="6" fill="#000" opacity=".16"/>
<rect x="78" y="8" width="44" height="44" rx="5" fill="#1a1a1a"/>${ridges}
<rect x="85" y="50" width="30" height="16" fill="url(#bt-glass)"/>
<path d="M85 64 C85 80 60 84 60 106 L60 220 Q60 234 74 234 L126 234 Q140 234 140 220 L140 106 C140 84 115 80 115 64 Z" fill="url(#bt-glass)"/>
<rect x="60" y="112" width="80" height="94" fill="${bg}"/><rect x="60" y="112" width="80" height="94" fill="url(#bt-shade)"/>
<rect x="60" y="127" width="80" height="3" fill="#161616"/><rect x="60" y="138" width="80" height="3" fill="#161616"/>
<circle cx="100" cy="134.5" r="16" fill="#2b2b2b" stroke="#8b8b8b" stroke-width="1.2"/>
<text x="100" y="138" text-anchor="middle" font-family="Playfair Display,Georgia,serif" font-weight="600" font-size="9.5" letter-spacing="1" fill="#f1ead8">SPA</text>
${text}
<text x="100" y="197" text-anchor="middle" font-family="Playfair Display,Georgia,serif" font-style="italic" font-size="5.6" fill="${fg}" opacity=".75">Premium Fragrance Oil</text>
<path d="M66 110 L66 224" stroke="#fff" stroke-opacity=".18" stroke-width="3" stroke-linecap="round"/></svg>`;
}
const mediaHTML = product => productImageMarkup(product, {width:640,height:640});
function hydrateMedia(root = document) { if (root) bindProductImageFallbacks(root); }
const heartIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/></svg>';

// ---- Catalogue grid ---------------------------------------------------------
function renderProducts() {
  const list = filteredProducts();
  const previewPack = selectedCardPack();
  const resultUrl = product => searchProductUrl(productDetailUrl(product, CATALOGUE_URL), previewPack);
  $('#product-grid').innerHTML = list.slice(0, visible).map(product => {
    const tag = productTag(product);
    const badge = MODE === 'all' ? `<span class="pcard-badge ${tag}">${tag === 'fragrance-oil' ? 'Perfume' : tag === 'agarbatti' ? 'Incense' : tag === 'soap-detergent' ? 'Soap &amp; detergent' : tag === 'essential-oil' ? ingredientLabel(product) : 'Candle'}</span>` : (MODE === 'essential-oil' || tag === 'standard' || tag === 'agarbatti') ? '' : `<span class="pcard-badge ${tag}">${tag === 'signature' ? 'Signature' : tag === 'dhoop' ? 'Dhoop' : 'Premium'}</span>`;
    const saved = isWishlisted(product.id);
    return `<article class="pcard" tabindex="0" data-view="${escape(product.id)}" aria-label="View ${escape(productDisplayName(product))} details">
      <div class="pcard-media">${badge}<button class="catalogue-card-heart ${saved ? 'saved' : ''}" type="button" data-wishlist-id="${escape(product.id)}" aria-label="${saved ? 'Remove' : 'Save'} ${escape(productDisplayName(product))} ${saved ? 'from' : 'to'} wishlist" aria-pressed="${saved}">${heartIcon}</button>${mediaHTML(product)}</div>
      <div class="pcard-body">
        <p class="pcard-collection">${escape(product.sku)} · ${escape(collectionLabel(product))}</p>
        <h3 class="pcard-title"><a href="${escape(resultUrl(product))}">${escape(productDisplayName(product))}</a></h3>
        <p class="pcard-description">${escape(product.description || (MODE === 'agarbatti' ? 'A fragrance compound for your incense collection.' : 'Explore a new direction for your candle collection.'))}</p>
        ${christmasPrice(product) ? `<p class="sale-rate"><del>${money(packPricing(product.original_price_per_kg, previewPack).total)}</del> 10% off</p>` : ''}
        <p class="pcard-price">${money(packPricing(productPrice(product), previewPack).total)} <small>/ ${packLabel(previewPack)} · incl. GST</small></p>
        <p class="pcard-pack-note">${money(productPrice(product))} / kg · excl. GST</p>
        <button class="pill-btn" type="button" data-add="${escape(product.id)}" aria-label="Add ${packLabel(previewPack)} of ${escape(productDisplayName(product))} to bag">Add ${packLabel(previewPack)} to bag <span aria-hidden="true">+</span></button>
        <button class="pill-btn gold" type="button" data-buy="${escape(product.id)}" aria-label="Buy ${packLabel(previewPack)} of ${escape(productDisplayName(product))} now">Buy now</button>
      </div>
    </article>`;
  }).join('') || '<div class="catalogue-empty"><span aria-hidden="true">✦</span><h3>A different note, perhaps?</h3><p>No fragrances match these filters. Try another name, widen your budget or explore the full collection.</p><button type="button" id="empty-reset">Explore all fragrances →</button> <a href="/wholesale-fragrance-oils.html#quote">Ask us to help you choose</a></div>';
  const count = $('#catalogue-result-count');
  if (count) count.textContent = list.length ? `Showing ${Math.min(visible,list.length)} of ${list.length} ${MODE === 'essential-oil' ? 'ingredient' : 'fragrance'}${list.length === 1 ? '' : 's'}` : 'No matching fragrances';
  $('#empty-reset')?.addEventListener('click', resetFilters);
  const loadMore = $('#load-more');
  if (loadMore) loadMore.style.display = list.length > visible ? 'block' : 'none';
  const find = findProduct;
  document.querySelectorAll('[data-buy]').forEach(button => button.onclick = event => { event.stopPropagation(); const product=find(button.dataset.buy); if(product && addToCart(product, previewPack)) startCheckout(); });
  document.querySelectorAll('[data-add]').forEach(button => button.onclick = event => {
    event.stopPropagation();
    const product = find(button.dataset.add);
    if (!product) return;
    if (!addToCart(product, previewPack)) return;
    openDrawer('cart-drawer'); showToast(`${product.name} (${packLabel(previewPack)}) added to your bag`);
  });
  document.querySelectorAll('.catalogue-card-heart').forEach(button => button.onclick = event => { event.stopPropagation(); const product = find(button.dataset.wishlistId); if (product) { toggleWishlist(product); showToast(isWishlisted(product.id) ? `${product.name} saved to your wishlist` : `${product.name} removed from your wishlist`); } });
  document.querySelectorAll('[data-view]').forEach(card => {
    card.onclick = event => { if (event.target.closest('a, button')) return; const product = find(card.dataset.view); if (product) window.location.assign(resultUrl(product)); };
    card.onkeydown = event => { if (event.key === 'Enter' && event.target === card) { const product = find(card.dataset.view); if (product) window.location.assign(resultUrl(product)); } };
  });
  trackEcommerce('view_item_list',{item_list_id:MODE,items:list.slice(0,visible).map(p=>packItem(p,previewPack))});
  hydrateMedia($('#product-grid'));
  observeCards();
}

// ---- Product page -----------------------------------------------------------
function slideHTML(kind, product) {
  const notes = productNotes(product) || {}, usage = productUsage(product);
  if (kind === 'photo') return `<div class="pp-slide photo">${mediaHTML(product)}</div>`;
  if (kind === 'notes') return `<div class="pp-slide info"><p class="pp-slide-eyebrow">FRAGRANCE PYRAMID</p><div class="pyramid">${[['top','Top notes'],['heart','Heart notes'],['base','Base notes']].map(([k, label]) => `<div class="pyr pyr-${k}"><span>${label}</span><em>${(notes[k] || []).map(escape).join(' · ') || '—'}</em></div>`).join('')}</div><p class="pp-slide-foot">Top notes lift first, heart notes carry the character, base notes linger.</p></div>`;
  if (kind === 'usage') return `<div class="pp-slide info"><p class="pp-slide-eyebrow">LISTED FRAGRANCE LOAD</p><div class="usage-big">${usage}<small>%</small></div><p class="usage-sub">of wax weight</p><div class="usage-bar"><i style="width:${Math.min(usage * 4, 100)}%"></i></div><ul class="usage-list"><li>1 kg of wax → <b>${Number((usage * 10).toFixed(1))} g</b> of fragrance oil</li><li>200 g of wax → <b>${Number((200 * usage / 100).toFixed(1))} g</b> of fragrance oil</li></ul><p class="pp-slide-foot">Confirm the application guidance and your wax supplier’s limits. Test the complete candle before production.</p></div>`;
  return `<div class="pp-slide info"><p class="pp-slide-eyebrow">YOUR FRAGRANCE PARTNER</p><ul class="why"><li><b>25+</b>years of fragrance</li><li><b>500+</b>businesses supplied</li><li><b>3–4</b>business days dispatch</li><li><b>Delhi</b>our home since 2001</li></ul></div>`;
}
function productSlides(product) { return [['photo','Photo',''], ...(MODE === 'candle' && productNotes(product) ? [['notes','Notes','◈']] : []), ...(MODE === 'candle' && productUsage(product) ? [['usage','Usage','◒']] : []), ['quality','Our story','✦']]; }

function updatePagePrice() {
  const product = currentProductPage; if (!product) return;
  const rate = productPrice(product);
  const valEl = $('#pp-price-value'); if (valEl) valEl.textContent = money(packPricing(rate, pack).total);
  const packEl = $('#pp-pack-label'); if (packEl) packEl.textContent = `/ ${packLabel(pack)} incl. GST`;
  const amount = packAmount(pack, qty);
  const price = pack === BOTTLE ? bottlePricing(rate, qty) : packPricing(rate, amount);
  const shipping = pack === BOTTLE ? BOTTLE_SHIPPING * qty : shippingCharge(Math.round(amount * 1000));
  const totalEl = $('#pp-line-total');
  if (totalEl) totalEl.textContent = `${money(price.total + shipping)} delivered for ${qty} × ${packLabel(pack)} alone (${money(price.total)} incl. GST + ${money(shipping)} shipping)`;
  for (const link of document.querySelectorAll('#pp-details [data-bulk-quote]')) {
    const params = new URLSearchParams({sku: product.sku});
    if (pack === BOTTLE) params.set('pack', BOTTLE);
    if (amount >= 0.5 && amount <= 10000) params.set('quantity', String(amount));
    link.href = '/wholesale-fragrance-oils.html?' + params + '#quote';
  }
}

function addToCart(product, size, count = 1) {
  const unit = packUnit(size);
  const amount = packAmount(size, count);
  // Keep the same fragrance's bottle count and bulk weight on different lines.
  const existing = cart.find(item => (item.quantity_unit || 'kg') === unit &&
    (String(item.id) === String(product.id) || (product.sku && item.sku === product.sku)));
  const combined = Math.round((Number(existing?.litres || 0) + amount) * 100) / 100;
  if (combined > (unit === BOTTLE ? 1000 : 10000) || (unit !== BOTTLE && amount > 1000)) {
    showToast(unit === BOTTLE ? 'For more than 1,000 bottles of one oil, request a bulk quote.' : 'Please request a quote for this bulk quantity.');
    return false;
  }
  if (existing) existing.litres = combined;
  else cart.push({ ...product, quantity_unit: unit, litres: combined });
  const item = ecommerceItem(product, amount, unit);
  trackEcommerce('add_to_cart',{currency:'INR',value:cartLinePrice({...product, quantity_unit:unit, litres:amount}),items:[item]});
  saveCart();
  bumpCart();
  return true;
}

function openProductPage(product, selectedPack = DEFAULT_PACK) {
  if (!product) return;
  productReturnFocus = document.activeElement;
  currentProductPage = product;
  pack = selectedPack;
  qty = 1;
  const viewed = packItem(product, pack);
  trackEcommerce('view_item',{currency:'INR',value:viewed.price,items:[viewed]});
  const notes = productNotes(product), usage = productUsage(product);

  const galleryEl = $('#pp-gallery');
  if (galleryEl) {
    galleryEl.innerHTML = `<div class="pp-stage" id="pp-stage">${slideHTML('photo', product)}</div>
      <div class="pp-thumbs" aria-label="Product information">${productSlides(product).map(([kind, label, glyph]) => kind === 'photo'
        ? `<button class="pp-thumb photo active" data-slide="photo" aria-label="Product photo">${mediaHTML(product)}</button>`
        : `<button class="pp-thumb" data-slide="${kind}" aria-label="${label}"><span>${glyph}</span><small>${label}</small></button>`).join('')}</div>`;
  }

  const detailsEl = $('#pp-details');
  if (detailsEl) {
    detailsEl.innerHTML = `
      <div class="pp-trust"><i>✓</i>${TRUST_STRIP.map(escape).join(' <em>/</em> ')}</div>
      <h2 class="pp-name" id="pp-product-name">${escape(productDisplayName(product))}</h2>
      <p class="pp-sku">${escape(product.sku || '')} <span>· ${escape(collectionLabel(product))}</span></p>
      <div class="pp-pills">${(product.category === 'soap-detergent' ? ['Soap & detergent fragrance', 'Wholesale quantities', 'Dispatch in 3–4 business days'] : FEATURE_PILLS).map(item => `<span class="pp-pill">${escape(item)}</span>`).join('')}</div>
      <p class="pp-price"><span id="pp-price-value"></span><small id="pp-pack-label"></small></p>
      <p class="pp-line-total" id="pp-line-total" aria-live="polite"></p>
      ${christmasPrice(product) ? '<p class="sale-rate">Current offer · 10% off applied</p>' : ''}
      <p class="pp-taxnote">${money(productPrice(product))} per kg before 18% GST. Shipping is ${money(BOTTLE_SHIPPING)} per 100 ml bottle plus shipping for bulk packs.</p>
      <p class="pp-label">Pack size · prices include GST</p>
      <div class="pp-sizes">${PACK_OPTIONS.map(size => `<button type="button" class="pp-size ${size === pack ? 'selected' : ''}" data-pack="${size}" aria-pressed="${size === pack}">${packLabel(size)}<small>${money(packPricing(productPrice(product), size).total)}</small></button>`).join('')}</div>
      <label class="pp-custom-label" for="pp-custom-pack">A custom requirement? <input id="pp-custom-pack" type="number" inputmode="decimal" min="0.1" max="1000" step="0.01" placeholder="Enter kg" aria-describedby="pp-custom-help"></label>
      <p class="pp-custom-help" id="pp-custom-help">Bulk packs are priced by weight. For other volumes or a bulk quotation, <a data-bulk-quote href="/wholesale-fragrance-oils.html#quote">enquire with our team</a>.</p>
      <p class="pp-label">Quantity</p>
      <div class="pp-qty"><button type="button" id="pp-minus" aria-label="Decrease quantity">−</button><input id="pp-qty" type="number" min="1" max="1000" value="1" aria-label="Quantity" step="1" required><button type="button" id="pp-plus" aria-label="Increase quantity">+</button></div>
      <div class="pp-buy"><button class="pill-btn" id="pp-add">Add to bag</button><button class="pill-btn gold" id="pp-buynow">Buy now →</button></div>
      <div class="pp-more-actions"><button type="button" id="pp-save" aria-pressed="${isWishlisted(product.id)}">${heartIcon}<span>${isWishlisted(product.id) ? 'Saved to wishlist' : 'Save for later'}</span></button>${isSampleProduct(product) ? `<a href="/sample-box.html?fragrance=${encodeURIComponent(product.sku)}#build-your-box">Try it in a sample box <span>→</span></a>` : `<a href="/wholesale-fragrance-oils.html?sku=${encodeURIComponent(product.sku)}&amp;intent=sample&amp;pack=100ml#quote">Ask about a trial <span>→</span></a>`}</div>
      <p class="pp-pay-title">Secure checkout</p>
      ${paymentBrandsMarkup}
      <div class="pp-acc">
        <details open><summary>Fragrance character</summary><div class="pp-acc-body">${escape(product.description || (MODE === 'agarbatti' ? 'An incense fragrance compound available for wholesale supply. Contact our team to discuss its aroma profile and suitability for your formulation.' : 'A fragrance oil from our candle collection. Contact our team for the detailed aroma profile and formulation information.'))}</div></details>
        ${MODE === 'candle' && notes ? `<details class="candle-only"><summary>Fragrance notes</summary><div class="pp-acc-body">${['top', 'heart', 'base'].map(layer => `<div class="pp-note-row"><b>${layer}</b><span>${(Array.isArray(notes[layer]) ? notes[layer] : []).map(escape).join(', ') || '—'}</span></div>`).join('')}</div></details>` : ''}
        ${MODE === 'fragrance-oil' ? `<details><summary>About this fragrance oil</summary><div class="pp-acc-body">Catalogue inspiration: ${escape(product.inspired_by || product.name)}. Supplied by Shiv Prem Agencies as a fragrance concentrate. Brand names identify the scent inspiration; this is not an original branded perfume and has no affiliation with the named brand.</div></details>` : ''}
        <details><summary>Application & testing</summary><div class="pp-acc-body">${product.category === 'soap-detergent' ? 'Share the intended base and ask for product-specific IFRA guidance. Test a small batch before scaling up.' : product.category === 'essential-oil' ? 'Confirm the material grade and batch specification before using it in a formulation.' : MODE === 'fragrance-oil' ? 'For developing alcohol-based perfumes, oil-based perfumes and other fragrance concepts, subject to formulation compatibility. Ask for product-specific IFRA usage guidance and SDS before formulating. Dilution depends on the intended finished product. Do not apply concentrate directly to skin; test stability and compatibility in your chosen base.' : MODE === 'candle' ? `${usage ? `The listed starting fragrance load is ${usage}% of wax weight. ` : ''}Always test in your chosen wax, wick and vessel before production. Contact us for the product’s application guidance and supporting documentation.` : 'Application and dilution depend on your incense base and process. Please discuss your formulation with our team and test a small batch before production.'}</div></details>
        <details><summary>Delivery & wholesale requirements</summary><div class="pp-acc-body">Dispatch takes 3–4 business days after confirmation. For volume pricing, quantities in litres or a specific delivery requirement, <a data-bulk-quote href="/wholesale-fragrance-oils.html#quote">send us an enquiry</a> or call <a href="tel:+919599777465">+91 9599777465</a>.</div></details>
      </div>`;
  }

  const stage = $('#pp-stage');
  $('#pp-save')?.addEventListener('click', event => { toggleWishlist(product); const saved = isWishlisted(product.id); event.currentTarget.setAttribute('aria-pressed', String(saved)); event.currentTarget.querySelector('span').textContent = saved ? 'Saved to wishlist' : 'Save for later'; showToast(saved ? `${product.name} saved to your wishlist` : `${product.name} removed from your wishlist`); });
  document.querySelectorAll('.pp-thumb').forEach(button => button.onclick = () => {
    if (stage) stage.innerHTML = slideHTML(button.dataset.slide, product);
    document.querySelectorAll('.pp-thumb').forEach(item => item.classList.toggle('active', item === button));
    hydrateMedia(stage);
  });
  const customPack = $('#pp-custom-pack');
  const qtyInput = $('#pp-qty');
  function choosePack(size) {
    pack = size;
    document.querySelectorAll('.pp-size').forEach(item => {
      const selected = readPack(item.dataset.pack) === pack;
      item.classList.toggle('selected', selected);
      item.setAttribute('aria-pressed', String(selected));
    });
    updatePagePrice();
  }
  document.querySelectorAll('.pp-size').forEach(button => button.onclick = () => {
    if (customPack) customPack.value = '';
    choosePack(readPack(button.dataset.pack));
  });
  if (customPack) customPack.oninput = () => {
    if (!customPack.value) choosePack(selectedPack);
    else if (customPack.checkValidity()) choosePack(Number(customPack.value));
  };
  const setQty = value => { qty = Math.min(1000, Math.max(1, Math.floor(Number(value)) || 1)); if (qtyInput) qtyInput.value = qty; updatePagePrice(); };
  const minusBtn = $('#pp-minus'); if (minusBtn) minusBtn.onclick = () => setQty(qty - 1);
  const plusBtn = $('#pp-plus'); if (plusBtn) plusBtn.onclick = () => setQty(qty + 1);
  if (qtyInput) qtyInput.oninput = () => {
    if (qtyInput.value && qtyInput.checkValidity()) setQty(qtyInput.value);
  };
  const addSelected = () => {
    if (customPack && !customPack.reportValidity()) return false;
    if (qtyInput && !qtyInput.reportValidity()) return false;
    return addToCart(product, pack, qty);
  };
  const addBtn = $('#pp-add'); if (addBtn) addBtn.onclick = () => { if (!addSelected()) return; openDrawer('cart-drawer'); showToast(`${product.name} added to your bag`); };
  const buynowBtn = $('#pp-buynow'); if (buynowBtn) buynowBtn.onclick = () => { if (!addSelected()) return; closePP(); startCheckout(); };

  updatePagePrice();
  const page = $('#product-page');
  if (page) {
    document.querySelectorAll('body > header, body > main, body > footer, body > .announcement, body > .skip-link').forEach(element => { if (!element.inert) { element.inert = true; element.dataset.productBackground = 'true'; } });
    page.inert = false;
    page.classList.add('open');
    page.setAttribute('aria-labelledby','pp-product-name');
    page.scrollTop = 0;
    document.body.style.overflow = 'hidden';
    $('#pp-back')?.focus();
  }
  hydrateMedia(galleryEl);
}

function closePP() {
  $('#product-page').classList.remove('open');
  $('#product-page').inert = true;
  document.querySelectorAll('[data-product-background]').forEach(element => { element.inert = false; delete element.dataset.productBackground; });
  document.body.style.overflow = '';
  currentProductPage = null;
  productReturnFocus?.focus?.();
}

// ---- Bag + checkout ---------------------------------------------------------
function renderCheckoutPreview() {
  const head = $('#checkout-dialog .checkout-head');
  const total = $('#checkout-total');
  if (!head || !total) return;
  let preview = head.querySelector('.checkout-preview');
  if (!preview) {
    preview = document.createElement('section');
    preview.className = 'checkout-preview';
    preview.setAttribute('aria-label', 'Your bag');
    head.append(preview);
    const edit = document.createElement('button');
    edit.type = 'button';
    edit.textContent = 'Edit bag';
    edit.addEventListener('click', () => {
      $('#checkout-dialog').close();
      openDrawer('cart-drawer');
    });
    preview.append(document.createElement('strong'), document.createElement('span'), edit);
  }
  preview.querySelector('strong').textContent = total.textContent + ' including GST and shipping';
  preview.querySelector('span').textContent = cart.map(p => (p.sku || productDisplayName(p)) + ' · ' + cartQuantityLabel(p)).join(' / ');
  preview.hidden = !cart.length;
}

function renderCart() {
  const shipping = cartShipping(cart);
  const {subtotal,gst,total} = promoTotals(cart.reduce((sum,item)=>sum+cartLinePrice(item),0),false,shipping);

  const cartCount = $('#cart-count'); if (cartCount) cartCount.textContent = cart.length;
  const pageCount = $('#pp-cart-count'); if (pageCount) pageCount.textContent = cart.length;
  const cartSub = $('#cart-subtotal'); if (cartSub) cartSub.textContent = money(subtotal);
  const cartG = $('#cart-gst'); if (cartG) cartG.textContent = money(gst);
  for (const id of ['cart-shipping','checkout-shipping']) { const row=$('#'+id); if(row) row.textContent=money(shipping); }
  const cartTot = $('#cart-total'); if (cartTot) cartTot.textContent = money(total);
  const coSub = $('#checkout-subtotal'); if (coSub) coSub.textContent = money(subtotal);
  const coG = $('#checkout-gst'); if (coG) coG.textContent = money(gst);
  const coTot = $('#checkout-total'); if (coTot) coTot.textContent = money(total);
  refreshPromoTotals($('#checkout-form'));
  renderCheckoutPreview();
  const drawerCount = $('#drawer-count'); if (drawerCount) drawerCount.textContent = cart.length;

  const cartItems = $('#cart-items');
  if (cartItems) {
    cartItems.innerHTML = cart.length
      ? cart.map((item, index) => {
        const name = escape(productDisplayName(item));
        const unit = isBottle(item) ? packLabel(BOTTLE) : 'kg';
        const buttons = isBottle(item) ? `<div class="bottle-quantity">
          <button type="button" data-bottle="${index}" data-step="-1" aria-label="Remove one 100 ml bottle of ${name}" ${Number(item.litres) <= 1 ? 'disabled' : ''}>−</button>
          <span>${cartQuantityLabel(item)}</span>
          <button type="button" data-bottle="${index}" data-step="1" aria-label="Add one 100 ml bottle of ${name}" ${Number(item.litres) >= 1000 ? 'disabled' : ''}>+</button>
        </div>` : '';
        const detail = isBottle(item) ? `${money(cartUnitPrice(item))}/${unit} · ${money(BOTTLE_SHIPPING)} shipping per bottle` : `${cartQuantityLabel(item)} · ${money(cartUnitPrice(item))}/kg`;
        return `<div class="cart-line"><div><h4>${name}</h4><p>${detail}</p>${buttons}<button type="button" class="remove" data-remove="${index}" aria-label="Remove ${name} (${unit})">Remove</button></div><strong>${money(cartLinePrice(item))}</strong></div>`;
      }).join('')
      : '<p class="empty">Your bag is ready for something beautiful.</p>';
    cartItems.querySelectorAll('[data-bottle]').forEach(button => button.onclick = () => {
      const {bottle, step} = button.dataset;
      const item = cart[Number(bottle)];
      if (!isBottle(item)) return;
      item.litres = Math.min(1000, Math.max(1, Number(item.litres) + Number(step)));
      saveCart();
      const buttons = [...cartItems.querySelectorAll(`[data-bottle="${bottle}"]:enabled`)];
      (buttons.find(control => control.dataset.step === step) || buttons[0])?.focus();
    });
    cartItems.querySelectorAll('[data-remove]').forEach(button => button.onclick = () => { cart.splice(Number(button.dataset.remove), 1); saveCart(); });
  }
}

let profile = null, authMode = 'login';

async function loadAccountData() {
  if (!profile || !supabase) return { addresses: [], orders: [] };
  const [{ data: addresses }, { data: orders }] = await Promise.all([
    supabase.from('addresses').select('*').eq('user_id', profile.id).order('created_at', { ascending:false }),
    supabase.from('orders').select('id,order_number,total_amount,status,created_at').eq('user_id', profile.id).order('created_at', { ascending:false })
  ]);
  return { addresses: addresses || [], orders: orders || [] };
}

async function startCheckout() {
  if (!cart.length) return showToast('Add a fragrance before checking out.');
  closeDrawers();
  const form = $('#checkout-form');
  if (!form.elements.name.value) form.elements.name.value = profile?.full_name || '';
  if (!form.elements.email.value) form.elements.email.value = profile?.email || '';
  if (!form.elements.phone.value) form.elements.phone.value = profile?.phone || '';
  $('#saved-address-field')?.remove();
  const {addresses} = await loadAccountData();
  if (addresses.length) {
    const label = document.createElement('label'); label.className = 'wide'; label.id = 'saved-address-field';
    label.innerHTML = 'Use a saved address<select id="saved-address-select"><option value="">Enter a new address</option>'+addresses.map((address,index)=>`<option value="${index}">${escape(address.address_line_1)}, ${escape(address.city)}</option>`).join('')+'</select>';
    form.prepend(label);
    $('#saved-address-select').onchange = event => { if (event.target.value === '') return; const address = addresses[Number(event.target.value)]; if (!address) return; for (const [key,value] of Object.entries({name:address.recipient_name,phone:address.phone,address:address.address_line_1,city:address.city,pin:address.pin_code,notes:address.notes||''})) form.elements[key].value = value; };
  }
  renderCheckoutPreview();
  $('#checkout-dialog')?.showModal();
  trackCart('begin_checkout',cart);
}

async function saveAddress(form) {
  if (!profile || !supabase || !form.save_address) return;
  const { addresses } = await loadAccountData();
  const normalized = value => String(value || '').trim().replace(/\s+/g,' ').toLowerCase();
  if (addresses.some(address => normalized(address.address_line_1) === normalized(form.address) && normalized(address.pin_code) === normalized(form.pin))) return;
  const {error} = await supabase.from('addresses').insert({user_id:profile.id,recipient_name:form.name.trim(),phone:form.phone.trim(),address_line_1:form.address.trim(),city:form.city.trim(),pin_code:form.pin.trim(),notes:form.notes?.trim() || null});
  if (error) showToast('Your order was prepared, but this address could not be saved to your account.');
}

async function renderAccount() {
  const title = $('#account-title');
  const body = $('#account-body');
  if (!body) return;
  if (!profile) return renderAuth();
  const { addresses, orders } = await loadAccountData();
  if (title) title.textContent = `Hello, ${(profile?.full_name || 'there').split(' ')[0]}`;
  body.innerHTML = `<p class="drawer-intro">${escape(profile?.email)}</p><div class="account-summary"><p><b>${addresses.length}</b><br>saved addresses</p><p><b>${orders.length}</b><br>orders placed</p></div>${profile.role === 'admin' ? '<a class="button primary full" href="/admin.html">Open admin dashboard <span>→</span></a>' : ''}<section class="account-orders"><h3>Recent orders</h3>${orders.length ? orders.slice(0,3).map(order => `<div class="account-order"><span><b>${escape(order.order_number)}</b><small>${new Date(order.created_at).toLocaleDateString('en-IN')}</small></span><span>${money(order.total_amount)}<small>${escape(order.status)}</small></span></div>`).join('') : '<p class="empty">Your confirmed orders will appear here.</p>'}</section><section class="account-addresses"><h3>Saved addresses</h3>${addresses.length ? addresses.map(address => '<div class="address-card"><b>'+escape(address.recipient_name)+'</b><p>'+escape(address.address_line_1)+'<br>'+escape(address.city)+' · '+escape(address.pin_code)+'<br>'+escape(address.phone)+'</p></div>').join('') : '<p class="empty">Choose “Save this address” during checkout and it will appear here.</p>'}</section><button id="logout" class="text-link logout-button">Log out</button>`;
  const logoutBtn = $('#logout');
  if (logoutBtn) logoutBtn.onclick = async () => { await supabase.auth.signOut(); profile = null; renderAuth(); showToast('You have been logged out.'); };
}

function renderAuth() {
  const title = $('#account-title'); if (title) title.textContent = authMode === 'create' ? 'Create account' : 'Welcome back';
  const body = $('#account-body'); if (!body) return;
  body.innerHTML = `<p class="drawer-intro">Sign in to save delivery addresses and track every order.</p><form id="auth-form">${authMode === 'create' ? '<label>Full name<input id="auth-name" autocomplete="name" required placeholder="Your name"></label>' : ''}<label>Email address<input id="auth-email" autocomplete="email" type="email" required placeholder="you@company.com"></label><label>Password<input id="auth-password" autocomplete="${authMode === 'create' ? 'new-password' : 'current-password'}" type="password" required minlength="6" placeholder="At least 6 characters"></label><button class="button primary full" type="submit">${authMode === 'create' ? 'Create account' : 'Sign in'} <span>→</span></button></form><p class="auth-switch">${authMode === 'create' ? 'Already have an account?' : 'New here?'} <button type="button" id="auth-mode">${authMode === 'create' ? 'Sign in' : 'Create account'}</button></p>`;
  const modeBtn = $('#auth-mode');
  if (modeBtn) modeBtn.onclick = () => { authMode = authMode === 'create' ? 'login' : 'create'; renderAuth(); };
  const form = $('#auth-form');
  if (form) form.onsubmit = async event => {
    event.preventDefault(); if (!supabase) return showToast('Account access is temporarily unavailable. Please contact our team for help with an order.');
    const email = $('#auth-email').value.trim(), password = $('#auth-password').value;
    const submit = form.querySelector('button[type="submit"]');
    if (submit.disabled) return;
    submit.disabled = true;
    const result = authMode === 'create' ? await supabase.auth.signUp({email,password,options:{data:{full_name:$('#auth-name')?.value.trim()||''}}}) : await supabase.auth.signInWithPassword({email,password});
    submit.disabled = false;
    if (result.error) return showToast(friendlyError(result.error));
    if (authMode === 'create' && !result.data.session) return showToast('Please check your email to confirm your new account.');
    profile = await getCurrentProfile(); await renderAccount(); showToast('You are signed in.');
  };
}

async function submitCheckout(event) {
  event.preventDefault();
  if (!cart.length) return showToast('Add a fragrance before checking out.');
  if (!supabase || !databaseProducts) return showToast('Online ordering is being prepared for these products. Please call +91 9599777465 or send us an enquiry to place your order.');
  const form = Object.fromEntries(new FormData(event.target));
  const submitBtn = $('#checkout-submit-btn');
  if (submitBtn?.disabled) return;
  const originalBtnText = submitBtn?.innerHTML;
  const restoreButton = () => { if (submitBtn) { submitBtn.disabled = false; submitBtn.innerHTML = originalBtnText; } };
  if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = 'Preparing your order…'; }
  try {
    profile = await ensureCheckoutProfile();
    const { data: liveProducts, error: liveProductsError } = await supabase.from('products').select('*').eq('active', true);
    if (liveProductsError) throw liveProductsError;
    const byId = new Map((liveProducts || []).map(product => [String(product.id),product]));
    const bySku = new Map((liveProducts || []).map(product => [product.sku,product]));
    const liveMatch = item => byId.get(String(item.id)) || (item.sku && bySku.get(item.sku));
    const removedCount = cart.filter(item => !liveMatch(item)).length;
    if (removedCount) {
      cart = cart.filter(item => liveMatch(item)); saveCart(); restoreButton();
      return showToast(`${removedCount} unavailable item(s) were removed. Please review your updated bag before continuing.`);
    }
    const refreshedCart = cart.map(item => ({...item,...liveMatch(item),litres:item.litres,quantity_unit:item.quantity_unit}));
    const priceChanged = refreshedCart.some((item,index) => Math.round(cartUnitPrice(item)*100) !== Math.round(cartUnitPrice(cart[index])*100));
    cart = refreshedCart; saveCart();
    if (priceChanged) { const status=$('#checkout-status'); if(status) status.textContent='A product price has changed. Please review your updated total, then continue.'; restoreButton(); return; }
    const orderData = { pricing_version: CHECKOUT_PRICING_VERSION, promo_code: checkoutPromoCode(event.target), name: form.name, email: form.email, phone: form.phone, address: { address: form.address, city: form.city, pin: form.pin, notes: form.notes } };
    const orderItems = cart.map(item => ({ ...cartPayload(item), price_per_kg:item.price_per_kg }));
    let data = await recoverProductOrder(supabase,profile.id,orderItems,orderData);
    if (!data) {
      const result = await supabase.rpc(orderItems.some(isBottle) ? 'create_bottle_order' : 'create_order', { order_data: orderData, item_data: orderItems.map(({id,litres,quantity_unit})=>({id,litres,quantity_unit})) });
      if (result.error) throw result.error;
      data = result.data;
    }
    const expected = promoTotals(cart.reduce((sum,item)=>sum+cartLinePrice(item),0),!!orderData.promo_code,cartShipping(cart));
    if (!data?.id || Number(data.total_amount)!==expected.total) throw new Error('Your order total changed. Review your bag and try again.');
    try { await saveAddress(form); } catch { showToast('Your order was prepared, but this address could not be saved to your account.'); }
    if (submitBtn) submitBtn.textContent = 'Opening secure payment…';
    await openRazorpayCheckout({
      amountInRupees: data.total_amount, receipt: data.order_number,
      name: form.name, email: form.email, phone: form.phone,
      notes: { order_number: data.order_number, order_id: data.id },
      onSuccess: async () => {
        trackPurchase(data,cartItems(cart));
        cart = []; saveCart(); $('#checkout-dialog')?.close(); event.target.reset(); restoreButton();
        showToast(`Payment verified. Order ${data.order_number} confirmed.`);
        await renderAccount();
      },
      onError: paymentErr => { const message = `Order ${data.order_number} is saved. ${paymentErr.message || 'Payment could not be completed.'}`; const status = $('#checkout-status'); if (status) { status.className = 'form-status error wide'; status.textContent = message; } showToast(message); restoreButton(); },
      onDismiss: () => { showToast('Payment window closed. Your bag is saved and you can retry when ready.'); restoreButton(); }
    });
  } catch (error) { showToast(friendlyError(error)); restoreButton(); }
}

async function loadCatalog() {
  if (!supabase) return;
  const { data, error } = await loadPublicCatalogue();
  if (!error && data?.length) {
    if (refreshBagPrices(cart, data)) saveCart();
    const list = data.filter(p => MODE === 'all' || p.category === MODE || (MODE === 'candle' && !p.category));
    if (!list.length) return;
    // Keep the local image and ingredient classification when absent on live rows.
    const localBySku = Object.fromEntries([...LOCAL_PRODUCTS, ...DEFAULT_PRODUCTS, ...AGARBATTI_PRODUCTS, ...PERFUME_PRODUCTS, ...soapProducts].map(p => [String(p.sku), p]));
    products = list.map(p => {
      const local = localBySku[String(p.sku)];
      return { ...p, image_url: p.image_url || local?.image_url, kind: p.kind || local?.kind, family: p.family || local?.family };
    });
    databaseProducts = true;
    refreshPriceBounds();
    renderProducts();
  }
}

function bindEvents() {
  const cartBtn = $('#cart-btn'); if (cartBtn) cartBtn.onclick = () => openDrawer('cart-drawer');
  const ppCart = $('#pp-cart'); if (ppCart) ppCart.onclick = () => openDrawer('cart-drawer');
  const accountBtn = $('#account-btn'); if (accountBtn) accountBtn.onclick = () => { openDrawer('account-drawer'); renderAccount(); };
  const overlay = $('#overlay'); if (overlay) overlay.onclick = closeDrawers;

  document.querySelectorAll('[data-close]').forEach(button => button.onclick = closeDrawers);
  document.querySelectorAll('.modal-close').forEach(button => button.onclick = () => button.closest('dialog')?.close());
  const search = $('#search');
  if (search) {
    search.placeholder = 'Scent, SKU or application';
    search.maxLength = 100;
    search.oninput = () => { visible = Infinity; renderProducts(); };
  }
  $('#catalogue-search-toggle')?.addEventListener('click', () => { $('#catalogue').scrollIntoView({behavior:'smooth',block:'start'}); search?.focus({preventScroll:true}); });
  $('#catalogue-sort')?.addEventListener('change', () => { visible = Infinity; renderProducts(); });
  $('#reset-filters')?.addEventListener('click', resetFilters);
  document.querySelectorAll('[data-direction]').forEach(button => button.addEventListener('click', () => { direction = button.dataset.direction; visible = Infinity; document.querySelectorAll('[data-direction]').forEach(item => { const active = item === button; item.classList.toggle('active', active); item.setAttribute('aria-pressed', String(active)); }); renderProducts(); }));
  const filters = $('#filters');
  if (filters) filters.onclick = event => {
    const selected = event.target.closest('[data-filter]');
    if (!selected) return;
    filter = selected.dataset.filter;
    visible = Infinity;
    document.querySelectorAll('[data-filter]').forEach(button => { const active = button === selected; button.classList.toggle('active', active); button.setAttribute('aria-pressed', String(active)); });
    renderProducts();
  };
  const loadMore = $('#load-more'); if (loadMore) loadMore.onclick = () => { const firstNewIndex = visible; visible += 12; renderProducts(); const nextCard = document.querySelectorAll('.pcard')[firstNewIndex]; nextCard?.focus({preventScroll:true}); nextCard?.scrollIntoView({behavior:'smooth',block:'nearest'}); };
  const checkoutBtn = $('#checkout-btn'); if (checkoutBtn) checkoutBtn.onclick = startCheckout;
  const checkoutForm = $('#checkout-form'); if (checkoutForm) checkoutForm.onsubmit = submitCheckout;
  const ppBack = $('#pp-back'); if (ppBack) ppBack.onclick = closePP;
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') { if (document.querySelector('dialog[open]')) return; if (document.querySelector('.drawer.open')) closeDrawers(); else if ($('#product-page')?.classList.contains('open')) closePP(); }
    if (event.key === 'Tab') { const container = document.querySelector('dialog[open]') || document.querySelector('.drawer.open') || document.querySelector('#product-page.open'); if (!container) return; const nodes = [...container.querySelectorAll('button:not([disabled]),a[href],input:not([disabled]),select,summary,[tabindex="0"]')].filter(node => node.offsetParent !== null); const first = nodes[0], last = nodes[nodes.length - 1]; if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); } else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); } }
  });
  window.addEventListener('storage', event => { if (event.key === 'spa_cart') { try { const saved = JSON.parse(event.newValue || '[]'); cart = Array.isArray(saved) ? saved.filter(isValidCartItem) : []; renderCart(); } catch { /* Keep the current bag if another tab writes invalid data. */ } } });
}

async function init() {
  const total = $('#checkout-total');
  if (total) new MutationObserver(renderCheckoutPreview).observe(total, { childList:true,subtree:true,characterData:true });
  refreshPriceBounds();
  bindPriceFilter();
  renderProducts();
  renderCart();
  bindEvents();
  initWishlist();
  document.querySelectorAll('.drawer:not(.open)').forEach(drawer => { drawer.inert = true; drawer.setAttribute('aria-hidden','true'); drawer.setAttribute('role','dialog'); drawer.setAttribute('aria-modal','true'); });
  $('#product-page').inert = true;
  const params = new URLSearchParams(location.search);
  if ([...document.querySelectorAll('[data-filter]')].some(button => button.dataset.filter === params.get('tag'))) { filter=params.get('tag'); document.querySelectorAll('[data-filter]').forEach(button=>{button.classList.toggle('active',button.dataset.filter===filter);button.setAttribute('aria-pressed',String(button.dataset.filter===filter));}); renderProducts(); }
  if (params.get('search')) { $('#search').value = params.get('search'); renderProducts(); }
  renderAccount();
  if (supabase) {
    profile = await getCurrentProfile();
    renderAccount();
    supabase.auth.onAuthStateChange(() => {
      setTimeout(async () => { profile = await getCurrentProfile(); renderAccount(); }, 0);
    });
    await loadCatalog();
  }
  if (params.get('bag') === '1') {
    openDrawer('cart-drawer');
    const current = new URL(location.href);
    current.searchParams.delete('bag');
    history.replaceState(history.state, '', current);
  }
  if (location.hash === '#search') $('#search')?.focus();
  const linkedProduct = params.get('p');
  if (linkedProduct) {
    const found = findProduct(linkedProduct);
    if (!found) return showToast('This fragrance is no longer available. Explore the current collection below.');
    const linkedPack = params.has('pack') ? packFromUrl : selectedCardPack();
    if (!PACK_OPTIONS.includes(linkedPack)) {
      openProductPage(found);
      return showToast('This pack is unavailable. Please choose a current pack size.');
    }
    openProductPage(found, linkedPack);
    if (params.get('buy') === '1') {
      // Refreshing the checkout entry must never silently add the same pack twice.
      const current = new URL(location.href);
      current.searchParams.delete('buy');
      history.replaceState(history.state, '', current);
      $('#pp-buynow')?.click();
    }
  }
}
document.addEventListener('click',event=>{const a=event.target.closest('.pcard-title a');if(!a)return;const card=a.closest('.pcard');const p=findProduct(card?.dataset.view);if(p)trackEcommerce('select_item',{item_list_id:MODE,items:[packItem(p,selectedCardPack())]});});
init().catch(() => showToast('Some live details could not load. You can still explore the collection or contact our team.'));

if (retiredPacksRemoved) showToast('Individual 10 ml bottles are no longer available and were removed from your bag. You can still choose the seven-fragrance sample box.');

initPromoCheckout(document.querySelector('#checkout-form'),{subtotal:()=>cart.reduce((sum,item)=>sum+cartLinePrice(item),0),shipping:()=>cartShipping(cart)});
