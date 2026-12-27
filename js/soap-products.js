import catalogue from '../content/soap-fragrances.json' with {type: 'json'};

export const SOAP_CATEGORY = 'soap-detergent';
export const SOAP_COLLECTION = 'soap-detergent-cosmetic-fragrances.html';
export const soapProducts = catalogue.map(product => ({
  ...product, category: SOAP_CATEGORY, collection: 'standard'
}));
const paths = new Map(soapProducts.map(product => [product.sku, product.slug + '.html']));
export const soapPath = sku => paths.get(sku);
export const soapRows = soapProducts.map(({sku, name, description, category, collection, price_per_kg}) =>
  ({sku, name, description, category, collection, price_per_kg, active: true}));
