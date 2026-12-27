// Keep saved catalogue names and URLs stable while distinguishing same-name oils.
export function productDisplayName(product) {
  const name = product.name || product.product_name || '';
  const ambiguousOil = /^(Rose|Lemongrass|Ylang Ylang|Lavender) Oil$/i.exec(name.trim());
  if (ambiguousOil) {
    if (product.category === 'essential-oil' || /^EO-/.test(product.sku || '')) return `${ambiguousOil[1]} Essential Oil`;
    if (product.category === 'candle' || /^C-/.test(product.sku || '')) return `${ambiguousOil[1]} Candle Fragrance Oil`;
  }
  return name;
}

export function orderItemIdentity(item, products = []) {
  const product = products.find(product => product.id === item.product_id);
  const category = item.category || product?.category;
  const label = ({candle: 'Candle fragrance oil', 'essential-oil': 'Essential oils & ingredients', 'fragrance-oil': 'Perfume fragrance oil', agarbatti: 'Agarbatti & dhoop', 'soap-detergent': 'Soap and detergent fragrance oil', 'sample-box': 'Discovery box'})[category] || category || '';
  return [product?.sku || item.sku, label].filter(Boolean).join(' · ');
}
