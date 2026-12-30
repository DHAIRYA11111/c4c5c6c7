import {productDisplayName} from './product-identity.js';
import productSeo from '../content/product-seo.json' with {type:'json'};

// Keep the visible identity consistent with the reviewed search metadata.
// Generic accord names remain generic; only already-reviewed inspirations use that label.
export function productHeading(p) {
 if (p.category === 'soap-detergent') return p.name + ' Soap Fragrance Oil';
 if (p.category === 'agarbatti') {
  if (p.sku.startsWith('DH-')) return /dhoop$/i.test(p.name) ? p.name + ' Fragrance' : p.name + ' Dhoop Fragrance';
  return p.name + ' Agarbatti Fragrance';
 }
 if (p.category === 'candle') {
  const name = productDisplayName(p);
  return /candle fragrance oil$/i.test(name) ? name : name.replace(/\s+candle$/i, '') + ' Candle Fragrance Oil';
 }
 if (p.category !== 'fragrance-oil') return productDisplayName(p);
 const reviewed = productSeo[p.sku];
 const inspired = reviewed?.name === p.name && reviewed?.category === p.category && /-Inspired\b/.test(reviewed.title);
 return `${p.name}${inspired ? '-Inspired' : ''} Perfume Fragrance Oil`;
}
