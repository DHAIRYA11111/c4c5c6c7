import { productDisplayName } from './product-identity.js';
import { PACK_SIZES_KG } from './product-pricing.js';

const collections = [
  { category: 'soap-detergent', path: '/soap-detergent-cosmetic-fragrances.html', label: 'Soap & detergent fragrance oils', terms: ['soap', 'detergent', 'laundry'] },
  { category: 'candle', path: '/candle-fragrances.html', label: 'Candle fragrance oils', terms: ['candle'] },
  { category: 'fragrance-oil', path: '/fragrance-oils.html', label: 'Perfume fragrance oils', terms: ['perfume', 'concentrate'] },
  { category: 'essential-oil', path: '/essential-oils.html', label: 'Essential oils & ingredients', terms: ['essential', 'ingredient', 'carrier'] },
  { category: 'agarbatti', path: '/agarbatti-fragrances.html', label: 'Agarbatti & dhoop fragrances', terms: ['incense', 'agarbatti', 'dhoop'] }
];

export function collectionForProduct(product) {
  return collections.find(collection => collection.category === (product.category || 'candle'));
}

// Catalogue spellings and transliterations. Aliases never change the label or SKU.
const aliases = new Map(Object.entries({
  oudh: 'oud', gulab: 'rose', gulaab: 'rose', 'गुलाब': 'rose', 'मोगरा': 'mogra',
  'चन्दन': 'chandan', 'चंदन': 'chandan', 'वनीला': 'vanilla',
  'अगरबत्ती': 'agarbatti', 'धूप': 'dhoop', 'मोमबत्ती': 'candle', 'साबुन': 'soap',
  'परफ्यूम': 'perfume', agarbati: 'agarbatti', aggarbatti: 'agarbatti', dhup: 'dhoop',
  candles: 'candle', perfumes: 'perfume', soaps: 'soap', oils: 'oil', fragrances: 'fragrance',
  concentrates: 'concentrate', ingredients: 'ingredient', compounds: 'compound'
}));

function words(text) {
  return String(text ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f'’]/g, '')
    .replace(/\bag+ar[ -]+bat+ii?\b/g, 'agarbatti').replace(/\bpine[ -]+apple\b/g, 'pineapple')
    .replace(/\blemon[ -]+grass\b/g, 'lemongrass')
    .split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean).map(word => aliases.get(word) || word);
}

const appTokens = new Set(collections.flatMap(entry => entry.terms));
const filler = new Set(['and', 'for', 'making', 'pack', 'packs', 'sku', 'code']);
const stockCode = /\b(ag|dh|fo|eo|sd|c|s)[\s_\p{Pd}]*(\d{1,3})\b/iu;
const weight = /\b(\d+(?:\.\d+)?)\s*(kg|kgs|kilograms?|g|gm|gms|grams?)\b/i;

function parseQuery(query) {
  let text = String(query ?? '').trim();
  const size = text.match(weight);
  let packKg;
  if (size) {
    packKg = Number(size[1]) / (/^g/i.test(size[2]) ? 1000 : 1);
    text = text.replace(weight, ' ');
  }
  const code = text.match(stockCode);
  const sku = code ? code[1].toUpperCase() + '-' + code[2].padStart(3, '0') : '';
  const tokens = words(text.replace(stockCode, ' ')).filter(token => !filler.has(token));
  // In 'agarbatti perfume' and 'soap perfume' the first term identifies the application.
  const compound = tokens.some(token => ['incense','agarbatti','dhoop','soap','detergent','laundry'].includes(token));
  const applications = tokens.filter(token => appTokens.has(token) && !(compound && token === 'perfume'));
  if (applications.includes('agarbatti') && applications.includes('dhoop')) {
    applications.splice(applications.indexOf('agarbatti'), 1);
    applications.splice(applications.indexOf('dhoop'), 1, 'incense');
  }
  const terms = tokens.filter(token => !appTokens.has(token));
  return { sku, packKg, applications, terms };
}

export function namedCollection(query) {
  const { sku, packKg, applications, terms } = parseQuery(query);
  if (sku || packKg !== undefined || !applications.length || terms.some(t => !['fragrance','oil','compound'].includes(t))) return;
  const collection = collections.find(entry => applications.every(token => entry.terms.includes(token)));
  // Preserve the subgroup when the landing page combines several types.
  if (collection?.category === 'agarbatti' && !applications.includes('incense') && applications.length === 1) return;
  if (applications.includes('carrier')) return;
  return collection;
}

function matchesApplication(product, token) {
  const collection = collectionForProduct(product);
  if (!collection?.terms.includes(token)) return false;
  if (token === 'dhoop' || token === 'agarbatti') {
    const isDhoop = /^DH-/i.test(product.sku) || product.tag === 'dhoop' || product.collection === 'dhoop';
    return (token === 'dhoop') === isDhoop;
  }
  if (token === 'carrier') return /carrier/i.test(product.kind || '');
  if (token === 'essential') return /^essential oil$/i.test(product.kind || '');
  return true;
}

function searchScore(product, {sku, packKg, applications, terms}) {
  if (sku && sku !== String(product.sku).toUpperCase()) return 0;
  if (packKg !== undefined && !PACK_SIZES_KG.includes(packKg)) return 0;
  if (!applications.every(token => matchesApplication(product, token))) return 0;
  if (!terms.length) return 1;
  const name = words([product.name, productDisplayName(product)].join(' '));
  const notes = product.notes_verified === true && product.notes_source ? Object.values(product.notes || {}).flat() : [];
  const type = product.category === 'essential-oil' ? product.kind : 'fragrance oil';
  const range = product.category === 'agarbatti' || product.category === 'soap-detergent' ? 'compound' : '';
  const details = words([type, range, product.family, product.collection, product.tag, product.inspired_by,
    product.description, ...notes].join(' '));
  // Descriptions sometimes compare other SKUs. Only the product's own code matches a SKU query.
  let score = 1;
  for (const term of terms) {
    if (name.includes(term)) score += 4;
    else if (name.some(word => word.startsWith(term))) score += 2;
    else if (!details.some(word => word.startsWith(term))) return 0;
  }
  return score + Number(terms.includes(name[0]));
}

export function matchesCatalogueQuery(product, query) {
  return !query || searchScore(product, parseQuery(query)) > 0;
}

export function searchCatalogue(products, query) {
  if (!query) return products.slice();
  const parsed = parseQuery(query);
  return products.map(product => ({product, score: searchScore(product, parsed)}))
    .filter(result => result.score > 0)
    .sort((a,b) => b.score - a.score).map(result => result.product);
}

export function searchPack(query) {
  const { packKg } = parseQuery(query);
  return PACK_SIZES_KG.includes(packKg) ? packKg : undefined;
}

export function searchProductUrl(path, kg) {
  return PACK_SIZES_KG.includes(kg) ? path + (path.includes('?') ? '&' : '?') + 'pack=' + kg : path;
}

export function resultListing(matches, query) {
  const pages = new Set(matches.map(product => collectionForProduct(product)?.path));
  const path = pages.size === 1 ? [...pages][0] : null;
  return (path || '/all-products.html') + '?search=' + encodeURIComponent(query);
}
