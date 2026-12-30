import {recordSamples} from './store-activity.js';
import {trackEcommerce, trackPurchase} from './ecommerce.js';
const sampleAnalyticsItem={item_id:'SAMPLE-BOX-7',item_name:'Fragrance Discovery Box',item_brand:'Shiv Prem Agencies',item_category:'sample box',price:Math.round(SAMPLE_PRICE / 1.18 * 100)/100,quantity:1};
import {ensureCheckoutProfile} from './supabase.js';
import '../readable-storefront.css';
import {BASE_SHIPPING,CHECKOUT_PRICING_VERSION} from './shipping.js';
import {promoTotals} from './promo-totals.js';
import {initPromoCheckout,refreshPromoTotals,checkoutPromoCode,initWelcomeOffer} from './welcome-promo.js';
import './ui-icons.js';
import { googleSignInButton, bindGoogleSignIn } from './google-auth.js';
import { matchesCatalogueQuery } from './catalogue-search.js';
import {BOTTLE, packLandingPath} from './product-pricing.js';
import publishedPages from '../content/product-pages.json';
import snapshot from '../content/catalogue-snapshot.json';
import { supabase, getCurrentProfile, friendlyError } from './supabase.js';
import { openRazorpayCheckout } from './razorpay.js';
import { matchingSampleOrder } from './order-recovery.js';
import { productImageMarkup, bindProductImageFallbacks } from './product-art.js';
import { sampleByCode, sampleLinkState, SAMPLE_COUNT, SAMPLE_PRICE, SAMPLE_STORAGE_KEY, SAMPLE_CATEGORIES, sampleRange, sampleLabel, isSampleProduct, fillSamples, normaliseSelection, toggleSample, resolveSampleIds, sampleTotals } from './sample-box-model.js';

const $ = selector => document.querySelector(selector);
const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
const familyPatterns = { floral: /rose|geranium|lavender|cherry blossom|ylang|chamomile|floral/i, woody: /wood|oud|cedar|amber|patchouli|vetiver|oak|leather|birch|balsam|tobacco/i, fresh: /breeze|linen|tea|bamboo|aqua|bergamot|lemongrass|orange|green|fresh/i, sweet: /vanilla|spice|cinnamon|fruit|peach|apple|honey|coffee|bread|gumdrop|pineapple|strawberry|gourmand|litchi/i };
const catalogue = snapshot.products.filter(isSampleProduct).sort((a, b) => a.name.localeCompare(b.name, 'en'));
const rupees = amount => '₹' + amount.toLocaleString('en-IN');
const delivered = rupees(SAMPLE_PRICE + BASE_SHIPPING);
$('#sample-price').textContent = rupees(SAMPLE_PRICE);
$('#sample-shipping').textContent = rupees(BASE_SHIPPING);
$('#sample-total').textContent = delivered;
let requestedCode = new URL(location.href).searchParams.get('fragrance');
let range = 'all';
let products = [...catalogue], selection = [], filter = 'all', query = '', visibleCount = 12, toastTimer, profile = null, addresses = [], authCreate = false, pendingOrder = null, requestSignature = '', requestId = null;
try { selection = normaliseSelection(JSON.parse(localStorage.getItem(SAMPLE_STORAGE_KEY) || '[]'), products); } catch { /* An empty draft is safe. */ }

