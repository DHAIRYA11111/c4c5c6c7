export const BASE_SHIPPING = 50;
export const CHECKOUT_PRICING_VERSION = 'shipping-2026-11-12';

export function shippingCharge(grams) {
  return grams > 0 ? BASE_SHIPPING + 30 * Math.max(0, Math.ceil((grams - 100) / 100)) : 0;
}

export function cartShipping(items) {
  // The legacy litres field stores the weight in kilograms for bulk packs.
  const grams = items.reduce((sum, item) => sum + Math.round(Number(item.litres) * 1000), 0);
  return shippingCharge(grams);
}
