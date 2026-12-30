import {setupCatalogue} from './wholesale-catalogue.js';
import {trackEcommerce} from './ecommerce.js';
import {BOTTLE, bottlePricing, PACK_SIZES_KG, packLabel, packPricing, packLandingPath} from './product-pricing.js';
import {BOTTLE_SHIPPING, shippingCharge} from './shipping.js';

const field = suffix => document.getElementById('quote-' + suffix);
const form = document.querySelector('#wholesale-quote-form');
const button = form.querySelector('button[type=submit]');
const product = field('product'), collection = field('collection'), application = field('application');
const intent = field('intent'), unit = field('unit'), quantity = field('quantity'), notes = field('notes');
const result = field('result'), message = field('message'), status = field('status'), preview = field('preview');
const money = new Intl.NumberFormat('en-IN', {style:'currency', currency:'INR'});
const choices = [...product.options];
const params = new URL(location.href).searchParams;
const requested = choices.find(o => o.value && o.value === params.get('sku'));
const initial = requested?.dataset.collection || params.get('collection');
let requestId = crypto.randomUUID(), sending = false, received = false;

function filterProducts(sku) {
  product.replaceChildren(...choices.filter(o => !o.value || !collection.value || o.dataset.collection === collection.value));
  product.value = [...product.options].some(o => o.value === sku) ? sku : '';
}
// Keep each unit's input independent. Changing units must not convert volume to weight.
const amounts = {kg:'1', [BOTTLE]:'1'};
function setQuantityUnit() {
  const bottles = unit.value === BOTTLE;
  quantity.min = bottles ? '1' : '0.5';
  quantity.max = bottles ? '1000' : '10000';
  quantity.step = bottles ? '1' : '0.001';
  quantity.inputMode = bottles ? 'numeric' : 'decimal';
  quantity.value = amounts[unit.value];
  field('quantity-label').textContent = bottles ? 'Number of 100 ml bottles' : 'Required quantity (kg)';
  field('quantity-help').textContent = bottles
    ? 'Choose 1 to 1,000 whole bottles. Shipping is ' + money.format(BOTTLE_SHIPPING) + ' per bottle.'
    : 'Weight-based packs start at 500 g. Larger orders need confirmation.';
}
function bottleLabel(count) {
  return count + (Number(count) === 1 ? ' bottle' : ' bottles') + ' of 100 ml';
}
function updatePreview() {
  const data = product.selectedOptions[0]?.dataset;
  const amount = Number(quantity.value);
  const bottles = unit.value === BOTTLE;
  const bulk = intent.value === 'quote';
  unit.disabled = !bulk;
  document.querySelector('[data-quote-unit]').hidden = !bulk;
  quantity.required = bulk;
  quantity.disabled = !bulk;
  document.querySelector('[data-quote-quantity]').hidden = !bulk;
  notes.required = !product.value;
  notes.minLength = notes.required ? 5 : 0;
  field('notes-label').textContent = notes.required ? 'Describe the fragrance you need (required)' : 'Requirements or questions (optional)';
  preview.replaceChildren();
  preview.hidden = !product.value;
  if (preview.hidden) return;
  const link = document.createElement('a');
  link.href = data.page;
  link.textContent = product.value + ' · ' + data.name;
  preview.append(link);
  if (bulk && !quantity.validity.valid) {
    preview.append(bottles ? ' — Enter a whole number of bottles from 1 to 1,000.' : ' — Enter a weight from 0.5 to 10,000 kg.');
  } else if (bulk && (bottles || PACK_SIZES_KG.includes(amount)) && Number(data.rate) > 0) {
    link.href = packLandingPath(data.page, bottles ? BOTTLE : amount);
    const shipping = bottles ? amount * BOTTLE_SHIPPING : shippingCharge(Math.round(amount * 1000));
    const price = bottles ? bottlePricing(data.rate, amount).total : packPricing(data.rate, amount).total;
    const size = bottles ? bottleLabel(amount) : packLabel(amount);
    preview.append(' — ' + size + ' online, ' + money.format(price + shipping) +
      ' delivered within India (' + money.format(price) + ' incl. GST + ' + money.format(shipping) +
      ' shipping). Our team will confirm your quotation separately.');
  } else if (bulk) {
    preview.append(' — We’ll confirm pack options and shipping for this quantity.');
  } else {
    preview.append(intent.value === 'sample' ? ' — We’ll confirm trial sizes, availability and price.' :
      ' — Tell us which documents you need for this use.');
  }
}
function selectProduct() {
  application.value = product.selectedOptions[0]?.dataset.application || '';
  updatePreview();
}
if ([...collection.options].some(o => o.value === initial)) collection.value = initial;
filterProducts(requested?.value);
if (['quote','sample','documents'].includes(params.get('intent'))) intent.value = params.get('intent');
// Legacy links that specify a quantity alone always mean kilograms.
const requestedPack = params.get('pack');
unit.value = requestedPack === BOTTLE || (!requestedPack && !params.has('quantity')) ? BOTTLE : 'kg';
if (PACK_SIZES_KG.includes(Number(requestedPack))) amounts.kg = requestedPack;
if (params.has('quantity')) amounts[unit.value] = params.get('quantity');
setQuantityUnit();
selectProduct();
collection.addEventListener('change', () => { filterProducts(product.value); selectProduct(); });
product.addEventListener('change', selectProduct);
intent.addEventListener('change', updatePreview);
unit.addEventListener('change', () => { setQuantityUnit(); updatePreview(); });
quantity.addEventListener('input', () => { amounts[unit.value] = quantity.value; updatePreview(); });

