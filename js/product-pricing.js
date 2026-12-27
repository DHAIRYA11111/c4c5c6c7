// Keep pack prices aligned with checkout's integer-paise, line-level rounding.
export const PACK_SIZES_KG = [0.5, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
export const packLabel = kg => Number(kg) < 1 ? `${Math.round(Number(kg) * 1000)} g` : `${Number(kg)} kg`;
export function packLandingPath(productPath, kg) {
  if (kg === 0.5) return productPath + '?pack=0.5';
  return '/packs/' + productPath.replace(/^\//, '').replace(/\.html$/, '') + '/' + kg + 'kg.html';
}

export function packPricing(rate, kg) {
  const basePaise = Math.round(Math.round(Number(rate) * 100) * Math.round(Number(kg) * 100) / 100);
  const gstPaise = Math.round(basePaise * 18 / 100);
  return {base: basePaise / 100, gst: gstPaise / 100, total: (basePaise + gstPaise) / 100};
}

// The catalogue and the order function both use the current rate. Original
// rates are only for comparison and never enter the payable amount.
export function christmasPrice(product) {
  const regular = Math.round(Number(product.original_price_per_kg) * 100);
  const current = Math.round(Number(product.price_per_kg) * 100);
  return regular > current && Math.round(regular * 90 / 100) === current;
}

export function refreshBagPrices(cart, catalogue) {
  const byId = new Map(catalogue.map(p => [p.id,p]));
  let changed = false;
  for (const item of cart) {
    const product = byId.get(item.id);
    if (!product || item.quantity_unit === 'ml') continue;
    if (item.price_per_kg === product.price_per_kg && item.original_price_per_kg === product.original_price_per_kg) continue;
    item.price_per_kg = product.price_per_kg;
    item.original_price_per_kg = product.original_price_per_kg;
    changed = true;
  }
  return changed;
}