function toast(message) {
  clearTimeout(toastTimer); $('#sample-toast').textContent = message; $('#sample-toast').classList.add('show');
  toastTimer = setTimeout(() => $('#sample-toast').classList.remove('show'), 4500);
}
function persistSelection() {
  if (!selection.length) requestedCode = null;
  recordSamples(selection);
  pendingOrder = null; requestSignature = ''; requestId = null;
  try { localStorage.setItem(SAMPLE_STORAGE_KEY, JSON.stringify(selection)); } catch { toast('Please keep this page open: your browser could not save your selection.'); }
}
const sampleIdentity = p => `${p.name} · ${sampleLabel(p)} (${p.sku})`;
function selectedProducts() { return selection.map(sku => products.find(product => product.sku === sku)).filter(Boolean); }
function renderSelection() {
  const items = selectedProducts(), count = items.length;
  renderSampleRequest();
  $('#sample-counter').textContent = `${count} / ${SAMPLE_COUNT}`;
  $('#sample-progress-fill').style.width = `${count / SAMPLE_COUNT * 100}%`;
  $('.sample-progress').setAttribute('aria-valuenow', String(count));
  const left = SAMPLE_COUNT - count;
  $('#sample-selected').innerHTML = items.map((product, index) =>
    `<li><span>${index + 1}</span><strong>${escapeHtml(product.name)}<small>${escapeHtml(sampleLabel(product))} · ${escapeHtml(product.sku)}</small></strong><button type="button" data-remove-sample="${escapeHtml(product.sku)}" aria-label="Remove ${escapeHtml(sampleIdentity(product))}">×</button></li>`
  ).join('');
  $('#sample-count-label').textContent = left ? `${count} of ${SAMPLE_COUNT} selected · ${left} left` : 'All 7 selected';
  $('#sample-review').textContent = left ? 'View box ↓' : 'Review & checkout ↓';

  $('#sample-checkout').disabled = Boolean(left);
  $('#sample-checkout').textContent = left ? `Choose ${left} more to check out` : `Checkout · ${delivered} →`;
  $('.sample-edit').textContent = left ? '↑ Choose fragrances' : '↑ Change my picks';
  $('#sample-clear').hidden = count === 0;
  $('#sample-selection-status').textContent = left ? '' : 'To swap a scent, remove one first.';
}
function matchingSamples() {
  return products.filter(product => {
    if (range !== 'all' && sampleRange(product) !== range) return false;
    const text = `${product.name} ${product.description || ''}`;
    return matchesCatalogueQuery(product, query) && (filter === 'all' || familyPatterns[filter].test(text));
  });
}
function renderProducts() {
  const filtered = matchingSamples();
  const left = SAMPLE_COUNT - selection.length;
  const curated = $('#sample-curated');
  curated.hidden = !left || filtered.filter(p => !selection.includes(p.sku)).length < left;
  curated.textContent = selection.length ? `Pick the last ${left} for me` : 'Pick 7 for me';
  for (const button of document.querySelectorAll('[data-sample-range]')) {
    const id = button.dataset.sampleRange;
    button.setAttribute('aria-pressed', String(id === range));
    button.querySelector('span').textContent = products.filter(p => id === 'all' || sampleRange(p) === id).length;
  }
  $('#sample-results-count').textContent = `${filtered.length} ${filtered.length === 1 ? 'sample' : 'samples'} found`;
  $('#sample-products').innerHTML = filtered.slice(0, visibleCount).map(product => {
    const chosen = selection.includes(product.sku);
    return `<button type="button" class="sample-product" ${!chosen && selection.length === SAMPLE_COUNT ? 'disabled' : ''} data-select-sample="${escapeHtml(product.sku)}" aria-pressed="${chosen}" aria-label="${chosen ? 'Remove' : 'Select'} ${escapeHtml(sampleIdentity(product))}, 10 ml sample"><span class="sample-product-image">${productImageMarkup(product,{width:400,height:400})}<span class="sample-product-toggle" aria-hidden="true">${chosen ? '✓' : '+'}</span></span><span class="sample-product-copy"><span class="sample-product-info"><strong class="sample-product-name">${escapeHtml(product.name)}</strong><small class="sample-product-meta">${escapeHtml(sampleLabel(product))} · ${escapeHtml(product.sku)}</small></span><span class="sample-product-action">${chosen ? '✓ Added · Remove' : '+ Add scent'}</span></span></button>`;
  }).join('') || '<div class="sample-empty"><h3>No scents found</h3><p>Try another name or clear the filters.</p><button type="button" class="sample-text-button" id="sample-reset-filters">Show all fragrances ↗︎</button></div>';
  $('#sample-load-more').hidden = filtered.length <= visibleCount;
  bindProductImageFallbacks($('#sample-products'));
}
function updateSelection(sku) {
  try {
    selection = toggleSample(selection, sku, products);
    if (sku === requestedCode && !selection.includes(sku)) requestedCode = null;
    persistSelection(); renderSelection(); renderProducts();
  }
  catch (error) { $('#sample-selection-status').textContent = error.message; toast(error.message); }
}
function applyDeepLink() {
  if (!requestedCode) return;
  const {state, product} = sampleLinkState(requestedCode, selection, products);
  if (!product) return;
  requestedCode = product.sku;
  range = sampleRange(product);
  if (state === 'add') {
    selection = [...selection, product.sku];
    persistSelection();
  }
  // Refresh must never reverse a removal or fill a slot without permission.
  const url = new URL(location.href);
  if (url.searchParams.has('fragrance')) {
    url.searchParams.delete('fragrance');
    history.replaceState(history.state, '', url);
  }
}

