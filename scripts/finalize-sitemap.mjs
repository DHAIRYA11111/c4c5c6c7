import {readFile, writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {journalArticles} from '../content/journal.mjs';

const root = new URL('../', import.meta.url);
const file = new URL('content/page-modifications.json', root);
let history = {};
try { history = JSON.parse(await readFile(file, 'utf8')); } catch {}
const now = new Date().toLocaleDateString('en-CA', {timeZone: 'Asia/Kolkata'});
const sitemapFile = new URL('public/sitemap.xml', root);
let sitemap = await readFile(sitemapFile, 'utf8');
const records = [...sitemap.matchAll(/<url><loc>([^<]+)<\/loc>(?:<lastmod>[^<]+<\/lastmod>)?<\/url>/g)];
// Sitemap dates come from the editorial record. A rebuild or a change to the
// shared page template cannot establish when the page's own content changed.
const editorialDates = new Map(journalArticles.map(({slug, published, updated}) => [`${slug}.html`, updated || published]));
for (const file of ['index','journal','agarbatti-fragrances','fragrance-oils','fragrance-ag-020-poshak','fragrance-ag-039-poshak','fragrance-dh-005-dev-dhoop','fragrance-dh-010-havan-dhoop','fragrance-c-002-aaa-fawak','fragrance-eo-012-cinnamon-oil','fragrance-eo-013-cinnamon-bark-oil']) {
  editorialDates.set(file+'.html','2026-12-24');
}
editorialDates.set('christmas-candle-fragrance-kit.html', '2026-12-12');
editorialDates.set('sample-box.html', '2026-12-30');
editorialDates.set('wholesale-fragrance-oils.html', '2026-12-30');
editorialDates.set('500g-candle-fragrance-oils.html', '2026-12-30');
editorialDates.set('candle-fragrances.html', '2026-12-30');
editorialDates.set('soap-detergent-cosmetic-fragrances.html', '2026-12-30');
editorialDates.set('journal.html', '2026-12-29');
// The bottle launch added a purchasable size, a price and delivery terms to these pages.
const launchPages = Object.values(JSON.parse(await readFile(new URL('content/product-pages.json', root), 'utf8')));
for (const path of launchPages) editorialDates.set(path.replace(/^\//, ''), '2026-12-30');
for (const page of ['index','100ml-fragrance-oils','all-products','agarbatti-fragrances','fragrance-oils','essential-oils',
 'terms-conditions','shipping-delivery','privacy']) editorialDates.set(page+'.html', '2026-12-30');
const imageUses = new Map();
const pages = [];

function preferredImage(html, pageUrl) {
  for (const [, raw] of html.matchAll(/<script\b[^>]*\s+type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)) {
    const schema = JSON.parse(raw);
    const page = (schema['@graph'] ?? [schema]).find(entity => entity['@type'] === 'ItemPage');
    const contentUrl = page?.primaryImageOfPage?.contentUrl;
    if (!contentUrl) continue;
    const image = new URL(contentUrl);
    if (image.origin === new URL(pageUrl).origin) return image.href;
  }
}

for (const [entry, url] of records) {
  const path = new URL(url).pathname.slice(1) || 'index.html';
  const html = await readFile(new URL(path, root), 'utf8');
  const hash = createHash('sha256').update(html).digest('hex');
  const previous = history[path];
  // Store activity uses this artifact as its page allowlist.
  const buildDate = previous?.hash === hash ? previous.lastmod : now;
  history[path] = {hash, ...(buildDate ? {lastmod: buildDate} : {})};
  const image = preferredImage(html, url);
  if (image) imageUses.set(image, (imageUses.get(image) ?? 0) + 1);
  pages.push({entry, url, lastmod: editorialDates.get(path), image});
}

let imageCount = 0;
for (const {entry, url, lastmod, image} of pages) {
  const uniqueImage = image && imageUses.get(image) === 1;
  const dateTag = lastmod ? `<lastmod>${lastmod}</lastmod>` : '';
  const imageTag = uniqueImage
    ? `<image:image><image:loc>${image.replaceAll('&', '&amp;')}</image:loc></image:image>`
    : '';
  if (uniqueImage) imageCount++;
  sitemap = sitemap.replace(entry, `<url><loc>${url}</loc>${dateTag}${imageTag}</url>`);
}
if (imageCount) {
  sitemap = sitemap.replace('<urlset ', '<urlset xmlns:image="http://www.google.com/schemas/sitemap-image/1.1" ');
}

await writeFile(file, JSON.stringify(history, null, 2) + '\n');
await writeFile(sitemapFile, sitemap);
console.log(`Image sitemap includes ${imageCount} distinct storefront images.`);
