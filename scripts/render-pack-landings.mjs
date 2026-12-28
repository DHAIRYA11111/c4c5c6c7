import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { PACK_SIZES_KG, christmasPrice, packLabel, packLandingPath, packPricing } from '../js/product-pricing.js';
import { shippingCharge } from '../js/shipping.js';

const dist = new URL('../dist/', import.meta.url);
const content = new URL('../content/', import.meta.url);
const { products } = JSON.parse(await readFile(new URL('catalogue-snapshot.json', content), 'utf8'));
const pages = JSON.parse(await readFile(new URL('product-pages.json', content), 'utf8'));
const currency = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' });
const packSizes = PACK_SIZES_KG.filter(kg => kg !== 0.5);
const sourceAssets = /("(?:\.\/)?assets\/|, assets\/)/g;

for (const product of products) {
  const productPath = pages[product.sku];
  if (!productPath) throw new Error('Missing product page for ' + product.sku);
  const html = (await readFile(new URL(productPath.slice(1), dist), 'utf8'))
    .replace(sourceAssets, match => match.startsWith(',') ? ', /assets/' : '"/assets/');
  const packDirectory = new URL(packLandingPath(productPath, packSizes[0]).slice(1), dist);
  await mkdir(new URL('./', packDirectory), { recursive: true });
  for (const kg of packSizes) {
    const label = packLabel(kg);
    const price = packPricing(product.price_per_kg, kg);
    let variant = html
      .replace(`<option value="${kg}">`, `<option value="${kg}" selected>`)
      .replace(/ data-quick-pack="0\.5" aria-current="true"/, ' data-quick-pack="0.5"')
      .replace(` data-quick-pack="${kg}"`, ` data-quick-pack="${kg}" aria-current="true"`)
      .replace(/(data-pack-heading>)[^<]+/, '$1' + label.toUpperCase() + ' PACK')
      .replace(/(data-pack-total>)[^<]+/, '$1' + currency.format(price.total))
      .replace(/(data-pack-delivered>)[^<]+/, '$1' + currency.format(price.total + shippingCharge(Math.round(kg * 1000))))
      .replace(/(data-pack-base>)[^<]+/, '$1' + currency.format(price.base))
      .replace(/(data-pack-label>)[^<]+/, '$1' + label)
      .replace(/(data-pack-shipping>)[^<]+/, '$1' + currency.format(shippingCharge(kg * 1000)))
      .replaceAll('quantity=0.5#quote', `quantity=${kg}#quote`)
      .replaceAll('name="pack" value="0.5"', `name="pack" value="${kg}"`)
      .replace(/(data-buy-label>)Buy now · 500 g/, '$1Buy now · ' + label);
    if (christmasPrice(product)) {
      const regularPrice = currency.format(packPricing(product.original_price_per_kg, kg).total);
      variant = variant.replace(/(data-sale-rate[^>]*>[^<]*<del>)[^<]+/, '$1' + regularPrice);
    }
    await writeFile(new URL(packLandingPath(productPath, kg).slice(1), dist), variant);
  }
}