function renderSampleRequest() {
  const panel = $('#sample-request'), extra = $('#sample-add-request');
  panel.hidden = !requestedCode;
  extra.hidden = true;
  if (!requestedCode) return;
  const {state, product} = sampleLinkState(requestedCode, selection, products);
  const action = $('#sample-request-action'), status = $('#sample-request-status');
  action.href = '#your-box';
  action.textContent = 'Review picks';
  if (state === 'unavailable') {
    const perfume = snapshot.products.find(p => p.active !== false && /^FO-/i.test(p.sku) && p.sku === requestedCode.toUpperCase());
    status.textContent = perfume ? `${perfume.sku} is a perfume concentrate and is outside this box.` : 'This code is unavailable in the Discovery Box.';
    const page = perfume && publishedPages[perfume.sku];
    action.href = page ? packLandingPath(page, BOTTLE) + '#buy' : '/wholesale-fragrance-oils.html?intent=sample#quote';
    action.textContent = page ? 'View 100 ml perfume oil' : 'Ask about a trial';
  } else if (state === 'selected') {
    status.textContent = `${product.name} · ${product.sku} is in your box.`;
  } else if (state === 'full') {
    status.textContent = `Your box is full. Remove one sample to add ${product.name} · ${product.sku}.`;
  } else {
    status.textContent = `You have room for ${product.name} · ${product.sku}.`;
    extra.textContent = `Add ${product.sku} to my box`;
    extra.hidden = false;
  }
}

$('#sample-add-request').addEventListener('click', () => {
  applyDeepLink();
  renderSelection(); renderProducts();
  $('#your-box').focus({preventScroll:true});
});

