import {soapPath} from './soap-products.js';
import publishedPages from '../content/product-pages.json';

export function productDetailUrl(product, catalogueUrl) {
  if (product.category === 'soap-detergent' && soapPath(product.sku)) return '/' + soapPath(product.sku);
  if (product.category === 'soap-detergent') return '/all-products.html?p=' + encodeURIComponent(product.sku || product.id);
  if (Object.hasOwn(publishedPages, product.sku)) return publishedPages[product.sku];
  return catalogueUrl + '?p=' + encodeURIComponent(product.sku || product.id);
}
