import {BOTTLE} from './product-pricing.js';
export const BOTTLE_SHIPPING = 80;
export const BASE_SHIPPING = 50;
export const CHECKOUT_PRICING_VERSION = 'shipping-2026-11-12';

export function shippingCharge(grams) {
  return grams > 0 ? BASE_SHIPPING + 30 * Math.max(0, Math.ceil((grams - 100) / 100)) : 0;
}

export function cartShipping(items) {
  // Each bottle has its own delivery fee. Only kg lines use combined weight.
  let grams = 0, bottles = 0;
  for (const item of items) {
    if (item.quantity_unit === BOTTLE) bottles += Number(item.litres);
    else if (!item.quantity_unit || item.quantity_unit === 'kg') grams += Math.round(Number(item.litres) * 1000);
  }
  return shippingCharge(grams) + bottles * BOTTLE_SHIPPING;
}