const reorderForm = $('#sample-reorder-form');
const reorderCode = $('#sample-reorder-code'), reorderResult = $('#sample-reorder-result');
reorderForm.hidden = false;
reorderCode.addEventListener('input', () => reorderResult.replaceChildren());
reorderForm.addEventListener('submit', event => {
  event.preventDefault();
  const product = sampleByCode(reorderCode.value, products);
  if (!product || !Object.hasOwn(publishedPages, product.sku)) {
    reorderResult.textContent = 'No exact match available. Check the letters and numbers or browse the catalogue.';
    return;
  }
  const link = document.createElement('a');
  link.href = packLandingPath(publishedPages[product.sku], BOTTLE) + '#buy';
  link.textContent = `${sampleIdentity(product)} · View 100 ml and bulk prices →`;
  reorderResult.replaceChildren(link);
});
async function loadProducts() {
  if (supabase) {
    try {
      const { data, error } = await supabase.from('products').select('id,sku,name,description,category,collection,image_url,active').eq('active', true).in('category', SAMPLE_CATEGORIES).order('name');
      if (error) throw error;
      if (Array.isArray(data)) {
        const fallback = new Map(catalogue.map(product => [product.sku, product]));
        products = data.filter(isSampleProduct).map(product => ({ ...fallback.get(product.sku), ...product, image_url: product.image_url || fallback.get(product.sku)?.image_url || null }));
        const previousCount = selection.length;
        selection = normaliseSelection(selection, products);
        if (selection.length !== previousCount) { persistSelection(); toast('An unavailable fragrance was removed. Please choose a replacement.'); }
      }
    } catch { /* Browsing the supplied catalogue remains available; checkout checks live stock again. */ }
  }
  if (requestedCode && !sampleByCode(requestedCode, catalogue)) applyDeepLink();
  renderSelection(); renderProducts();
}
function authDialog() {
  authCreate = false; updateAuthForm(); $('#sample-auth-dialog').showModal();
}
function updateAuthForm() {
  $('#sample-auth-title').textContent = authCreate ? 'A place for your ideas.' : 'Welcome back.';
  $('#sample-auth-intro').textContent = authCreate ? 'Create your account to save addresses and keep track of your sample order.' : 'Sign in to save your delivery details and follow your sample order.';
  $('#sample-name-label').hidden = !authCreate;
  $('#sample-auth-form').elements.full_name.required = authCreate;
  $('#sample-auth-form').elements.password.minLength = authCreate ? 8 : 6;
  $('#sample-auth-form').elements.password.autocomplete = authCreate ? 'new-password' : 'current-password';
  $('#sample-auth-submit').innerHTML = `${authCreate ? 'Create account' : 'Sign in & continue'} <span>→</span>`;
  $('#sample-auth-mode').textContent = authCreate ? 'Already have an account? Sign in' : 'New here? Create an account';
  $('#sample-auth-status').textContent = '';
}
async function startCheckout() {
  if (selection.length !== SAMPLE_COUNT) return;
  if (!supabase) { toast('Online ordering is temporarily unavailable. Send your selection to our team below.'); return; }
  const button = $('#sample-checkout'); button.disabled = true;
  try {
    profile = await getCurrentProfile();
    const { data } = profile ? await supabase.from('addresses').select('*').eq('user_id', profile.id).order('created_at', { ascending: false }) : {data:[]};
    addresses = data || [];
    const form = $('#sample-delivery-form');
    form.elements.name.value ||= profile?.full_name || ''; form.elements.email.value ||= profile?.email || ''; form.elements.phone.value ||= profile?.phone || '';
    $('#sample-address-label').hidden = !addresses.length;
    $('#sample-address-select').innerHTML = '<option value="">Enter a new address</option>' + addresses.map((address, index) => `<option value="${index}">${escapeHtml(address.address_line_1)}, ${escapeHtml(address.city)}</option>`).join('');
    $('#sample-order-recap').textContent = selectedProducts().map(sampleIdentity).join(' · ') + ' — 10 ml each.';
    $('#sample-payment-status').textContent = ''; $('#sample-payment-button').disabled = false;
    $('#sample-delivery-dialog').showModal();trackEcommerce('begin_checkout',{currency:'INR',value:sampleAnalyticsItem.price,items:[sampleAnalyticsItem]});
  } catch (error) { toast(friendlyError(error)); }
  finally { button.disabled = selection.length !== SAMPLE_COUNT; }
}
async function submitAuth(event) {
  event.preventDefault(); const button = $('#sample-auth-submit'), status = $('#sample-auth-status'), form = Object.fromEntries(new FormData(event.target));
  button.disabled = true; status.textContent = ''; status.className = 'sample-status';
  try {
    if (!supabase) throw new Error('Account service is unavailable. Please contact our team.');
    const result = authCreate ? await supabase.auth.signUp({ email: form.email, password: form.password, options: { data: { full_name: form.full_name }, emailRedirectTo: location.origin + '/sample-box.html' } }) : await supabase.auth.signInWithPassword({ email: form.email, password: form.password });
    if (result.error) throw result.error;
    if (!result.data.session) { status.className = 'sample-status success'; status.textContent = 'Check your email to confirm your account, then return here to sign in. Your selection is saved.'; return; }
    $('#sample-auth-dialog').close(); await startCheckout();
  } catch (error) { status.textContent = friendlyError(error); }
  finally { button.disabled = false; }
}
async function saveAddress(form) {
  if (!form.save_address || addresses.some(address => address.address_line_1 === form.address.trim() && address.pin_code === form.pin)) return;
  const { error } = await supabase.from('addresses').insert({ user_id: profile.id, recipient_name: form.name, phone: form.phone, address_line_1: form.address.trim(), city: form.city, pin_code: form.pin, notes: form.notes || null });
  if (error) toast('Your order was saved, but the delivery address could not be added to your account.');
}
function checkoutError(error) {
  const message = friendlyError(error);
  if (['PGRST202', '42883', '42703'].includes(error?.code) || /create_sample_order|sample_request_id|sample_selections|quantity_unit/.test(message)) return 'Online sample checkout is not ready yet. Your seven fragrances are saved. Close this form and choose “Send this selection” to order with our team.';
  return message;
}
async function recoverSampleOrder(userId, ids, orderData) {
  const {data, error} = await supabase.from('orders').select('id,order_number,total_amount,discount_code,discount_amount,customer_name,customer_email,customer_phone,shipping_address,order_items(quantity_unit,sample_selections)').eq('user_id',userId).eq('status','pending_payment').eq('payment_status','unpaid').gte('created_at',new Date(Date.now()-24*60*60*1000).toISOString()).order('created_at',{ascending:false}).limit(30);
  if (error) throw error;
  return matchingSampleOrder(data, ids, orderData);
}
async function submitPayment(event) {
  event.preventDefault(); const form = Object.fromEntries(new FormData(event.target)), button = $('#sample-payment-button'), status = $('#sample-payment-status');
  button.disabled = true; button.textContent = 'Preparing your discovery box…'; status.textContent = ''; status.className = 'sample-status wide';
  const reset = () => { button.disabled = false; button.innerHTML = 'Continue to secure payment <span>→</span>'; };
  try {
    profile = await getCurrentProfile();
    profile = await ensureCheckoutProfile();
    const { data: live, error: productsError } = await supabase.from('products').select('id,sku,name,category,active').eq('active', true).in('category', SAMPLE_CATEGORIES).in('sku', selection);
    if (productsError) throw productsError;
    const ids = resolveSampleIds(selection, live || []), orderData = { pricing_version: CHECKOUT_PRICING_VERSION, promo_code: checkoutPromoCode(event.target), name: form.name.trim(), email: form.email.trim(), phone: form.phone.trim(), address: { address: form.address.trim(), city: form.city.trim(), pin: form.pin, notes: form.notes || '' } };
    const signature = JSON.stringify({ user: profile.id, ids, orderData });
    if (signature !== requestSignature) { requestSignature = signature; requestId = crypto.randomUUID(); pendingOrder = null; }
    if (!pendingOrder) pendingOrder = await recoverSampleOrder(profile.id, ids, orderData);
    if (!pendingOrder) {
      const { data, error } = await supabase.rpc('create_sample_order', { order_data: orderData, selected_product_ids: ids, request_id: requestId });
      if (error) throw error;
      if (!data?.id || Number(data.total_amount) !== promoTotals(sampleTotals().subtotal, !!orderData.promo_code, BASE_SHIPPING).total) throw new Error('The saved sample order could not be verified. Contact our team before paying.');
      pendingOrder = data; await saveAddress(form);
    }
    const order = pendingOrder; button.textContent = 'Opening secure payment…';
    await openRazorpayCheckout({ amountInRupees: order.total_amount, receipt: order.order_number, name: form.name, email: form.email, phone: form.phone, notes: { order_id: order.id, order_number: order.order_number },
      onSuccess: () => { trackPurchase(order,[sampleAnalyticsItem]);selection = []; persistSelection(); renderSelection(); renderProducts(); $('#sample-delivery-dialog').close(); event.target.reset(); reset(); toast(`Payment verified. Your discovery box ${order.order_number} is confirmed.`); },
      onError: error => { status.textContent = `Order ${order.order_number} is saved. ${checkoutError(error)}`; reset(); },
      onDismiss: () => { status.textContent = `Order ${order.order_number} is saved, awaiting payment. Your selection is safe.`; reset(); }
    });
  } catch (error) { status.textContent = pendingOrder ? `Order ${pendingOrder.order_number} is saved. ${checkoutError(error)}` : checkoutError(error); reset(); }
}
function openEnquiry() {
  const chosen = selectedProducts();
  $('#sample-enquiry-message').value = `I’m interested in the ₹999.00 discovery box (7 fragrances × 10 ml each, including GST).${chosen.length ? '\n\nMy selection:\n' + chosen.map((product, index) => `${index + 1}. ${sampleIdentity(product)} — 10 ml`).join('\n') : '\nPlease help me choose seven fragrances.'}${chosen.length && chosen.length < SAMPLE_COUNT ? `\n\nPlease help me choose ${SAMPLE_COUNT - chosen.length} more.` : ''}\n\nI am making: `;
  if (profile) { $('#sample-enquiry-form').elements.name.value ||= profile?.full_name || ''; $('#sample-enquiry-form').elements.email.value ||= profile?.email || ''; }
  $('#sample-enquiry-status').textContent = ''; $('#sample-enquiry-dialog').showModal();
}
async function submitEnquiry(event) {
  event.preventDefault(); const button = event.target.querySelector('button[type=submit]'), status = $('#sample-enquiry-status'); button.disabled = true; status.textContent = ''; status.className = 'sample-status';
  try {
    if (!supabase) throw new Error('Online enquiries are temporarily unavailable. Please call +91 95997 77465.');
    const { data: sessionData } = await supabase.auth.getSession();
    const form = Object.fromEntries(new FormData(event.target));
    const { error } = await supabase.from('enquiries').insert({ ...form, application: 'Fragrance Discovery Box · 7 × 10 ml · ₹999.00', user_id: sessionData.session?.user?.id || null });
    if (error) throw error;
    trackEcommerce('generate_lead',{lead_source:'sample_box_enquiry'});
    status.className = 'sample-status success'; status.textContent = 'Your selection has reached our team. We’ll get in touch using the details you shared.'; button.textContent = 'Enquiry sent ✓';
  } catch (error) { status.textContent = friendlyError(error); button.disabled = false; }
}

