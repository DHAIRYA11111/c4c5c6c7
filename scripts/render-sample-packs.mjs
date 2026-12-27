import {offerShippingDetails} from './offer-shipping.mjs';
import {readFile, writeFile} from 'node:fs/promises';
import {BASE_SHIPPING} from '../js/shipping.js';
import {CHRISTMAS_KIT, kitTotal} from '../js/christmas-kit-model.js';
import {SAMPLE_PRICE, SAMPLE_COUNT, SAMPLE_VOLUME_ML} from '../js/sample-box-model.js';

const kitPage = 'christmas-candle-fragrance-kit.html';
const price = amount => '₹' + amount.toLocaleString('en-IN');
const slot = /<!-- SAMPLE_PACKS -->(?:[\s\S]*?<!-- END_SAMPLE_PACKS -->)?/;
const cardImageSizes = '(max-width: 900px) 34vw, (max-width: 1480px) 19vw, 280px';

const winterScents = JSON.parse(await readFile(new URL('../content/christmas-scents.json', import.meta.url), 'utf8'));
const cards = CHRISTMAS_KIT.contents.map(({sku, name}) => {
  const scent = winterScents[sku];
  const url = '/fragrance-' + sku.toLowerCase() + '-' + name.toLowerCase().replaceAll(' ', '-') + '.html';
  return `<article>
    <a href="${url}"><img width="720" height="720" src="/assets/winter-${scent.image}.webp" srcset="/assets/winter-${scent.image}-400.webp 400w, /assets/winter-${scent.image}.webp 720w" sizes="auto, (max-width: 700px) 92vw, 45vw" loading="lazy" decoding="async" alt="">
      <h3>${scent.name} <span aria-hidden="true">↗</span></h3></a>
    <p class="winter-notes">${scent.notes.join(' · ')}</p>
    <p>${scent.description}</p>
  </article>`;
});
const gallery = `<!-- WINTER_GALLERY -->
<section class="winter-library" id="inside" aria-labelledby="inside-title">
  <h2 id="inside-title">Inside the <em>Christmas box</em></h2>
  <p>Five candle fragrance samples, 50 ml each. Explore the scent impressions below or select a fragrance to see larger sizes.</p>
  <div class="winter-grid">${cards.join('\n')}</div>
  <button type="button" class="kit-buy" data-christmas-kit-buy>Buy now · ${price(CHRISTMAS_KIT.price)} <span aria-hidden="true">→</span></button>
</section>
<!-- END_WINTER_GALLERY -->`;

for (const file of ['index.html', kitPage, 'sample-box.html']) {
  const path = new URL('../' + file, import.meta.url);
  let html = await readFile(path, 'utf8');
  if (file === kitPage) {
    html = html.replace(/<!-- WINTER_GALLERY -->[\s\S]*?<!-- END_WINTER_GALLERY -->/, gallery);
    html = html.replace(/(<script type="application\/ld\+json">)([\s\S]*?)(<\/script>)/, (_, start, raw, end) => {
      const schema = JSON.parse(raw);
      const kitPageSchema = schema['@graph'].find(entity => entity.mainEntity?.sku === CHRISTMAS_KIT.sku);
      const kit = kitPageSchema?.mainEntity;
      if (!kit?.offers) throw new Error('Missing Christmas kit offer markup');
      kit.offers.shippingDetails = offerShippingDetails(CHRISTMAS_KIT.shipping);
      kitPageSchema.primaryImageOfPage = {
        '@type': 'ImageObject',
        contentUrl: Array.isArray(kit.image) ? kit.image[0] : kit.image,
        caption: 'Christmas candle fragrance kit illustration',
      };
      return start + JSON.stringify(schema).replaceAll('<', '\\u003c') + end;
    });
  }
  if (!slot.test(html)) throw new Error('Missing sample collection in ' + file);
  const section = `<!-- SAMPLE_PACKS -->
<section class="pack-collection" id="sample-packs" aria-labelledby="pack-heading">
  <h2 id="pack-heading">Sample packs &amp; boxes</h2>
  <div class="pack-pair">
    <a href="${file === kitPage ? '#christmas-box' : '/' + kitPage}">
      <img src="/assets/christmas-candle-kit-640.webp" srcset="/assets/christmas-candle-kit-400.webp 400w, /assets/christmas-candle-kit-640.webp 640w" sizes="${cardImageSizes}" width="640" height="640" loading="lazy" decoding="async" alt="">
      <div><span>Festive selection</span><h3>Christmas Fragrance Oil Kit</h3>
        <p>${CHRISTMAS_KIT.contents.length} festive oils · ${CHRISTMAS_KIT.volumeMl} ml each</p>
        <strong>${price(kitTotal)} delivered in India <span>View kit →</span></strong>
      </div>
    </a>
    <a href="${file === 'sample-box.html' ? '' : '/sample-box.html'}#build-your-box">
      <img src="/assets/sample-discovery-v2-800.webp" srcset="/assets/sample-discovery-v2-480.webp 480w, /assets/sample-discovery-v2-800.webp 800w" sizes="${cardImageSizes}" width="800" height="533" loading="lazy" decoding="async" alt="">
      <div><span>Build your own</span><h3>Fragrance Discovery Box</h3>
        <p>Mix ${SAMPLE_COUNT} samples across ranges · ${SAMPLE_VOLUME_ML} ml each</p>
        <strong>${price(SAMPLE_PRICE + BASE_SHIPPING)} delivered in India <span>Pick your scents →</span></strong>
      </div>
    </a>
  </div>
</section>
<!-- END_SAMPLE_PACKS -->`;
  const stylesheet = '<link rel="stylesheet" href="/sample-packs.css">';
  const page = html.includes(stylesheet) ? html : html.replace('</head>', stylesheet + '</head>');
  await writeFile(path, page.replace(slot, section));
}
