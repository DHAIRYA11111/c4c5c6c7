import {supabase} from './supabase.js';
export const wishlistHeart = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true" focusable="false"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/></svg>';
import { productImageMarkup, bindProductImageFallbacks } from './product-art.js';
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const key = 'spa_wishlist';
let saved = [];
try { const data = JSON.parse(localStorage.getItem(key) || '[]'); saved = Array.isArray(data) ? data.filter(p => p && typeof p === 'object' && p.id) : []; } catch {}
let ready = false;
let lastFocus;
export const isWishlisted = id => saved.some(p => String(p.id) === String(id));
export const getWishlist = () => [...saved];

export function toggleWishlist(product) {
  if (!product?.id) return;
  if (isWishlisted(product.id)) saved = saved.filter(p => String(p.id) !== String(product.id));
  else saved.push({ id: product.id, sku: product.sku, name: product.name, category: product.category, price: product.price_per_kg ?? product.price, original_price_per_kg: product.original_price_per_kg, image_url: product.image_url });
  try { localStorage.setItem(key, JSON.stringify(saved)); } catch {}
  renderWishlist();
  window.dispatchEvent(new CustomEvent('wishlistchange', { detail: getWishlist() }));
}

export function renderWishlist() {
  document.querySelector('#wishlist-btn')?.setAttribute('aria-label', `Open wishlist (${saved.length} saved)`);
  document.querySelectorAll('#wishlist-count, #wishlist-drawer-count').forEach(el => { el.textContent = saved.length; el.hidden = false; });
  document.querySelectorAll('[data-wishlist-id]').forEach(button => {
    const selected = isWishlisted(button.dataset.wishlistId);
    button.classList.toggle('saved', selected);
    button.setAttribute('aria-pressed', String(selected));
    if (!button.querySelector('svg')) button.innerHTML = wishlistHeart;
    button.setAttribute('aria-label', `${selected ? 'Remove from' : 'Save to'} wishlist`);
  });
  const list = document.querySelector('#wishlist-items');
  if (!list) return;
  list.innerHTML = saved.length ? saved.map(p => {
    const page = p.category === 'fragrance-oil' ? 'fragrance-oils.html' : p.category === 'agarbatti' ? 'agarbatti-fragrances.html' : p.category === 'essential-oil' ? 'essential-oils.html' : p.category === 'soap-detergent' ? 'all-products.html' : 'candle-fragrances.html';
    return `<article class="wishlist-line"><a href="${page}?p=${encodeURIComponent(p.id)}">${productImageMarkup(p,{width:80,height:80})}</a><div><a href="${page}?p=${encodeURIComponent(p.id)}"><h4>${esc(p.name)}</h4></a><p>${'₹'+Number(p.price).toLocaleString('en-IN')} / kg</p></div><button type="button" data-remove-saved="${esc(p.id)}" aria-label="Remove ${esc(p.name)} from wishlist">×</button></article>`;
  }).join('') : '<div class="wishlist-empty"><span>♡</span><h3>A few favourites, just for you.</h3><p>Tap a heart to keep the fragrances you love in one place.</p><a href="/candle-fragrances.html" class="button primary">Explore the library ↗︎</a></div>';
  list.querySelectorAll('[data-remove-saved]').forEach(button => button.onclick = () => toggleWishlist(saved.find(p => String(p.id) === button.dataset.removeSaved)));
  bindProductImageFallbacks(list);
}

export function initWishlist() {
  if (ready) { renderWishlist(); return; }
  ready = true;
  if (saved.length && supabase) supabase.from('products').select('id,sku,price_per_kg,original_price_per_kg').eq('active',true).then(({data,error})=>{
    if(error||!data)return;
    saved=saved.map(item=>{const live=data.find(p=>p.id===item.id||(item.sku&&p.sku===item.sku));return live?{...item,price:live.price_per_kg,original_price_per_kg:live.original_price_per_kg}:item;});
    try{localStorage.setItem(key,JSON.stringify(saved));}catch{}
    renderWishlist();
  }).catch(()=>{});
  if (!document.querySelector('#wishlist-drawer')) document.body.insertAdjacentHTML('beforeend', '<aside class="drawer wishlist-drawer" id="wishlist-drawer" role="dialog" aria-modal="true" aria-labelledby="wishlist-title" aria-hidden="true" inert><div class="drawer-head"><h2 id="wishlist-title">Your favourites <span id="wishlist-drawer-count">0</span></h2><button class="close" id="close-wishlist" aria-label="Close wishlist">×</button></div><div id="wishlist-items" class="wishlist-items"></div></aside>');
  const drawer = document.querySelector('#wishlist-drawer');
  const close = () => { drawer.classList.remove('open'); drawer.inert = true; drawer.setAttribute('aria-hidden','true'); document.querySelector('#overlay')?.classList.remove('show'); if (!document.querySelector('#product-page.open')) document.body.style.overflow = ''; lastFocus?.focus(); };
  document.querySelector('#wishlist-btn')?.addEventListener('click', () => {
    lastFocus = document.activeElement;
    document.querySelectorAll('.drawer.open').forEach(el => { el.classList.remove('open'); el.inert = true; el.setAttribute('aria-hidden','true'); });
    drawer.inert = false; drawer.setAttribute('aria-hidden','false'); drawer.classList.add('open'); document.querySelector('#overlay')?.classList.add('show'); drawer.querySelector('.close')?.focus(); renderWishlist();
  });
  drawer.querySelector('.close')?.addEventListener('click', close);
  document.querySelector('#overlay')?.addEventListener('click', close);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && drawer.classList.contains('open')) close(); });
  window.addEventListener('storage', e => { if (e.key === key) { try { saved = JSON.parse(e.newValue || '[]').filter(p=>p?.id); } catch { saved = []; } renderWishlist(); } });
  renderWishlist();
}