$('#sample-products').addEventListener('click', event => {
  const button = event.target.closest('[data-select-sample]');
  if (button) { const sku = button.dataset.selectSample; updateSelection(sku); $(`[data-select-sample="${CSS.escape(sku)}"]`)?.focus({ preventScroll: true }); }
  if (event.target.closest('#sample-reset-filters')) { range = 'all'; visibleCount = 12; filter = 'all'; query = ''; $('#sample-search').value = ''; document.querySelectorAll('[data-sample-filter]').forEach(button => { button.classList.toggle('active', button.dataset.sampleFilter === 'all'); button.setAttribute('aria-pressed', String(button.dataset.sampleFilter === 'all')); }); renderProducts(); }
});
$('#sample-selected').addEventListener('click', event => { const button = event.target.closest('[data-remove-sample]'); if (button) { updateSelection(button.dataset.removeSample); ($('#sample-selected button') || $('.sample-edit')).focus({preventScroll:true}); } });
document.querySelectorAll('[data-sample-range]').forEach(button => button.addEventListener('click', () => {
  range = button.dataset.sampleRange;
  visibleCount = 12;
  renderProducts();
}));
$('#sample-search').addEventListener('input', event => { query = event.target.value.trim().toLowerCase(); visibleCount = 12; renderProducts(); });
document.querySelectorAll('[data-sample-filter]').forEach(button => button.addEventListener('click', () => { filter = button.dataset.sampleFilter; visibleCount = 12; document.querySelectorAll('[data-sample-filter]').forEach(item => { const active = item === button; item.classList.toggle('active', active); item.setAttribute('aria-pressed', String(active)); }); renderProducts(); }));
$('#sample-load-more').addEventListener('click', () => { visibleCount += 12; renderProducts(); });
$('#sample-curated').addEventListener('click', () => {
  const next = fillSamples(selection, matchingSamples());
  if (next.length < SAMPLE_COUNT) return toast('There are too few scents available to fill this box.');
  selection = next;
  persistSelection();
  renderSelection();
  renderProducts();
  $('#your-box').focus({preventScroll:true});
  $('#your-box').scrollIntoView({block:'nearest'});
});
$('#sample-clear').addEventListener('click', () => { selection = []; persistSelection(); renderSelection(); renderProducts(); $('#sample-search').focus({ preventScroll: true }); });
$('#sample-checkout').addEventListener('click', startCheckout);
$('#sample-auth-form').insertAdjacentHTML('beforebegin', googleSignInButton);
bindGoogleSignIn($('#sample-auth-dialog'), $('#sample-auth-status'), '/sample-box.html?auth=google#build-your-box');
$('#sample-auth-mode').addEventListener('click', () => { authCreate = !authCreate; updateAuthForm(); });
$('#sample-auth-form').addEventListener('submit', submitAuth);
$('#sample-delivery-form').addEventListener('submit', submitPayment);
$('#sample-address-select').addEventListener('change', event => { if (event.target.value === '') return; const address = addresses[Number(event.target.value)], form = $('#sample-delivery-form'); if (!address) return; for (const [key, value] of Object.entries({ name: address.recipient_name, phone: address.phone, address: address.address_line_1, city: address.city, pin: address.pin_code, notes: address.notes || '' })) form.elements[key].value = value; });
$('#sample-enquiry').addEventListener('click', () => { const button = $('#sample-enquiry-form button[type=submit]'); button.disabled = false; button.innerHTML = 'Send this selection <span>↗︎</span>'; openEnquiry(); });
$('#sample-enquiry-form').addEventListener('submit', submitEnquiry);
document.querySelectorAll('[data-close-dialog]').forEach(button => button.addEventListener('click', () => button.closest('dialog').close()));
const heroImage = $('#sample-hero-image');
const fallbackHero = () => { heroImage.hidden = true; $('.sample-art-fallback').hidden = false; };
heroImage.addEventListener('error', fallbackHero, { once: true });
if (heroImage.complete && !heroImage.naturalWidth) fallbackHero();
applyDeepLink(); renderSelection(); renderProducts(); loadProducts();

initPromoCheckout(document.querySelector('#sample-delivery-form'),{subtotal:()=>sampleTotals().subtotal,shipping:()=>BASE_SHIPPING,sample:true});
