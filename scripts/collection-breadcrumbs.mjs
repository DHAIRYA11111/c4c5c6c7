import {readFile, writeFile} from 'node:fs/promises';

const site = 'https://www.shivpremagencies.in';
const collectionPages = {
  'candle-fragrances.html': 'Candle fragrance oils',
  'fragrance-oils.html': 'Perfume fragrance oils',
  'agarbatti-fragrances.html': 'Agarbatti & dhoop fragrances',
  'all-products.html': 'Fragrance oils and ingredients',
  'wholesale-fragrance-oils.html': 'Wholesale Fragrance Oil Supplier in India',
};

for (const [file, name] of Object.entries(collectionPages)) {
  const path = new URL('../' + file, import.meta.url);
  const html = await readFile(path, 'utf8');
  const url = site + '/' + file;
  const schema = /(<script type="application\/ld\+json">)([\s\S]*?)(<\/script>)/;
  const match = html.match(schema);
  if (!match) throw new Error('Missing collection schema on ' + file);
  const {'@context': context = 'https://schema.org', '@graph': graph, ...page} = JSON.parse(match[2]);
  const entities = graph ?? [page];
  const breadcrumbId = url + '#breadcrumb';
  const breadcrumb = {
    '@type': 'BreadcrumbList',
    '@id': breadcrumbId,
    itemListElement: [
      {'@type': 'ListItem', position: 1, name: 'Home', item: site + '/'},
      {'@type': 'ListItem', position: 2, name, item: url},
    ],
  };
  const withBreadcrumb = entities
    .filter(entity => entity['@type'] !== 'BreadcrumbList')
    .map(entity => ['CollectionPage', 'WebPage'].includes(entity['@type'])
      ? {...entity, breadcrumb: {'@id': breadcrumbId}}
      : entity);
  const data = JSON.stringify({'@context': context, '@graph': [...withBreadcrumb, breadcrumb]}).replaceAll('<', '\\u003c');
  await writeFile(path, html.replace(schema, (_, start, raw, end) => start + data + end));
}
