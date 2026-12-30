import {BOTTLE, bottlePricing} from './product-pricing.js';

export const isBottle = item => item?.quantity_unit === BOTTLE;
export function isValidCartItem(item) {
  if (!item?.id || !Number.isFinite(Number(item.price_per_kg ?? item.price)) || Number(item.price_per_kg ?? item.price) <= 0) return false;
  const qty = Number(item.litres);
  if (isBottle(item)) return Number.isInteger(qty) && qty >= 1 && qty <= 1000;
  return (!item.quantity_unit || item.quantity_unit === 'kg') && Number.isFinite(qty) && qty >= 0.1 && qty <= 10000 && Math.round(qty * 100) / 100 === qty;
}
export const isTenMl = item => item.quantity_unit === 'ml';
export const tenMlPrice = item => item.price_10ml == null ? Math.round(Number(item.price_per_kg ?? item.price)) / 100 : Number(item.price_10ml);
export const cartLinePrice = item => {
  if (isBottle(item)) return bottlePricing(item.price_per_kg ?? item.price, Number(item.litres)).base;
  if (isTenMl(item)) return Math.round(tenMlPrice(item) * 100) * (Number(item.litres) / 10) / 100;
  // Mirror PostgreSQL's line-by-line rounding using integer paise and hundredths of a kilogram.
  return Math.round(Math.round(Number(item.price_per_kg ?? item.price) * 100) * Math.round(Number(item.litres) * 100) / 100) / 100;
};
export const cartUnitPrice = item => isBottle(item) ? bottlePricing(item.price_per_kg ?? item.price).base : isTenMl(item) ? tenMlPrice(item) : Number(item.price_per_kg ?? item.price);
export const cartQuantityLabel = item => isBottle(item) ? String(Number(item.litres)) + " × 100 ml" : isTenMl(item) ? `${Number(item.litres) / 10} × 10 ml` : Number(item.litres) < 1 ? `${Math.round(Number(item.litres) * 1000)} g` : `${Number(item.litres)} kg`;
export const cartPayload = item => ({id:item.id, litres:Number(item.litres), quantity_unit:isBottle(item) ? BOTTLE : isTenMl(item) ? 'ml' : 'kg'});