function draft(d) {
  // Only include product details in external links. Contact details stay on the form.
  message.value = [
    'Hello Shiv Prem Agencies,',
    'I would like to request ' + ({quote:'a price quotation',sample:'a trial',documents:'product documents'})[d.intent] + '.',
    'Product: ' + (d.sku ? d.sku + ' · ' + product.selectedOptions[0].dataset.name : 'Help me choose'),
    d.intent === 'quote' && d.quantity ? 'Quantity: ' + (d.quantity_unit === BOTTLE ? bottleLabel(d.quantity) : d.quantity + ' kg') : '',
    d.intent === 'documents' ? 'Which documents are available for my intended use?' :
      d.intent === 'sample' ? 'Please confirm available trial sizes, delivered price and documents.' :
      'Please confirm availability, GST-inclusive price, delivery charge and dispatch time.'
  ].filter(Boolean).join('\n');
  field('email').href = 'mailto:shivpremagencies16@gmail.com?subject=' + encodeURIComponent('Fragrance request ' + (d.sku || '')) + '&body=' + encodeURIComponent(message.value);
  field('whatsapp').href = 'https://wa.me/919599777465?text=' + encodeURIComponent(message.value);
}
field('whatsapp').addEventListener('click', event => {
  if (sending || (intent.value === 'quote' && !quantity.reportValidity())) {
    event.preventDefault();
    return;
  }
  draft(Object.fromEntries(new FormData(form)));
});
form.addEventListener('input', () => {
  if (received) {
    requestId = crypto.randomUUID();
    received = false;
    button.disabled = false;
  }
  button.textContent = 'Send request to our team';
  status.textContent = '';
  result.hidden = true;
});
form.addEventListener('submit', async event => {
  event.preventDefault();
  if (sending || received || !form.reportValidity()) return;
  const d = Object.fromEntries(new FormData(form));
  if (!d.email?.trim() && !d.phone?.trim()) {
    status.textContent = 'Enter an email address or phone number so our team can reply.';
    field('email-address').focus();
    return;
  }
  draft(d);
  sending = true;
  button.textContent = 'Sending…';
  status.textContent = 'Sending your request…';
  const controls = [...form.elements].filter(element => !element.disabled);
  controls.forEach(element => { element.disabled = true; });
  try {
    const response = await fetch('/api/wholesale-enquiry', {
      method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({...d,requestId}),
      signal:AbortSignal.timeout(15000)
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.received || !data.reference) throw new Error(data.error || 'Receipt could not be confirmed. Please retry.');
    received = true;
    status.textContent = 'Request received. Keep this reference for follow-up — ' + data.reference + '. No order has been placed.';
    button.textContent = 'Request received';
  } catch (error) {
    status.textContent = error.name === 'TimeoutError' || error.name === 'TypeError'
      ? 'Receipt is unconfirmed. Retry safely, or send the draft by email or WhatsApp.' : error.message;
    result.hidden = false;
    button.textContent = 'Retry sending request';
  } finally {
    sending = false;
    controls.forEach(element => { element.disabled = false; });
    button.disabled = received;
    status.focus();
  }
  if (received) trackEcommerce('generate_lead', {lead_source:'wholesale_form',request_type:d.intent,product_code:d.sku || 'unspecified'});
});
field('copy').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(message.value);
    status.textContent = 'Draft copied. Add your application and delivery PIN before sending.';
  } catch { message.focus(); message.select(); }
});
button.disabled = false;

// Reuse the form without reloading the page or dropping buyer contact details.
setupCatalogue(document.querySelector('.bulk-list'), (sku, type, pack) => {
  const choice = choices.find(option => option.value === sku);
  if (sending || !choice) return;
  collection.value = choice.dataset.collection;
  filterProducts(sku);
  intent.value = type;
  if (type === 'quote') {
    unit.value = pack === BOTTLE ? BOTTLE : 'kg';
    amounts[unit.value] = pack === BOTTLE ? '1' : pack;
    setQuantityUnit();
  }
  selectProduct();
  intent.dispatchEvent(new Event('input', {bubbles: true}));
  intent.focus({preventScroll: true});
  document.getElementById('quote').scrollIntoView({block: 'start'});
}, unit.value === BOTTLE ? BOTTLE : quantity.value);
