export const SAMPLE_COUNT = 7;
export const SAMPLE_VOLUME_ML = 10;
export const SAMPLE_PRICE = 999;
export const SAMPLE_STORAGE_KEY = 'spa_sample_box';
export const SAMPLE_CATEGORIES = ['candle', 'agarbatti', 'soap-detergent', 'essential-oil'];
export const SAMPLE_RANGES = {
  candle: 'Candle', agarbatti: 'Agarbatti', dhoop: 'Dhoop',
  'soap-detergent': 'Soap & detergent', 'essential-oil': 'Essential oils & ingredients'
};
export function isSampleProduct(p) {
  return Boolean(p?.sku && p.active !== false && SAMPLE_CATEGORIES.includes(p.category) && !/^FO-/i.test(p.sku));
}
export function sampleRange(p) {
  return p.category === 'agarbatti' && p.sku.startsWith('DH-') ? 'dhoop' : p.category;
}
export function sampleLabel(p) {
  return SAMPLE_RANGES[sampleRange(p)];
}
const recommendations = ['C-039', 'AG-005', 'SD-002', 'DH-009', 'EO-001', 'S-017', 'C-042',
  'C-004', 'C-030', 'C-008', 'C-009', 'AG-008', 'AG-011', 'DH-010', 'EO-023'];
export function fillSamples(selection, candidates) {
  const available = new Set(candidates.filter(isSampleProduct).map(product => product.sku));
  const preferred = recommendations.filter(sku => available.has(sku));
  return [...new Set([...selection, ...preferred, ...available])].slice(0, SAMPLE_COUNT);
}

export function normaliseSelection(selection, availableProducts) {
  const available = new Set(availableProducts.filter(isSampleProduct).map(product => product.sku));
  return [...new Set(Array.isArray(selection) ? selection.filter(sku => typeof sku === 'string' && available.has(sku)) : [])].slice(0, SAMPLE_COUNT);
}

export function toggleSample(selection, sku, availableProducts) {
  const current = normaliseSelection(selection, availableProducts);
  if (current.includes(sku)) return current.filter(value => value !== sku);
  if (!availableProducts.some(product => isSampleProduct(product) && product.sku === sku)) throw new Error('This fragrance is not currently available.');
  if (current.length >= SAMPLE_COUNT) throw new Error('Your seven spaces are filled. Remove a fragrance to try another.');
  return [...current, sku];
}

export function resolveSampleIds(selection, liveProducts) {
  if (!Array.isArray(selection) || selection.length !== SAMPLE_COUNT || new Set(selection).size !== SAMPLE_COUNT) throw new Error('Choose seven different fragrances to complete your box.');
  const bySku = new Map(liveProducts.filter(isSampleProduct).map(product => [product.sku, product]));
  const missing = selection.filter(sku => !bySku.has(sku));
  if (missing.length) throw new Error('One or more selected fragrances are unavailable for online ordering. Update your selection or send it to our team.');
  return selection.map(sku => bySku.get(sku).id);
}

export function sampleTotals() {
  const subtotal = Math.round((SAMPLE_PRICE / 1.18) * 100) / 100;
  return { subtotal, gst: Math.round((SAMPLE_PRICE - subtotal) * 100) / 100, total: SAMPLE_PRICE, volumeMl: SAMPLE_COUNT * SAMPLE_VOLUME_ML };
}

// Only an exact code match can take a buyer from a trial to the same oil.
export function sampleByCode(code, products) {
  const key = String(code ?? '').trim().toUpperCase().replace(/[\s-]/g, '');
  if (!key) return;
  return products.find(p => isSampleProduct(p) && p.sku.replace(/-/g, '').toUpperCase() === key);
}

export function sampleLinkState(code, selection, products) {
  const product = sampleByCode(code, products);
  if (!product) return { state: 'unavailable' };
  if (selection.includes(product.sku)) return { state: 'selected', product };
  if (selection.length >= SAMPLE_COUNT) return { state: 'full', product };
  return { state: 'add', product };
}
