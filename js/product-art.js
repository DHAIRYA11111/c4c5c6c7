import {ingredientArtwork} from './ingredient-art.js';
import {isMislabeledPhoto} from './product-photo-policy.js';
import {optimizedImage,imageWidths} from './optimized-images.js';
import '../product-art.css';

const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const PRODUCT_ART_TEMPLATE = '/assets/products/fragrance-template.webp';

// Existing photographs and admin uploads remain untouched. The shared blank-label
// photograph is typeset with real product data for products awaiting photography.
export function productImageMarkup(product, options = {}) {
  const {className = '', loading = 'lazy', width = 640, height = 640} = options;
  const art = ingredientArtwork(product, {width, loading, className});
  if (art) return art;
  if (product.category === 'soap-detergent' && !product.image_url) {
    const density = product.name.length > 14 ? "compact" : product.name.length > 9 ? "medium" : "regular";
    return `<span class="product-art product-art--named product-art--soap ${esc(className)}"><img src="/assets/products/soap-fragrance-bottle-320.webp" srcset="/assets/products/soap-fragrance-bottle-320.webp 320w, /assets/products/soap-fragrance-bottle-640.webp 640w" sizes="(max-width: 600px) 45vw, 320px" width="${width}" height="${height}" loading="${loading}" alt="${esc(product.name)} catalogue illustration"><span class="product-art__name product-art__name--${density}" aria-hidden="true">${esc(product.name)}</span></span>`;
  }
  const perfume = product.category === 'fragrance-oil';
  const source = optimizedImage((isMislabeledPhoto(product)?null:product.image_url) || (perfume ? '/assets/products/perfume-oil-template.webp' : PRODUCT_ART_TEMPLATE));
  const isTemplate = isMislabeledPhoto(product) || !product.image_url || source === PRODUCT_ART_TEMPLATE || source === '/assets/products/perfume-oil-template.webp';
  const name = String(product.name || 'Fragrance oil');
  const alt = source.includes('/catalogue-illustrations/') ? name + ' catalogue illustration' : name + ' — Shiv Prem Agencies fragrance oil';
  const density = name.length > 29 ? 'compact' : name.length > 17 ? 'medium' : 'regular';
  return `<span class="product-art ${isTemplate ? 'product-art--named' : ''} ${perfume ? 'product-art--perfume' : ''} ${esc(className)}"><img src="${esc(source)}" alt="${esc(alt)}" width="${Number(width)||640}" height="${Number(height)||640}" loading="${loading === 'eager' ? 'eager' : 'lazy'}" decoding="async" ${source.endsWith('.webp') ? `srcset="${source.replace(/\.webp$/, '-480.webp')} 480w, ${(imageWidths[source]||1600)>800 ? source.replace(/\.webp$/,'-800.webp')+' 800w, ' : ''}${source} ${imageWidths[source] || 1600}w" sizes="${width <= 100 ? width + 'px' : '(max-width: 640px) 48vw, (max-width: 1000px) 33vw, 420px'}"` : ''}>${isTemplate ? `<span class="product-art__name product-art__name--${density}" aria-hidden="true">${esc(name)}</span>` : ''}</span>`;
}

export function bindProductImageFallbacks(root = document) {
  root.querySelectorAll('.product-art:not(.product-art--ingredient) img').forEach(img => {
    if(img.dataset.fallbackBound) return;
    img.dataset.fallbackBound = 'true';
    img.addEventListener('error', () => {
      if(img.getAttribute('src') === PRODUCT_ART_TEMPLATE) return;
      const wrapper = img.closest('.product-art');
      const name = img.alt.replace(/ — Shiv Prem Agencies fragrance oil$/, '');
      wrapper.outerHTML = productImageMarkup({name}, {className: wrapper.className.replace(/product-art\S*/g, '').trim()});
    }, {once:true});
  });
}
