const form = document.querySelector('#wholesale-quote-form');
const product = document.querySelector('#quote-product');
const collection = document.querySelector('#quote-collection');
const choices = Array.from(product.options);
const application = document.querySelector('#quote-application');
const result = document.querySelector('#quote-result');
const message = document.querySelector('#quote-message');
const status = document.querySelector('#quote-status');
function selectProduct() {
  const selected = product.selectedOptions[0];
  application.value = selected?.dataset.application || '';
}
function filterProducts(selectedSku) {
  const available = choices.filter(option =>
    !option.value || !collection.value || option.dataset.collection === collection.value
  );
  product.replaceChildren(...available);
  product.value = available.some(option => option.value === selectedSku) ? selectedSku : '';
}
const params = new URL(location.href).searchParams;
const requestedProduct = choices.find(option => option.value && option.value === params.get('sku'));
const initialCollection = requestedProduct?.dataset.collection || params.get('collection');
if (Array.from(collection.options).some(option => option.value === initialCollection)) {
  collection.value = initialCollection;
}
filterProducts(requestedProduct?.value);
selectProduct();
collection.addEventListener('change', () => {
  filterProducts(product.value);
  if (!product.value) application.value = '';
});
product.addEventListener('change', selectProduct);
form.addEventListener('input', () => {
  result.hidden = true;
  message.value = '';
  document.querySelector('#quote-email').href = 'mailto:shivpremagencies16@gmail.com';
  status.textContent = '';
});
form.addEventListener('submit', event => {
  event.preventDefault();
  if (!form.reportValidity()) return;
  const selected = product.selectedOptions[0];
  const data = new FormData(form);
  const lines = [
    'Hello Shiv Prem Agencies,', '',
    `Please confirm a quotation for ${selected.dataset.name} (${selected.value}).`,
    `Required quantity: ${Number(data.get('quantity'))} kg`,
    `Intended application: ${data.get('application').trim()}`,
    `Delivery PIN code: ${data.get('pin')}`,
    ...(data.get('deadline') ? [`Required-by date: ${data.get('deadline')} (please confirm feasibility)`] : []),
    ...(data.get('notes').trim() ? ['', `Additional requirements: ${data.get('notes').trim()}`] : []),
    '', 'Please confirm availability, GST-inclusive pricing, shipping and dispatch time.',
    'Please confirm availability of any requested product-specific documents or trial options.'
  ];
  message.value = lines.join('\n');
  document.querySelector('#quote-email').href = 'mailto:shivpremagencies16@gmail.com?subject=' +
    encodeURIComponent(`Wholesale enquiry: ${selected.value}`) + '&body=' + encodeURIComponent(message.value);
  result.hidden = false;
  status.textContent = 'Your draft is ready. Copy it or open an email draft to send your request.';
  message.focus();
});
document.querySelector('#quote-copy').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(message.value);
    status.textContent = 'Enquiry copied. Paste it into a message to our team.';
  } catch {
    message.focus();
    message.select();
    status.textContent = 'Select and copy the draft above, or use Open email draft.';
  }
});
