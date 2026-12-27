export const isTenMl = item => item.quantity_unit === 'ml';
export const tenMlPrice = item => item.price_10ml == null ? Math.round(Number(item.price_per_kg ?? item.price)) / 100 : Number(item.price_10ml);
export const cartLinePrice = item => {
  if (isTenMl(item)) return Math.round(tenMlPrice(item) * 100) * (Number(item.litres) / 10) / 100;
  // Mirror PostgreSQL's line-by-line rounding using integer paise and hundredths of a kilogram.
  return Math.round(Math.round(Number(item.price_per_kg ?? item.price) * 100) * Math.round(Number(item.litres) * 100) / 100) / 100;
};
export const cartUnitPrice = item => isTenMl(item) ? tenMlPrice(item) : Number(item.price_per_kg ?? item.price);
export const cartQuantityLabel = item => isTenMl(item) ? `${Number(item.litres) / 10} × 10 ml` : Number(item.litres) < 1 ? `${Math.round(Number(item.litres) * 1000)} g` : `${Number(item.litres)} kg`;
export const cartPayload = item => ({id:item.id, litres:Number(item.litres), quantity_unit:isTenMl(item) ? 'ml' : 'kg'});
