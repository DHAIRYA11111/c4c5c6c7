import {setupCatalogue} from './wholesale-catalogue.js';
import {trackEcommerce} from './ecommerce.js';
import {PACK_SIZES_KG, packLabel, packPricing, packLandingPath} from './product-pricing.js';
import {shippingCharge} from './shipping.js';

const field = suffix => document.getElementById('quote-' + suffix);
const form = document.querySelector('#wholesale-quote-form');
const button = form.querySelector('button[type=submit]');
const product = field('product'), collection = field('collection'), application = field('application');
const intent = field('intent'), quantity = field('quantity'), notes = field('notes');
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
function updatePreview() {
  const data = product.selectedOptions[0]?.dataset;
  const kg = Number(quantity.value);
  const bulk = intent.value === 'quote';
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
  if (bulk && PACK_SIZES_KG.includes(kg) && Number(data.rate) > 0) {
    if (kg !== 0.5) link.href = packLandingPath(data.page, kg);
    const shipping = shippingCharge(Math.round(kg * 1000));
    const price = packPricing(data.rate, kg).total;
    preview.append(' — ' + packLabel(kg) + ' online, ' + money.format(price + shipping) +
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
const kg = Number(params.get('quantity'));
if (kg >= 0.5 && kg <= 10000 && Math.round(kg * 1000) / 1000 === kg) quantity.value = String(kg);
selectProduct();
collection.addEventListener('change', () => { filterProducts(product.value); selectProduct(); });
product.addEventListener('change', selectProduct);
intent.addEventListener('change', updatePreview);
quantity.addEventListener('input', updatePreview);

function draft(d) {
  // Only include product details in external links. Contact details stay on the form.
  message.value = [
    'Hello Shiv Prem Agencies,',
    'I would like to request ' + ({quote:'a bulk quote',sample:'a trial',documents:'product documents'})[d.intent] + '.',
    'Product: ' + (d.sku ? d.sku + ' · ' + product.selectedOptions[0].dataset.name : 'Help me choose'),
    d.intent === 'quote' && d.quantity ? 'Quantity: ' + d.quantity + ' kg' : '',
    d.intent === 'documents' ? 'Which documents are available for my intended use?' :
      d.intent === 'sample' ? 'Please confirm available trial sizes, delivered price and documents.' :
      'Please confirm availability, GST-inclusive price, delivery charge and dispatch time.'
  ].filter(Boolean).join('\n');
  field('email').href = 'mailto:shivpremagencies16@gmail.com?subject=' + encodeURIComponent('Fragrance request ' + (d.sku || '')) + '&body=' + encodeURIComponent(message.value);
  field('whatsapp').href = 'https://wa.me/919599777465?text=' + encodeURIComponent(message.value);
}
field('whatsapp').addEventListener('click', () => draft(Object.fromEntries(new FormData(form))));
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
setupCatalogue(document.querySelector('.bulk-list'), (sku, type, weight) => {
  const choice = choices.find(option => option.value === sku);
  if (sending || !choice) return;
  collection.value = choice.dataset.collection;
  filterProducts(sku);
  intent.value = type;
  if (type === 'quote') quantity.value = weight;
  selectProduct();
  intent.dispatchEvent(new Event('input', {bubbles: true}));
  intent.focus({preventScroll: true});
  document.getElementById('quote').scrollIntoView({block: 'start'});
});
