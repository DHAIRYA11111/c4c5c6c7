import {soapProducts, soapPath, SOAP_CATEGORY} from '../js/soap-products.js';
import {scentProfile} from '../js/scent-guide.js';
import {BOTTLE, PACK_OPTIONS, packPricing, packLabel, christmasPrice} from '../js/product-pricing.js';
import {soapProductParagraphs} from './soap-product-copy.mjs';
import {readFile, writeFile} from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const origin = 'https://www.shivpremagencies.in';
const collectionPath = '/soap-detergent-cosmetic-fragrances.html';
const collectionName = 'Soap, detergent and cosmetic fragrances';
const bottle = '/assets/products/soap-fragrance-bottle-';
const artStyles = '<link rel="stylesheet" href="/product-art.css">';
const snapshot = JSON.parse(await readFile(new URL('content/catalogue-snapshot.json', root), 'utf8'));
const active = snapshot.products.filter(p => p.category === SOAP_CATEGORY);
const pages = JSON.parse(await readFile(new URL('content/product-pages.json', root), 'utf8'));
const products = active;
const productSeo = JSON.parse(await readFile(new URL('content/product-seo.json', root), 'utf8'));
const escape = value => String(value).replace(/[&<>"']/g, char => ({
  '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
}[char]));
const money = value => '₹' + value.toLocaleString('en-IN', {minimumFractionDigits: 2, maximumFractionDigits: 2});
function productPath(product) {
  return pages[product.sku] || '/' + soapPath(product.sku);
}

function bottleArt(product, portrait = false) {
  if (product.image_url) return `<img src="${escape(product.image_url)}" width="320" height="320" alt="${escape(product.name)}" loading="lazy">`;
  const density = product.name.length > 22 ? 'compact' : product.name.length > 14 ? 'medium' : 'regular';
  const sizes = portrait
    ? '(max-width: 600px) calc(100vw - 44px), (max-width: 1320px) 45vw, 580px'
    : '(max-width: 600px) 43vw, (max-width: 800px) 29vw, 260px';
  return `<div class="product-art product-art--named product-art--soap">
    <img src="${bottle}${portrait ? '1200' : '320'}.webp" srcset="${bottle}320.webp 320w, ${bottle}640.webp 640w${portrait ? ', ' + bottle + '1200.webp 1200w' : ''}" sizes="${sizes}" alt="${portrait ? escape(product.name) + ' catalogue bottle illustration' : ''}" width="${portrait ? 1200 : 320}" height="${portrait ? 1200 : 320}" decoding="async" ${portrait ? 'fetchpriority="high"' : 'loading="lazy"'}>
    <span class="product-art__name product-art__name--${density}" aria-hidden="true">${escape(product.name)}</span>
  </div>`;
}

const families = [...new Set(products.map(product => scentProfile(product)?.family).filter(Boolean))].sort();
const tiles = products.map(product => {
  const profile = scentProfile(product);
  const sale = christmasPrice(product);
  const price = rate => money(packPricing(rate, BOTTLE).total);
  return `
  <article class="soap-product-card" data-soap-product="${escape(product.sku)}" data-family="${escape(profile?.family || '')}" data-rate="${product.price_per_kg}" data-regular="${sale ? product.original_price_per_kg : ''}">
    <a href="${productPath(product)}">
      <div class="soap-card-media">${bottleArt(product)}${sale ? '<span class="soap-offer">10% off</span>' : ''}</div>
      <div class="soap-card-body">
        <h3>${escape(product.name)}</h3>
        <p class="soap-notes">${escape(profile?.notes.join(' · ') || 'Soap & detergent fragrance')}</p>
        <p class="soap-rate"><strong>${price(product.price_per_kg)}</strong>${sale ? ` <del>${price(product.original_price_per_kg)}</del>` : ''}</p>
        <small><span data-pack-size>${packLabel(BOTTLE)}</span> · incl. GST</small>
        <span class="soap-card-cta">View product <span aria-hidden="true">→</span></span>
      </div>
    </a>
  </article>`;
}).join('');
const productGrid = `<div data-soap-grid>
  <div class="soap-tools" hidden>
    <div class="soap-controls">
      <label class="soap-product-search">Search fragrances<input type="search" placeholder="Name, note, code or pack size" autocomplete="off" data-soap-search></label>
      <label>Pack size<select data-soap-pack>${PACK_OPTIONS.map(size => `<option value="${size}">${packLabel(size)}</option>`).join('')}</select></label>
      <label>Sort by<select data-soap-sort><option value="name">Name A–Z</option><option value="low">Price low to high</option><option value="high">Price high to low</option></select></label>
    </div>
    <div class="soap-families" role="group" aria-label="Scent family">
      <button type="button" data-family="" aria-pressed="true">All scents</button>
      ${families.map(family => `<button type="button" data-family="${escape(family)}" aria-pressed="false">${escape(family)}</button>`).join('')}
    </div>
  </div>
  <div class="soap-results">
    <p class="soap-product-count" data-soap-count role="status">${products.length} fragrances</p>
    <button type="button" data-soap-reset hidden>Clear filters</button>
  </div>
  <div class="soap-product-grid">${tiles}
  </div>
</div>`;

for (const file of ['index.html', collectionPath.slice(1)]) {
  const path = new URL(file, root);
  const source = await readFile(path, 'utf8');
  const slot = /<!-- SOAP_PRODUCTS_START -->[\s\S]*?<!-- SOAP_PRODUCTS_END -->/;
  if (!slot.test(source)) throw new Error('Missing soap product cards in ' + file);
  const search = '<script type="module" src="/js/soap-catalogue-search.js"></script>';
  let page = source.replace(slot, () => '<!-- SOAP_PRODUCTS_START -->\n' + productGrid + '\n<!-- SOAP_PRODUCTS_END -->');
  if (!page.includes(artStyles)) page = page.replace('</head>', artStyles + '</head>');
  if (!page.includes(search)) page = page.replace('</body>', search + '</body>');
  await writeFile(path, page);
}

// Preserve previously published URLs if an administrator takes an oil off sale.
const activeSkus = new Set(active.map(p => p.sku));
export const unavailableSoapPaths = [];
for (const p of soapProducts.filter(p => !activeSkus.has(p.sku))) {
  const file = soapPath(p.sku);
  unavailableSoapPaths.push(file);
  const name = escape(p.name) + ' Soap Fragrance Oil';
  const scentDetails = soapProductParagraphs(p).slice(0, 2).map(text => `<p>${escape(text)}</p>`).join('');
  const page = `<!doctype html><html lang="en-IN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${name} | Shiv Prem Agencies</title><meta name="description" content="${escape(productSeo[p.sku]?.description ?? p.description)}"><link rel="canonical" href="${origin}/${file}"><link rel="stylesheet" href="/product-detail.css"></head><body><header class="product-header"><a href="/">Shiv Prem Agencies</a><nav aria-label="Main navigation"><a href="${collectionPath}">Soap &amp; detergent</a></nav></header><main><h1>${name}</h1><p>This fragrance is currently unavailable to order.</p><p>${escape(p.description)}</p>${scentDetails}<a href="${collectionPath}">Browse available soap and detergent fragrances</a></main></body></html>`;
  await writeFile(new URL(file,root), page);
}
