// Shorten only redundant title suffixes. Preserve product names, application,
// inspiration labels and the commercial signal; never truncate mid-word.
export function compactProductTitle(title) {
  if ([...title].length <= 65) return title;
  const compact = title
    .replace('Fragrance Oil for Candles | Bulk Supply | Shiv Prem', 'Candle Fragrance Oil | Bulk | Shiv Prem')
    .replace(' | Bulk Supply | Shiv Prem', ' | Bulk | Shiv Prem')
    .replace(' Wholesale India | Shiv Prem Agencies', ' Wholesale India | Shiv Prem');
  return compact;
}

// Keep the reviewed name, application and any differentiating product code.
export function bottleProductTitle(title) {
  const name = compactProductTitle(title).split(' | ')[0]
    .replace('Fragrance Oil for Candles', 'Candle Fragrance Oil')
    .replace(/ (Bulk Supplier in India|Wholesale Prices in India|Wholesale India)$/, '');
  const full = name + ' 100 ml & Bulk | Shiv Prem';
  return [...full].length <= 65 ? full : name + ' 100 ml | Shiv Prem';
}

const guideTitles = {
  'guide-choosing-candle-fragrance-oils.html': 'Choosing Candle Fragrance Oils | Shiv Prem Agencies',
  'guide-choosing-soap-detergent-fragrance-oils.html': 'Soap & Laundry Detergent Fragrance Oil Buying Guide | Shiv Prem',
  'guide-fragrance-load-calculator.html': 'Candle Fragrance Load Calculator | Shiv Prem Agencies',
};
export function journalPageTitle(title, path) {
  const branded = title + ' | Shiv Prem Agencies';
  return guideTitles[path] ?? (branded.length <= 70 ? branded : title);
}
