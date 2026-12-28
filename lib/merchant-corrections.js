import corrections from '../content/merchant-corrections.json' with {type:'json'};
import {PACK_SIZES_KG, packPricing} from '../js/product-pricing.js';
import {shippingCharge} from '../js/shipping.js';
import {CHRISTMAS_KIT} from '../js/christmas-kit-model.js';

const xml = value => String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[char]));

// Match the existing automatically discovered IDs exactly. This supplemental
// source updates attributes only; it does not create offers or submit images.
export function merchantCorrections(products) {
  const catalogue = new Map(products.map(product => [product.sku, product]));
  const items = corrections.map(offer => {
    if (offer.kind === 'christmas-kit') {
      return `<item><g:id>${xml(offer.id)}</g:id><g:shipping><g:country>IN</g:country><g:price>${CHRISTMAS_KIT.shipping.toFixed(2)} INR</g:price></g:shipping></item>`;
    }
    const product = catalogue.get(offer.sku);
    if (!product || product.active === false || !Number.isFinite(Number(product.price_per_kg)) || Number(product.price_per_kg) <= 0 || !PACK_SIZES_KG.includes(offer.kg)) {
      throw new Error('Current catalogue cannot validate a corrected offer');
    }
    const price = offer.attribute === 'price'
      ? `<g:price>${packPricing(product.price_per_kg, offer.kg).total.toFixed(2)} INR</g:price>`
      : '';
    const shipping = `<g:shipping><g:country>IN</g:country><g:price>${shippingCharge(Math.round(offer.kg * 1000)).toFixed(2)} INR</g:price></g:shipping>`;
    return `<item><g:id>${xml(offer.id)}</g:id>${price}${shipping}</item>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0" xmlns:g="http://base.google.com/ns/1.0"><channel><title>Shiv Prem existing offer corrections</title><link>https://www.shivpremagencies.in/</link><description>Current checkout prices and delivery charges for existing Google offers.</description>${items.join('')}</channel></rss>`;
}
