import ingredients from '../content/essential-oils.json' with {type: 'json'};

const ingredientSkus = new Set(ingredients.map(({sku}) => sku));
const bottle = '/assets/catalogue-containers/shiv-prem-silver-bottle.webp';
const smallBottle = bottle.replace('.webp', '-480.webp');
const escape = value => String(value).replace(/[&<>"']/g, c =>
  ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])
);

function botanicalSource(product) {
  return ingredientSkus.has(product.sku) && product.image_url?.startsWith('/assets/catalogue-illustrations/')
    ? product.image_url
    : '';
}

export function ingredientArtwork(product, {width = 640, loading = 'lazy', className = '', detail = false} = {}) {
  const source = botanicalSource(product);
  if (!source) return '';
  const sizes = width <= 100 ? width + 'px' : detail ? '(max-width: 800px) 90vw, 640px' : '(max-width: 640px) 48vw, (max-width: 1000px) 33vw, 420px';
  const eager = loading === 'eager' ? ' fetchpriority="high"' : '';
  const thumb = escape(source.replace('.webp', '-160.webp'));
  const medium = escape(source.replace('.webp', '-480.webp'));
  return `<span class="product-art product-art--ingredient ${escape(className)}">
    <img class="ingredient-art-container" src="${bottle}" srcset="${smallBottle} 480w, ${bottle} 1000w" sizes="${sizes}" alt="${detail ? 'Shiv Prem Agencies silver bottle design' : ''}" width="1000" height="1000" loading="${loading}" decoding="async"${eager}>
    ${detail ? '' : `<img class="ingredient-art-plant" src="${thumb}" srcset="${thumb} 160w, ${medium} 480w" sizes="${width <= 100 ? '32px' : '(max-width: 640px) 16vw, 136px'}" alt="${escape(product.name)} botanical artwork" width="160" height="160" loading="${loading}" decoding="async">`}
  </span>`;
}

export function ingredientBotanicalDetail(product) {
  const source = botanicalSource(product);
  if (!source) return '';
  const name = escape(product.name);
  return `<details class="ingredient-art-detail">
    <summary aria-label="View ${name} artwork"><img src="${escape(source.replace('.webp', '-160.webp'))}" alt="Botanical illustration for ${name}" width="56" height="56" loading="lazy" decoding="async"><span>View ${name} artwork</span></summary>
    <img class="ingredient-art-detail-image" src="${escape(source)}" alt="${name} botanical artwork" width="1000" height="1000" loading="lazy" decoding="async">
  </details>`;
}
