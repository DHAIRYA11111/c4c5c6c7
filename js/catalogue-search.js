import { productDisplayName } from './product-identity.js';

const collections = [
  { category: 'soap-detergent', path: '/soap-detergent-cosmetic-fragrances.html', label: 'Soap & detergent fragrance oils', terms: ['soap fragrance oil', 'soap fragrance', 'detergent fragrance', 'soap and detergent'] },
  { category: 'candle', path: '/candle-fragrances.html', label: 'Candle fragrance oils', terms: ['candle fragrance', 'candle oil'] },
  { category: 'fragrance-oil', path: '/fragrance-oils.html', label: 'Perfume fragrance oils', terms: ['perfume oil', 'perfume concentrate'] },
  { category: 'essential-oil', path: '/essential-oils.html', label: 'Essential oils & ingredients', terms: ['essential oil'] },
  { category: 'agarbatti', path: '/agarbatti-fragrances.html', label: 'Agarbatti & dhoop fragrances', terms: ['incense fragrance', 'agarbatti fragrance', 'dhoop fragrance'] }
];

export function collectionForProduct(product) {
  return collections.find(collection => collection.category === (product.category || 'candle'));
}

export function namedCollection(query) {
  const term = query.toLowerCase().trim().replace(/\s+/g, ' ').replace(/s$/, '');
  return collections.find(collection => [collection.label.toLowerCase().replace(/s$/, ''), ...collection.terms].includes(term));
}

export function matchesCatalogueQuery(product, query) {
  if (!query) return true;
  const collection = collectionForProduct(product);
  const notes = product.notes_verified && product.notes_source ? Object.values(product.notes || {}).flat() : [];
  const tagLabels = {premium: 'Premium blend', signature: 'Signature collection', dhoop: 'Dhoop compound'};
  const fields = [product.name, productDisplayName(product), product.sku, product.category, product.description,
    product.collection, product.tag, tagLabels[product.tag || product.collection], product.family, product.kind, collection?.label, ...(collection?.terms || []), ...notes];
  return fields.some(field => String(field ?? '').toLowerCase().includes(query));
}

export function resultListing(matches, query) {
  const pages = new Set(matches.map(product => collectionForProduct(product)?.path));
  const path = pages.size === 1 ? [...pages][0] : null;
  return (path || '/all-products.html') + '?search=' + encodeURIComponent(query);
}
