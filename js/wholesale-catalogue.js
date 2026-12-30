import {BOTTLE, packLabel, packLandingPath} from './product-pricing.js';

const normalize = value => value.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
const pageSize = 8;

export function filterOils(items, {search, range, scent, pack, budget, sort}) {
  const query = normalize(search);
  const limit = budget === '' ? Infinity : Math.round(Number(budget) * 100);
  const results = items.filter(item =>
    (!range || item.range === range) &&
    (!scent || item.scents.includes(scent)) &&
    item.search.includes(query) && item.prices[pack] <= limit);
  if (sort === 'lowest') results.sort((a,b) => a.prices[pack] - b.prices[pack]);
  if (sort === 'name') results.sort((a,b) => a.name.localeCompare(b.name, 'en-IN'));
  return results;
}

export function setupCatalogue(section, onRequest, initialPack = BOTTLE) {
  if (!section) return;
  const controls = section.querySelector('.bulk-controls');
  const list = section.querySelector('.bulk-results');
  const more = section.querySelector('[data-more]');
  const summary = controls.querySelector('[role="status"]');
  const fields = {
    search: controls.querySelector('[data-search]'),
    range: controls.querySelector('[data-range-filter]'),
    scent: controls.querySelector('[data-scent]'),
    pack: controls.querySelector('[data-pack]'),
    budget: controls.querySelector('[data-budget]'),
    sort: controls.querySelector('[data-sort]')
  };
  if ([...fields.pack.options].some(option => option.value === initialPack)) fields.pack.value = initialPack;
  const items = [...list.children].map(row => {
    const {sku, range, scents} = row.dataset;
    const link = row.querySelector('.bulk-name a');
    const name = link.textContent;
    const prices = Object.fromEntries([...row.querySelectorAll('[data-pack-size]')].map(el =>
      [el.dataset.packSize, Number(el.dataset.paise)]));
    return {row, sku, range, name, link, page: link.getAttribute('href'), prices, scents: scents.split(' '),
      search: normalize(row.querySelector('.bulk-name').textContent)};
  });
  let results = [], shown = 0;
  function showMore() {
    const size = fields.pack.value === BOTTLE ? BOTTLE : Number(fields.pack.value);
    const pack = packLabel(size);
    const batch = results.slice(shown, shown + pageSize);
    for (const {row, name, sku, link, page} of batch) {
      link.href = size === BOTTLE ? page : packLandingPath(page, size);
      const quote = row.querySelector('[data-quote]');
      quote.hidden = false;
      quote.textContent = 'Quote for ' + pack;
      quote.setAttribute('aria-label', quote.textContent + ' of ' + name + ' (' + sku + ')');
      const trial = row.querySelector('[data-trial]');
      if (trial) trial.hidden = false;
      const sample = trial || row.querySelector('.bulk-links a');
      sample.setAttribute('aria-label', sample.textContent + ' — ' + name + ' (' + sku + ')');
      row.hidden = false;
      list.append(row);
    }
    shown += batch.length;
    more.hidden = shown >= results.length;
    summary.textContent = results.length ? `Showing ${shown} of ${results.length} products` :
      'No matches. Try a different scent or increase your budget.';
  }
  function update() {
    const values = Object.fromEntries(Object.entries(fields).map(([k, field]) => [k, field.value]));
    // Keep all crawlable product links in the document, including later batches.
    for (const {row} of results.slice(0, shown)) row.hidden = true;
    results = filterOils(items, values);
    list.dataset.pack = values.pack;
    shown = 0;
    showMore();
  }
  controls.addEventListener('input', update);
  controls.querySelector('[data-reset]').addEventListener('click', () => {
    for (const field of Object.values(fields)) {
      if (field.tagName === 'SELECT') field.selectedIndex = 0;
      else field.value = '';
    }
    update();
    fields.search.focus();
  });
  more.addEventListener('click', () => {
    const next = results[shown]?.row;
    showMore();
    next?.querySelector('.bulk-name a').focus();
  });
  list.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    onRequest(button.closest('[data-sku]').dataset.sku,
      button.hasAttribute('data-trial') ? 'sample' : 'quote', fields.pack.value);
  });
  for (const {row} of items) row.hidden = true;
  update();
  controls.hidden = false;
}
