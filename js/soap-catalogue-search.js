import { matchesCatalogueQuery, searchPack } from './catalogue-search.js';
import { soapProducts } from './soap-products.js';
import { BOTTLE, PACK_OPTIONS, packLabel, packLandingPath, packPricing } from './product-pricing.js';

const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' });
const names = new Intl.Collator('en-IN');
const collection = location.pathname.endsWith('/soap-detergent-cosmetic-fragrances.html');

function initSoapGrid(grid) {
  const tools = grid.querySelector('.soap-tools');
  const search = grid.querySelector('[data-soap-search]');
  const pack = grid.querySelector('[data-soap-pack]');
  const sort = grid.querySelector('[data-soap-sort]');
  const reset = grid.querySelector('[data-soap-reset]');
  const count = grid.querySelector('[data-soap-count]');
  const cards = grid.querySelector('.soap-product-grid');
  const families = [...grid.querySelectorAll('button[data-family]')];
  const descriptions = new Map(soapProducts.map(product => [product.sku, product.description]));
  const products = [...cards.querySelectorAll('[data-soap-product]')].map(card => {
    const name = card.querySelector('h3').textContent;
    const link = card.querySelector('a');
    return {
      card,
      name,
      link,
      path: link.getAttribute('href'),
      family: card.dataset.family,
      rate: Number(card.dataset.rate),
      regular: Number(card.dataset.regular),
      sku: card.dataset.soapProduct, category: 'soap-detergent', description: [card.querySelector('.soap-notes').textContent, descriptions.get(card.dataset.soapProduct)].join(' ')
    };
  });

  const sortByName = (a, b) => names.compare(a.name, b.name);
  let family = '';
  if (collection) {
    const params = new URLSearchParams(location.search);
    search.value = params.get('search') || '';
    family = families.find(button => button.dataset.family === params.get('family'))?.dataset.family || '';
    const requestedPack = PACK_OPTIONS.find(size => String(size) === params.get('pack'));
    pack.value = String(requestedPack ?? searchPack(search.value) ?? BOTTLE);
    const requestedSort = params.get('sort');
    if (['low', 'high'].includes(requestedSort)) sort.value = requestedSort;
  }

  function updatePrices() {
    const size = pack.value === BOTTLE ? BOTTLE : Number(pack.value);
    for (const { card, link, path, rate, regular } of products) {
      card.querySelector('[data-pack-size]').textContent = packLabel(size);
      card.querySelector('.soap-rate strong').textContent = money.format(packPricing(rate, size).total);
      if (regular) card.querySelector('.soap-rate del').textContent = money.format(packPricing(regular, size).total);
      link.href = size === BOTTLE ? path : packLandingPath(path, size);
    }
  }

  function updateSort() {
    products.sort((a, b) => {
      if (sort.value === 'low') return a.rate - b.rate || sortByName(a, b);
      if (sort.value === 'high') return b.rate - a.rate || sortByName(a, b);
      return sortByName(a, b);
    });
    cards.append(...products.map(product => product.card));
  }

  function filterCards() {
    const query = search.value.trim().toLowerCase();
    let matches = 0;
    for (const product of products) {
      const matchesFamily = !family || product.family === family;
      product.card.hidden = !(matchesFamily && matchesCatalogueQuery(product, query));
      if (!product.card.hidden) matches++;
    }
    for (const button of families) button.setAttribute('aria-pressed', String(button.dataset.family === family));
    reset.hidden = !query && !family && pack.value === BOTTLE && sort.value === 'name';
    count.textContent = matches ? matches + (matches === 1 ? ' fragrance' : ' fragrances') : 'No matches. Try another name or scent note.';
  }

  function syncUrl() {
    if (!collection) return;
    const url = new URL(location.href);
    const filters = {
      search: search.value.trim(),
      family,
      pack: pack.value === String(searchPack(search.value) ?? BOTTLE) ? '' : pack.value,
      sort: sort.value === 'name' ? '' : sort.value
    };
    for (const [name, value] of Object.entries(filters)) {
      if (value) url.searchParams.set(name, value);
      else url.searchParams.delete(name);
    }
    history.replaceState(history.state, '', url);
  }

  function refreshResults() {
    filterCards();
    syncUrl();
  }

  search.addEventListener('input', () => {
    const size = searchPack(search.value);
    if (size) { pack.value = String(size); updatePrices(); }
    refreshResults();
  });
  pack.addEventListener('change', () => {
    updatePrices();
    refreshResults();
  });
  sort.addEventListener('change', () => {
    updateSort();
    refreshResults();
  });
  for (const button of families) {
    button.addEventListener('click', () => {
      family = button.dataset.family;
      refreshResults();
    });
  }
  reset.addEventListener('click', () => {
    search.value = '';
    family = '';
    pack.value = BOTTLE;
    sort.value = 'name';
    updatePrices();
    updateSort();
    refreshResults();
    search.focus();
  });

  updatePrices();
  updateSort();
  filterCards();
  tools.hidden = false;
}

for (const grid of document.querySelectorAll('[data-soap-grid]')) {
  const panel = grid.closest('details.home-soap-catalogue');
  if (!panel || panel.open) {
    initSoapGrid(grid);
    continue;
  }
  const initWhenOpen = () => {
    if (!panel.open) return;
    panel.removeEventListener('toggle', initWhenOpen);
    initSoapGrid(grid);
  };
  panel.addEventListener('toggle', initWhenOpen);
}
