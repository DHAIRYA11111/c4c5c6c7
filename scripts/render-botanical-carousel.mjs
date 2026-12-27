import {readFile, writeFile} from 'node:fs/promises';

const home = new URL('../index.html', import.meta.url);
const slot = /<!-- BOTANICAL_CAROUSEL_START -->[\s\S]*?<!-- BOTANICAL_CAROUSEL_END -->/;
const escape = value => String(value).replace(/[&<>"']/g, character =>
  ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[character])
);

export function renderBotanicalCarousel(ingredients, productPages) {
  const tiles = ingredients
    .filter(({sku, image_url}) => productPages[sku] && image_url?.startsWith('/assets/catalogue-illustrations/'))
    .map(({sku, name, image_url}) => `<li class="botanical-carousel__tile">
      <a href="${escape(productPages[sku])}">
        <img src="${escape(image_url.replace(/\.webp$/, '-160.webp'))}" width="160" height="160" alt="" loading="lazy" decoding="async">
        <span>${escape(name)}</span>
      </a>
    </li>`).join('\n');

  if (!tiles) return '';
  return `<section class="atelier-section botanical-carousel" id="botanical-carousel" aria-labelledby="botanical-carousel-title" data-botanical-carousel>
    <div class="botanical-carousel__header">
      <h2 id="botanical-carousel-title">Essential oils &amp; ingredients</h2>
      <div class="botanical-carousel__actions">
        <a class="botanical-carousel__shop" href="/essential-oils.html">Shop all ingredients <span aria-hidden="true">↗</span></a>
        <div class="botanical-carousel__controls" data-botanical-controls hidden>
          <button type="button" data-botanical-previous aria-label="Previous ingredient">‹</button>
          <button type="button" data-botanical-pause aria-label="Pause ingredient carousel">Pause</button>
          <button type="button" data-botanical-next aria-label="Next ingredient">›</button>
        </div>
      </div>
    </div>
    <ul class="botanical-carousel__viewport" data-botanical-viewport>
      ${tiles}
    </ul>
  </section>`;
}

export async function updateHomeBotanicalCarousel(ingredients, productPages) {
  const template = await readFile(home, 'utf8');
  if (!slot.test(template)) throw new Error('Homepage is missing its botanical carousel slot.');
  const markup = renderBotanicalCarousel(ingredients, productPages);
  await writeFile(home, template.replace(slot, () =>
    `<!-- BOTANICAL_CAROUSEL_START -->\n${markup}\n<!-- BOTANICAL_CAROUSEL_END -->`
  ));
}
