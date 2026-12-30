import {readFile, readdir, writeFile} from 'node:fs/promises';


const root = new URL('../', import.meta.url);
const collections = [
  ['/all-products.html', 'All products'],
  ['/candle-fragrances.html', 'Candle fragrances'],
  ['/fragrance-oils.html', 'Perfume oils'],
  ['/agarbatti-fragrances.html', 'Agarbatti &amp; dhoop'],
  ['/soap-detergent-cosmetic-fragrances.html', 'Soap &amp; detergent'],
  ['/essential-oils.html', 'Essential oils &amp; ingredients'],
  ['/#scent-finder', 'Find your fragrance'],
  ['/#sample-packs', 'Sample packs &amp; boxes']
];
const links = [
  ['/100ml-fragrance-oils.html', '100 ml bottles'],
  ['/sample-box.html', 'Samples'],
  ['/wholesale-fragrance-oils.html', 'Wholesale'],
  ['/journal.html', 'Guides'],
  ['/#about', 'Our story']
];

function renderNav(file) {
  const render = ([href, label]) => {
    const current = href === '/' + file ? ' aria-current="page"' : '';
    return `<a href="${href}"${current}>${label}</a>`;
  };
  const shop = `<details class="spa-shop"><summary>Shop by use</summary><div>${collections.map(render).join('')}</div></details>`;
  return `<!-- SPA_NAV_START --><div class="spa-nav" data-storefront-nav><button class="spa-nav-toggle" type="button" aria-expanded="false" aria-controls="spa-primary-navigation"><span class="spa-nav-icon" aria-hidden="true"></span>Menu</button><nav class="spa-primary-nav" id="spa-primary-navigation" aria-label="Main navigation">${shop}${links.map(render).join('')}</nav></div><!-- SPA_NAV_END -->`;
}

const oldNav = /<nav\b[^>]*aria-label="Main navigation"[^>]*>[\s\S]*?<\/nav>/;
const sharedNav = /<!-- SPA_NAV_START -->[\s\S]*?<!-- SPA_NAV_END -->/;
const legacyWrapper = /<div class="header-center" id="(?:main-navigation|catalogue-nav)">\s*<\/div>/;
const legacyToggle = /<button\b[^>]*id="(?:mobile-menu-toggle|catalogue-menu-toggle)"[^>]*>[\s\S]*?<\/button>/;
const topStart = '<!-- SPA_HEADER_TOP_START --><div class="spa-header-top">';
const topEnd = '</div><!-- SPA_HEADER_TOP_END -->';
const brandLink = /<a\b[^>]*\bclass="(?:brand|product-brand)(?=[\s"])[^"]*"[^>]*>[\s\S]*?<\/a>/;
const headerIdentity = new RegExp('<!-- SPA_HEADER_IDENTITY_START -->[\\s\\S]*?(' + brandLink.source + ')</div><!-- SPA_HEADER_IDENTITY_END -->');
const notifications = `<details class="spa-notifications">
  <summary class="spa-notifications-toggle" aria-label="Notifications">
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9m-8 12a2.2 2.2 0 0 0 4 0"/>
    </svg>
  </summary>
  <div class="spa-notifications-panel">
    <p class="spa-notifications-title">Notifications</p>
    <ul>
      <li><a href="/shipping-delivery.html">Shipping and delivery</a><span>Orders usually dispatch in 3–4 business days.</span></li>
      <li><a href="/sample-box.html">Fragrance Discovery Box</a><span>Choose seven 10 ml fragrance samples.</span></li>
    </ul>
  </div>
</details>`;
const style = '<link rel="stylesheet" href="/storefront-navigation.css">';
// Set the compact menu layout before the first paint. With scripting disabled,
// the stylesheet leaves the crawlable links visible.
const bootstrap = '<script>document.documentElement.classList.add("spa-nav-enabled")</script>';
const script = '<script type="module" src="/js/storefront-navigation.js"></script>';

for (const file of (await readdir(root)).filter(file => file.endsWith('.html') && !['admin.html', '404.html'].includes(file))) {
  const path = new URL(file, root);
  const html = await readFile(path, 'utf8');
  if (!/<header\b[^>]*class="[^"]*(?:site-header|sample-header|product-header)/.test(html)) continue;
  let next = html.replace(/(<header\b[^>]*>)([\s\S]*?)(<\/header>)/, (header, opening, contents, closing) => {
    if (!oldNav.test(contents) && !sharedNav.test(contents)) return header;
    const top = contents.replace(sharedNav, '').replace(oldNav, '').replace(legacyWrapper, '')
      .replace(legacyToggle, '').replace(topStart, '').replace(topEnd, '').trim()
      .replace(headerIdentity, '$1')
      .replace(brandLink, brand => `<!-- SPA_HEADER_IDENTITY_START --><div class="spa-header-identity">${notifications}${brand}</div><!-- SPA_HEADER_IDENTITY_END -->`);
    const tagged = opening.includes('spa-global-header') ? opening : opening.replace('class="', 'class="spa-global-header ');
    return tagged + topStart + top + topEnd + renderNav(file) + closing;
  });
  if (!next.includes('data-storefront-nav')) throw new Error('Missing storefront navigation on ' + file);
  // The primary row already has the collection destinations; don't show them again directly below it.
  next = next.replace(/<nav class="collection-nav" aria-label="Shop by collection">[\s\S]*?<\/nav>/, '');
  if (!next.includes(style)) next = next.replace('</head>', style + '</head>');
  if (!next.includes(bootstrap)) next = next.replace(style, bootstrap + style);
  if (!next.includes(script)) next = next.replace('</body>', script + '</body>');
  if (next !== html) await writeFile(path, next);
}
