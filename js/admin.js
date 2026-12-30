import {soapRows} from './soap-products.js';
import {mountActivity} from './admin-activity.js';
import {productDisplayName, orderItemIdentity} from './product-identity.js';
import { PERFUME_PRODUCTS } from './catalogue-perfume.js';
import { BOTTLE, packPricing } from './product-pricing.js';
import { cartLinePrice, cartQuantityLabel, isBottle } from './cart-quantity.js';
import './ui-icons.js';
import { supabase, isSupabaseConfigured, getCurrentProfile, friendlyError } from './supabase.js';
import { DEFAULT_PRODUCTS, craftNotes, craftUsage } from './catalogue.js';
import { AGARBATTI_PRODUCTS } from './catalogue-agarbatti.js';

const $ = selector => document.querySelector(selector);
const root = $('#admin-root');
const dialog = $('#product-dialog');
const money = value => `₹${Number(value || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
const esc = value => String(value ?? '').replace(/[&<>'"]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[char]));
const date = value => value && !Number.isNaN(new Date(value).valueOf()) ? new Date(value).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';
const CATEGORIES = [['fragrance-oil', 'Fragrance oils'],['candle', 'Candle fragrances'], ['agarbatti', 'Agarbatti & dhoop'], ['soap-detergent', 'Soap & detergent'], ['essential-oil', 'Essential oils']];
const SITE_CATS = [['fragrance-oil', 'Fragrance oils'],['candle', 'Candle fragrances'], ['agarbatti', 'Agarbatti & dhoop'], ['soap', 'Soap & detergent'], ['oils', 'Essential oils']];
const CATEGORY_NAMES = Object.fromEntries(CATEGORIES);
const ORDER_STATES = ['pending_payment', 'paid', 'processing', 'dispatched', 'delivered', 'cancelled'];
const ENQUIRY_STATES = ['new', 'contacted', 'quoted', 'closed'];
const META = { overview: ['Overview', 'A little clarity for your everyday business.'], activity: ['Customer activity', 'Follow storefront visits from discovery to payment.'], products: ['Products', 'Every fragrance, photograph and detail in one place.'], orders: ['Orders', 'Follow each order from placement to delivery.'], enquiries: ['Enquiries', 'The beginning of your next business relationship.'], carts: ['Active carts', 'Products customers have saved in their shopping bags.'], customers: ['Customers', 'Your growing community of makers and brands.'], site: ['Site content', 'Keep your storefront fresh, considered and your own.'] };
const paths = { activity: '<path d="M3 19h18M4 14l5-6 4 3 7-8"/><circle cx="9" cy="8" r="1"/><circle cx="13" cy="11" r="1"/>', overview: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>', products: '<path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 8 9 5 9-5M3 8v9l9 5 9-5V8M12 13v9"/>', orders: '<path d="M7 7V5a5 5 0 0 1 10 0v2M4 7h16l-1 14H5L4 7Z"/>', enquiries: '<path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5H4l-2 2V11.5a9.5 9.5 0 1 1 19 0Z"/><path d="M7 9h9M7 13h6"/>', carts: '<path d="M2 3h3l3 13h11l3-10H6M9 21h.01M18 21h.01"/><circle cx="9" cy="20" r="1"/><circle cx="18" cy="20" r="1"/>', customers: '<circle cx="9" cy="7" r="4"/><path d="M1 21v-2a8 8 0 0 1 16 0v2M17 3a4 4 0 0 1 0 8M23 21v-2a8 8 0 0 0-4-7"/>', site: '<rect x="2" y="3" width="20" height="18" rx="2"/><path d="M2 8h20M8 8v13M5 5.5h.01M8 5.5h.01"/>', search: '<circle cx="10.5" cy="10.5" r="7.5"/><path d="m16 16 5 5"/>', image: '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8" cy="8" r="1.5"/><path d="m21 15-5-5L6 21"/>', arrow: '<path d="M5 12h14m-5-5 5 5-5 5"/>', plus: '<path d="M12 5v14M5 12h14"/>', refresh: '<path d="M20 11a8 8 0 1 0-2 6M20 4v7h-7"/>', export: '<path d="M12 3v12m-4-4 4 4 4-4M4 15v6h16v-6"/>', edit: '<path d="m15 4 5 5M4 20l4-1L21 6l-5-5L3 14l1 6Z"/>', leaf: '<path d="M21 3C9 1 2 8 4 16c8 5 18-2 17-13ZM4 21 17 8"/>', revenue: '<path d="M5 4h14M5 8h14M7 4c7 0 7 8 0 8H5l10 9"/>', check: '<path d="m5 12 4 4L20 5"/>', info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7h.01"/>' };
const icon = name => `<svg viewBox="0 0 24 24" aria-hidden="true">${paths[name] || paths.leaf}</svg>`;
let site = {}, profile, view = location.hash === '#activity' ? 'activity' : 'overview', state = { products: [], orders: [], enquiries: [], customers: [], carts: [], addresses: [] };
let warnings = [], slides = [], toastTimer, imagePreviewUrl, savingProduct = false, settingsWarning = '';

function toast(message, error = false) {
  const el = $('#admin-toast');
  clearTimeout(toastTimer);
  el.textContent = message;
  el.className = `admin-toast show${error ? ' error' : ''}`;
  toastTimer = setTimeout(() => el.classList.remove('show'), error ? 6500 : 3800);
}
const status = value => `<span class="status ${esc(value)}">${esc(value || '—').replaceAll('_', ' ')}</span>`;
const empty = (title, copy, symbol = 'leaf') => `<div class="empty-state"><div class="empty-icon">${icon(symbol)}</div><h3>${esc(title)}</h3><p>${esc(copy)}</p></div>`;
const rowEmpty = (columns, title, copy, symbol) => `<tr><td colspan="${columns}">${empty(title, copy, symbol)}</td></tr>`;
const searchField = placeholder => `<div class="search-wrap">${icon('search')}<input class="search-input" id="table-search" type="search" aria-label="${esc(placeholder)}" placeholder="${esc(placeholder)}"></div>`;
const optionList = (values, selected) => values.map(value => `<option value="${esc(value)}" ${value === selected ? 'selected' : ''}>${esc(value.replaceAll('_', ' '))}</option>`).join('');
const catOptions = selected => CATEGORIES.map(([value, label]) => `<option value="${value}" ${value === selected ? 'selected' : ''}>${label}</option>`).join('');

function gate({ reason = 'Welcome back. Sign in with your administrator account to look after your business.' } = {}) {
  root.innerHTML = `<section class="admin-gate"><div class="gate-card"><div class="gate-brand"><img src="/assets/shivprem-logo.webp" alt="Shiv Prem Agencies"><span>SHIV PREM AGENCIES<small>YOUR BUSINESS, THOUGHTFULLY MANAGED</small></span></div><h1>Good to have you back.</h1><p>${esc(reason)}</p>${isSupabaseConfigured ? `<form id="admin-login"><label>Email address<input name="email" required type="email" autocomplete="username" placeholder="you@company.com"></label><label>Password<input name="password" required type="password" autocomplete="current-password" placeholder="Enter your password"></label><p class="gate-error" id="login-error" role="alert" hidden></p><button type="submit" class="button primary">Sign in to dashboard ${icon('arrow')}</button></form>` : `<p class="gate-error">The secure database connection has not been configured. Your Vercel project needs its Supabase URL and publishable key before this dashboard can open.</p>`}<a class="gate-back" href="/">← Return to storefront</a></div></section>`;
  const form = $('#admin-login');
  if (!form) return;
  form.onsubmit = async event => {
    event.preventDefault();
    const button = form.querySelector('button'), errorEl = $('#login-error'), label = button.innerHTML;
    button.disabled = true; button.textContent = 'Signing in…'; errorEl.hidden = true;
    try {
      const values = new FormData(form);
      const { error } = await supabase.auth.signInWithPassword({ email: String(values.get('email')).trim(), password: values.get('password') });
      if (error) throw error;
      await init();
    } catch (error) { errorEl.textContent = friendlyError(error); errorEl.hidden = false; }
    finally { button.disabled = false; button.innerHTML = label; }
  };
}

async function fetchData() {
  const requests = [
    ['products', supabase.from('products').select('*').order('created_at', { ascending: false })],
    ['orders', supabase.from('orders').select('*,order_items(*)').order('created_at', { ascending: false })],
    ['enquiries', supabase.from('enquiries').select('*,products(name)').order('created_at', { ascending: false })],
    ['customers', supabase.from('profiles').select('*').order('created_at', { ascending: false })],
    ['carts', supabase.from('carts').select('*,profiles(full_name,email,phone)').order('updated_at', { ascending: false })],
    ['addresses', supabase.from('addresses').select('*').order('created_at', { ascending: false })]
  ];
  const results = await Promise.all(requests.map(async ([key, query]) => [key, await query]));
  warnings = [];
  for (const [key, result] of results) {
    if (result.error) {
      if (key === 'products') throw result.error;
      warnings.push(`${key === 'customers' ? 'Customer accounts' : key.charAt(0).toUpperCase() + key.slice(1)} could not be loaded. ${friendlyError(result.error)}`);
      state[key] = [];
    } else state[key] = result.data || [];
  }
  state.carts = state.carts.filter(cart => Array.isArray(cart.items) && cart.items.length);
}

function go(next) {
  if (!META[next]) return;
  view = next;
  history.replaceState(null, '', location.pathname + location.search + (next === 'activity' ? '#activity' : ''));
  document.querySelectorAll('[data-nav]').forEach(button => { button.classList.toggle('active', button.dataset.nav === view); button.setAttribute('aria-current', button.dataset.nav === view ? 'page' : 'false'); });
  renderView();
}
function shell() {
  const initial = (profile.full_name || profile.email || 'A').charAt(0).toUpperCase();
  root.innerHTML = `<div class="admin-shell"><aside class="sidebar"><a href="/" class="admin-brand"><img src="/assets/shivprem-logo.webp" alt=""><span>SHIV PREM<br>AGENCIES<small>BUSINESS DASHBOARD</small></span></a><p class="nav-label">Your workspace</p><nav class="side-nav" aria-label="Dashboard">${Object.entries(META).map(([key, [title]]) => `<button data-nav="${key}" class="${key === view ? 'active' : ''}" aria-current="${key === view ? 'page' : 'false'}">${icon(key)}${title}</button>`).join('')}</nav><div class="side-bottom"><div class="side-profile"><span>${esc(initial)}</span><p>${esc(profile.full_name || 'Administrator')}<small>${esc(profile.email)}</small></p></div><div class="side-bottom-links"><a href="/" target="_blank" rel="noopener">Open storefront ↗︎</a><button id="admin-logout">Log out</button></div></div></aside><section class="admin-content"><header class="admin-head"><div><p class="head-eyebrow">Shiv Prem Agencies / Workspace</p><h1 id="view-title">Overview</h1><p id="view-subtitle"></p></div><div class="admin-head-actions"><span class="head-date">${date(new Date())}</span><button class="button ghost small" id="head-refresh" aria-label="Refresh dashboard">${icon('refresh')} Refresh</button><div class="admin-user"><b>${esc(initial)}</b></div></div></header><div class="admin-view" id="admin-view"></div></section></div>`;
  document.querySelectorAll('[data-nav]').forEach(button => button.onclick = () => go(button.dataset.nav));
  $('#head-refresh').onclick = async event => guarded(event.currentTarget, () => refresh(), 'Dashboard is up to date.');
  $('#admin-logout').onclick = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) return toast(friendlyError(error), true);
    gate();
  };
}

function overview() {
  const revenue = state.orders.filter(order => order.payment_status === 'paid' && order.status !== 'cancelled').reduce((sum, order) => sum + (Number(order.total_amount) || 0), 0);
  const unfulfilled = state.orders.filter(order => !['delivered', 'cancelled'].includes(order.status)).length;
  const open = state.enquiries.filter(enquiry => enquiry.status === 'new').length;
  const metrics = [
    ['Live products', state.products.filter(product => product.active).length, `${state.products.length} products in your catalogue`, 'products'],
    ['Paid order value', money(revenue), `${unfulfilled} orders awaiting fulfilment`, 'revenue'],
    ['New enquiries', open, `${state.enquiries.length} conversations in total`, 'enquiries'],
    ['Customer accounts', state.customers.filter(customer => customer.role === 'customer').length, `${state.carts.length} active shopping bags`, 'customers']
  ];
  return `<section class="welcome-panel"><div><h2>A growing world of fragrance.</h2><p>${open ? `${open} new ${open === 1 ? 'enquiry is' : 'enquiries are'} waiting for your attention.` : 'Your products, people and orders, all within reach.'} ${unfulfilled ? `${unfulfilled} ${unfulfilled === 1 ? 'order is' : 'orders are'} in progress.` : ''}</p></div><button class="button primary" data-go="products">Manage catalogue ${icon('arrow')}</button></section><div class="stat-grid">${metrics.map(([label, value, caption, symbol]) => `<article class="stat"><div class="stat-top"><p>${label}</p><span class="stat-icon">${icon(symbol)}</span></div><strong>${value}</strong><small>${esc(caption)}</small></article>`).join('')}</div><div class="dashboard-grid"><section class="panel"><div class="panel-head"><div><h2>Recent orders</h2><p>Every new order, closer to its maker.</p></div><button class="text-button" data-go="orders">View all →</button></div>${state.orders.length ? state.orders.slice(0, 5).map(order => `<div class="order-row"><span><b>${esc(order.order_number)}</b><small>${esc(order.customer_name)} · ${date(order.created_at)}</small></span><span class="row-price">${money(order.total_amount)}<br>${status(order.status)}</span></div>`).join('') : empty('Your next chapter starts here', 'Customer orders will appear as soon as they are placed.', 'orders')}</section><section class="panel"><div class="panel-head"><div><h2>Latest enquiries</h2><p>A conversation worth starting.</p></div><button class="text-button" data-go="enquiries">View all →</button></div>${state.enquiries.length ? state.enquiries.slice(0, 5).map(enquiry => `<div class="activity-row"><span><b>${esc(enquiry.name)}</b><p>${esc(enquiry.application || 'General enquiry')} · ${date(enquiry.created_at)}</p></span>${status(enquiry.status)}</div>`).join('') : empty('Room for new connections', 'Sample requests and product questions will be collected here.', 'enquiries')}</section></div>`;
}
function productRows(products) {
  return products.length ? products.map(product => `<tr><td><div class="product-cell">${product.image_url ? `<img class="row-thumb" src="${esc(product.image_url)}" alt="${esc(product.name)}" loading="lazy">` : `<div class="no-image">${icon('image')}</div>`}<span><strong>${esc(product.name)}</strong><small>${esc(product.sku)}</small></span></div></td><td>${esc(CATEGORY_NAMES[product.category] || product.category)}</td><td class="numeric">${money(product.price_per_kg)} / kg<small>${money(packPricing(product.price_per_kg, BOTTLE).base)} / 100 ml</small></td><td>${status(product.collection)}</td><td>${status(product.active ? 'live' : 'hidden')}</td><td><button class="icon-action" data-edit-product="${esc(product.id)}" aria-label="Edit ${esc(product.name)}">${icon('edit')} Edit</button></td></tr>`).join('') : rowEmpty(6, 'No products found', 'Try another search or add a new fragrance to your catalogue.', 'products');
}
function productsView() {
  return `<div class="table-toolbar"><div><h2>The fragrance library</h2><p>Add photographs, set prices and refine every product in your catalogue.</p></div><div class="toolbar-actions"><button class="button ghost" id="import-catalogue">Import candles</button><button class="button ghost" id="import-agarbatti">Import agarbatti</button><button class="button ghost" id="import-soap">Import soap &amp; detergent</button><button class="button primary" id="new-product">${icon('plus')} Add product</button></div></div><div class="table-filters">${searchField('Search by product or SKU')}<select class="filter-select" id="product-category" aria-label="Filter category"><option value="">All categories</option>${catOptions('')}</select><select class="filter-select" id="product-availability" aria-label="Filter availability"><option value="">All availability</option><option value="live">Live</option><option value="hidden">Hidden</option></select><span class="result-count" id="product-count">${state.products.length} products</span></div><div class="table-wrap"><table class="data-table"><thead><tr><th scope="col">Product</th><th scope="col">Category</th><th scope="col">Prices excl. GST</th><th scope="col">Collection</th><th scope="col">Availability</th><th scope="col">Edit</th></tr></thead><tbody id="products-table">${productRows(state.products)}</tbody></table></div>`;
}
function fulfillmentItems(order) {
  if (order.order_items?.length) return order.order_items;
  const kit = order.shipping_address?.kit_item;
  return order.order_number?.startsWith('SPA-XM-') && kit?.order_id === order.id ? [kit] : [];
}

function fulfillmentQuantity(item) {
  if (isBottle(item)) {
    const count = Number(item.quantity_litres);
    return `${count} ${count === 1 ? 'bottle' : 'bottles'} of 100 ml`;
  }
  return `${item.quantity_litres} ${item.quantity_unit || 'kg'}`;
}

function orderAddress(order) {
  const a = order.shipping_address || {};
  return esc([a.address || a.address_line_1, a.city, a.state, a.pin || a.pin_code].filter(Boolean).join(', ')) || '—';
}
function orderRows(orders) {
  return orders.length ? orders.map(order => `<tr><td><strong>${esc(order.order_number)}</strong><small>${date(order.created_at)}</small>${status(order.payment_status)}</td><td><strong>${esc(order.customer_name)}</strong><small>${esc(order.customer_email || '')}</small><small>${esc(order.customer_phone)}</small></td><td style="min-width:190px;max-width:280px">${orderAddress(order)}${order.shipping_address?.notes ? `<small>${esc(order.shipping_address.notes)}</small>` : ''}</td><td style="min-width:180px">${fulfillmentItems(order).map(item => `${esc(productDisplayName(item))} × ${esc(fulfillmentQuantity(item))}<small>${esc(orderItemIdentity(item, state.products))}</small>${Array.isArray(item.sample_selections) && item.sample_selections.length ? '<small>' + item.sample_selections.map(sample => esc(sample.name) + ' (' + esc(sample.sku) + ') · ' + esc(sample.volume_ml) + ' ml').join('<br>') + '</small>' : ''}`).join('<br>') || '—'}</td><td class="numeric">${money(order.total_amount)}<small>Including GST</small>${order.discount_code ? `<small>${esc(order.discount_code)} · saved ${money(order.discount_amount)} before GST</small>` : ''}</td><td><select class="select-status" data-order-status="${esc(order.id)}" aria-label="Status for ${esc(order.order_number)}">${optionList(ORDER_STATES, order.status)}</select></td></tr>`).join('') : rowEmpty(6, 'No matching orders', 'Orders from your storefront will be collected here.', 'orders');
}
function ordersView() {
  return `<div class="table-toolbar"><div><h2>From order to delivery</h2><p>Customer details, delivery addresses and fulfilment in one clear view.</p></div><button class="button ghost" data-export="orders">${icon('export')} Export orders</button></div><div class="table-filters">${searchField('Search order, customer or email')}<select class="filter-select" id="order-filter" aria-label="Filter order status"><option value="">Every status</option>${optionList(ORDER_STATES, '')}</select><span class="result-count">${state.orders.length} orders</span></div><div class="table-wrap"><table class="data-table"><thead><tr><th>Order / placed</th><th>Customer</th><th>Delivery address</th><th>Items</th><th>Total</th><th>Fulfilment</th></tr></thead><tbody id="orders-table">${orderRows(state.orders)}</tbody></table></div>`;
}
function enquiryRows(enquiries) {
  return enquiries.length ? enquiries.map(enquiry => `<tr><td><strong>${esc(enquiry.name)}</strong><small>${esc(enquiry.email)}</small><small>${esc(enquiry.phone || '')}</small></td><td>${esc(enquiry.application || 'General enquiry')}<small style="overflow-wrap:anywhere">Reference ${esc(enquiry.id)}</small></td><td style="min-width:240px;max-width:420px"><span style="white-space:pre-line;overflow-wrap:anywhere">${esc(enquiry.message)}</span>${enquiry.products?.name ? `<small>Product: ${esc(enquiry.products.name)}</small>` : ''}</td><td><select class="select-status" data-enquiry-status="${esc(enquiry.id)}" aria-label="Status for enquiry from ${esc(enquiry.name)}">${optionList(ENQUIRY_STATES, enquiry.status)}</select></td><td>${date(enquiry.created_at)}</td></tr>`).join('') : rowEmpty(5, 'No matching enquiries', 'Sample requests, fragrance briefs and product questions will appear here.', 'enquiries');
}
function enquiriesView() {
  return `<div class="table-toolbar"><div><h2>Good things start with a conversation.</h2><p>Follow up on samples, custom blends and every product question.</p></div><button class="button ghost" data-export="enquiries">${icon('export')} Export enquiries</button></div><div class="table-filters">${searchField('Search reference, contact, product or message')}<select class="filter-select" id="enquiry-filter" aria-label="Filter enquiry status"><option value="">Every status</option>${optionList(ENQUIRY_STATES, '')}</select><span class="result-count">${state.enquiries.length} enquiries</span></div><div class="table-wrap"><table class="data-table"><thead><tr><th>Contact</th><th>Application</th><th>Request</th><th>Status</th><th>Received</th></tr></thead><tbody id="enquiries-table">${enquiryRows(state.enquiries)}</tbody></table></div>`;
}
function cartsView() {
  return `<div class="table-toolbar"><div><h2>In their shopping bags</h2><p>Active carts from signed-in customers. Values exclude tax until checkout.</p></div><span class="result-count">${state.carts.length} active carts</span></div><div class="table-wrap"><table class="data-table"><thead><tr><th>Customer</th><th>Products</th><th>Cart value</th><th>Last updated</th></tr></thead><tbody>${state.carts.length ? state.carts.map(cart => `<tr><td><strong>${esc(cart.profiles?.full_name || 'Customer')}</strong><small>${esc(cart.profiles?.email || '')}</small></td><td>${cart.items.map(item => `${esc(item.name)} · ${esc(cartQuantityLabel(item))}`).join('<br>')}</td><td class="numeric">${money(cart.items.reduce((sum, item) => sum + cartLinePrice(item), 0))}</td><td>${date(cart.updated_at)}</td></tr>`).join('') : rowEmpty(4, 'No active bags just yet', 'Signed-in customers’ shopping bags will appear here.', 'carts')}</tbody></table></div>`;
}
function customerRows(customers) {
  return customers.length ? customers.map(customer => {
    const addresses = state.addresses.filter(address => address.user_id === customer.id);
    const orders = state.orders.filter(order => order.user_id === customer.id);
    return `<tr><td><strong>${esc(customer.full_name || 'No name added')}</strong><small>${esc(customer.email)}</small></td><td>${esc(customer.phone || '—')}</td><td>${orders.length}</td><td>${addresses.length ? `<details class="customer-addresses"><summary>${addresses.length} saved ${addresses.length === 1 ? 'address' : 'addresses'}</summary>${addresses.map(a => `<address><strong>${esc(a.recipient_name)} ${a.is_default ? '· Default' : ''}</strong>${esc([a.address_line_1, a.city, a.pin_code].filter(Boolean).join(', '))}<br>${esc(a.phone)}${a.notes ? `<br>${esc(a.notes)}` : ''}</address>`).join('')}</details>` : '—'}</td><td>${date(customer.created_at)}</td></tr>`;
  }).join('') : rowEmpty(5, 'Your community is growing', 'Customer accounts and saved delivery addresses will appear here.', 'customers');
}
function customersView() {
  const customers = state.customers.filter(customer => customer.role === 'customer');
  return `<div class="table-toolbar"><div><h2>The people behind the brands</h2><p>Customer contact details, orders and saved delivery addresses.</p></div><button class="button ghost" data-export="customers">${icon('export')} Export customers</button></div><div class="table-filters">${searchField('Search customer name or email')}<span class="result-count">${customers.length} customers</span></div><div class="table-wrap"><table class="data-table"><thead><tr><th>Customer</th><th>Phone</th><th>Orders</th><th>Saved addresses</th><th>Joined</th></tr></thead><tbody id="customers-table">${customerRows(customers)}</tbody></table></div>`;
}

function renderView() {
  cleanupSlides();
  $('#view-title').textContent = META[view][0];
  $('#view-subtitle').textContent = META[view][1];
  const notices = [...warnings, ...(settingsWarning ? [settingsWarning] : [])];
  $('#admin-view').innerHTML = `${notices.length ? `<div class="admin-notice" role="status"><strong>Some data is unavailable.</strong> ${notices.map(esc).join(' ')}</div>` : ''}${({ overview, activity: () => '<div class="activity-report"></div>', products: productsView, orders: ordersView, enquiries: enquiriesView, carts: cartsView, customers: customersView, site: siteView }[view])()}`;
  bindView();
  if (view === 'activity') mountActivity($('.activity-report'), supabase, state.products);
  if (view === 'site') bindSite();
}
function bindView() {
  const container = $('#admin-view');
  container.onclick = event => {
    const edit = event.target.closest('[data-edit-product]');
    if (edit) return openProductDialog(state.products.find(product => product.id === edit.dataset.editProduct));
    const nav = event.target.closest('[data-go]');
    if (nav) return go(nav.dataset.go);
    const download = event.target.closest('[data-export]');
    if (download) exportData(download.dataset.export);
  };
  $('#new-product')?.addEventListener('click', () => openProductDialog());
  $('#import-catalogue')?.addEventListener('click', importCatalogue);
  $('#import-soap')?.addEventListener('click', event => {
    const button = event.currentTarget;
    guarded(button, async () => {
      const {error} = await supabase.from('products').upsert(soapRows, {onConflict:'sku', ignoreDuplicates:true});
      if (error) throw new Error(dbError(error));
      await refresh();
    }, 'Soap catalogue imported. Existing products were preserved.');
  });
  $('#import-agarbatti')?.addEventListener('click', importAgarbatti);
  const filter = () => {
    const text = ($('#table-search')?.value || '').trim().toLowerCase();
    if (view === 'products') {
      const category = $('#product-category').value, availability = $('#product-availability').value;
      const list = state.products.filter(product => `${product.name} ${product.sku}`.toLowerCase().includes(text) && (!category || product.category === category) && (!availability || Boolean(product.active) === (availability === 'live')));
      $('#products-table').innerHTML = productRows(list); $('#product-count').textContent = `${list.length} products`;
    } else if (view === 'orders') {
      const selected = $('#order-filter').value;
      $('#orders-table').innerHTML = orderRows(state.orders.filter(order => `${order.order_number} ${order.customer_name} ${order.customer_email}`.toLowerCase().includes(text) && (!selected || order.status === selected)));
    } else if (view === 'enquiries') {
      const selected = $('#enquiry-filter').value;
      $('#enquiries-table').innerHTML = enquiryRows(state.enquiries.filter(enquiry => `${enquiry.id} ${enquiry.name} ${enquiry.email} ${enquiry.phone || ''} ${enquiry.application || ''} ${enquiry.message} ${enquiry.products?.name || ''}`.toLowerCase().includes(text) && (!selected || enquiry.status === selected)));
    } else if (view === 'customers') $('#customers-table').innerHTML = customerRows(state.customers.filter(customer => customer.role === 'customer' && `${customer.full_name} ${customer.email}`.toLowerCase().includes(text)));
  };
  $('#table-search')?.addEventListener('input', filter);
  document.querySelectorAll('#product-category,#product-availability,#order-filter,#enquiry-filter').forEach(select => select.onchange = filter);
  container.onchange = event => {
    if (event.target.matches('[data-order-status]')) updateStatus('orders', event.target.dataset.orderStatus, event.target);
    if (event.target.matches('[data-enquiry-status]')) updateStatus('enquiries', event.target.dataset.enquiryStatus, event.target);
  };
}

function safeAssetUrl(value) {
  if (!value) return '';
  const text = String(value).trim();
  try { if (!/^https?:\/\//i.test(text) && !/^\/[^/]/.test(text)) throw new Error(); const url = new URL(text, window.location.origin); if (!['https:', 'http:'].includes(url.protocol)) throw new Error(); return url.href; }
  catch { throw new Error('Paste a complete image link beginning with https://.'); }
}
function setPreview(url) {
  const preview = $('#image-preview');
  if (!preview) return;
  preview.replaceChildren();
  if (!url) { preview.innerHTML = `${icon('image')}<span>A photograph, beautifully shown.</span>`; return; }
  const img = document.createElement('img'); img.src = url; img.alt = 'Product photograph preview';
  img.onerror = () => { preview.innerHTML = `${icon('image')}<span>This image could not be previewed.</span>`; };
  preview.append(img);
}
function revokeImagePreview() { if (imagePreviewUrl) URL.revokeObjectURL(imagePreviewUrl); imagePreviewUrl = null; }
function closeProduct() { if (!savingProduct) dialog.close(); }
dialog.addEventListener('cancel', event => { if (savingProduct) event.preventDefault(); });
dialog.addEventListener('close', revokeImagePreview);
$('.dialog-close').onclick = closeProduct;
function openProductDialog(product = null) {
  if (savingProduct) return;
  revokeImagePreview();
  const editing = Boolean(product);
  const data = product || { sku: `SPA-${Date.now().toString().slice(-7)}`, name: '', description: '', category: 'candle', collection: 'standard', price_per_kg: '', image_url: '', active: true, notes: {}, usage_percent: '' };
  const notes = data.notes || {};
  const note = key => Array.isArray(notes[key]) ? notes[key].join(', ') : '';
  $('#product-dialog-content').innerHTML = `<form id="product-form" class="product-form"><h2 id="product-dialog-title">${editing ? 'A little refinement.' : 'A new addition.'}</h2><p>${editing ? `Update ${esc(data.name)}. Your changes will appear on the storefront once saved.` : 'Give your next fragrance a name, a story and a photograph.'}</p><p id="form-error" class="form-error" role="alert" hidden></p><div class="wide image-editor"><div class="image-preview" id="image-preview"></div><div class="image-fields"><label for="product-image">Product photograph</label><input id="product-image" type="file" accept="image/png,image/jpeg,image/webp,image/avif"><p>Choose a JPG, PNG, WebP or AVIF up to 20 MB. We resize it automatically for a faster storefront.</p><p class="image-selection" id="image-selection"></p><label>Or paste an image link<input id="product-image-url" name="image_url" type="url" placeholder="https://…" value="${esc(data.image_url || '')}"></label><div class="image-tools"><button class="text-button" type="button" id="remove-product-image">Remove photograph</button></div></div></div><div class="form-section">Product details <span>Required fields marked *</span></div><label>Product name *<input required maxlength="180" name="name" value="${esc(data.name)}" autocomplete="off"></label><label>Product code / SKU *<input required maxlength="80" name="sku" value="${esc(data.sku)}" autocomplete="off"></label><label>Catalogue inspiration<input name="inspired_by" maxlength="200" value="${esc(data.inspired_by || '')}" placeholder="Optional scent reference"></label><label>Category<select name="category">${catOptions(data.category)}</select></label><label>Collection<select name="collection">${optionList(['standard', 'premium', 'signature'], data.collection)}</select></label><label>Price per kg before GST (₹) *<input required name="price_per_kg" type="number" min="0" step="0.01" value="${esc(data.price_per_kg)}"><small id="bottle-price-preview" role="status"></small></label><label>Availability<select name="active"><option value="true" ${data.active ? 'selected' : ''}>Live on storefront</option><option value="false" ${!data.active ? 'selected' : ''}>Hidden from storefront</option></select></label><label class="wide">Product description<textarea maxlength="5000" name="description" rows="3" placeholder="Describe its character, inspiration and application…">${esc(data.description || '')}</textarea></label><div class="form-section">Fragrance profile <span>Optional · separate notes with commas</span></div><label>Top notes<input name="notes_top" placeholder="Bergamot, pink pepper" value="${esc(note('top'))}"></label><label>Heart notes<input name="notes_heart" placeholder="Rose, saffron" value="${esc(note('heart'))}"></label><label>Base notes<input name="notes_base" placeholder="Oud, amber" value="${esc(note('base'))}"></label><label>Suggested fragrance load (%)<input name="usage_percent" type="number" min="0" max="100" step="0.1" placeholder="e.g. 10" value="${esc(data.usage_percent ?? '')}"></label><div class="dialog-actions"><button type="button" class="button ghost" id="cancel-product">Cancel</button><button type="submit" class="button primary" id="save-product">${editing ? 'Save changes' : 'Create product'}</button></div></form>`;
  const rate = $('#product-form').elements.price_per_kg;
  const previewBottlePrice = () => {
    const price = packPricing(rate.value, BOTTLE);
    $('#bottle-price-preview').textContent = rate.validity.valid && Number(rate.value) > 0
      ? `100 ml bottle · ${money(price.base)} before GST · ${money(price.total)} including GST`
      : 'Enter a positive rate to preview the 100 ml price.';
  };
  rate.addEventListener('input', previewBottlePrice);
  previewBottlePrice();
  setPreview(data.image_url);
  dialog.showModal();
  $('#cancel-product').onclick = closeProduct;
  $('#product-image').onchange = event => {
    revokeImagePreview();
    const file = event.target.files?.[0];
    if (!file) return setPreview($('#product-image-url').value);
    try { validateImage(file); formError(''); imagePreviewUrl = URL.createObjectURL(file); setPreview(imagePreviewUrl); $('#image-selection').textContent = `${file.name} · ${(file.size / 1024 / 1024).toFixed(1)} MB · Ready to upload when saved`; }
    catch (error) { event.target.value = ''; formError(error.message); setPreview($('#product-image-url').value); }
  };
  $('#product-image-url').onchange = event => { try { const url = safeAssetUrl(event.target.value); $('#product-image').value = ''; $('#image-selection').textContent = ''; revokeImagePreview(); setPreview(url); formError(''); } catch (error) { formError(error.message); } };
  $('#remove-product-image').onclick = () => { $('#product-image').value = ''; $('#product-image-url').value = ''; $('#image-selection').textContent = 'Photograph will be removed when you save.'; revokeImagePreview(); setPreview(''); };
  $('#product-form').onsubmit = event => saveProduct(event, product);
}
function formError(message) {
  const el = $('#form-error');
  if (el) { el.textContent = message; el.hidden = !message; if (message) el.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
}
function uploadError(error) {
  const message = String(error?.message || '');
  if (/bucket not found/i.test(message)) return 'Your image library has not been created in Supabase. Run the current supabase/schema.sql setup script once, then try saving again. You can also paste an existing image link.';
  if (/row-level security|not authorized|permission|policy|403|unauthorized/i.test(message)) return 'The image library could not confirm administrator access. Sign out and back in, then try again. If it continues, run the current supabase/schema.sql to repair the storage permissions.';
  if (/maximum|too large|exceed|size limit/i.test(message)) return 'The image is larger than your storage limit. Try a smaller file or update the product-images bucket limit in Supabase.';
  return friendlyError(error);
}
function dbError(error) {
  if (error?.code === '23505') return 'This product code is already in use. Choose a unique SKU and save again.';
  if (/notes|usage_percent/i.test(String(error?.message)) && /column/i.test(String(error?.message))) return 'Your database needs the latest product fields. Run the current supabase/schema.sql in Supabase, then save again.';
  if (/row-level security|permission denied/i.test(String(error?.message))) return 'This account does not have permission to update products. Sign in with your administrator account.';
  return friendlyError(error);
}
function validateImage(file) {
  if (!file || !file.size) throw new Error('Choose an image file that is not empty.');
  if (file.size > 20 * 1024 * 1024) throw new Error('Choose an image smaller than 20 MB.');
  if (!/\.(jpe?g|png|webp|avif)$/i.test(file.name) && !['image/jpeg', 'image/png', 'image/webp', 'image/avif'].includes(file.type)) throw new Error('Use a JPG, PNG, WebP or AVIF image. If your phone photo is HEIC, export it as JPG first.');
}
async function prepareImage(file) {
  validateImage(file);
  let source, sourceUrl;
  try {
    if (typeof createImageBitmap === 'function') source = await createImageBitmap(file).catch(() => null);
    if (!source) {
      sourceUrl = URL.createObjectURL(file);
      source = await new Promise((resolve, reject) => { const img = new Image(); img.onload = () => resolve(img); img.onerror = () => reject(new Error('This image could not be read. Please export it as JPG or PNG and try again.')); img.src = sourceUrl; });
    }
    const width = source.width || source.naturalWidth, height = source.height || source.naturalHeight;
    if (!width || !height) throw new Error('This image has no readable dimensions. Choose another photograph.');
    const scale = Math.min(1, 1800 / Math.max(width, height));
    const canvas = document.createElement('canvas'); canvas.width = Math.max(1, Math.round(width * scale)); canvas.height = Math.max(1, Math.round(height * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Your browser could not prepare the photograph. Try a different browser or paste an image link.');
    context.drawImage(source, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/webp', .86));
    if (!blob) throw new Error('Your browser could not prepare this image. Try a JPG photograph.');
    if (blob.size > 4 * 1024 * 1024) throw new Error('This photograph is still too large after resizing. Try a smaller image.');
    return { blob, type: blob.type || 'image/png', ext: blob.type === 'image/webp' ? 'webp' : 'png' };
  } finally { source?.close?.(); if (sourceUrl) URL.revokeObjectURL(sourceUrl); }
}
async function uploadImage(file, folder = 'products') {
  const prepared = await prepareImage(file);
  const unique = typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const path = `${folder}/${unique}.${prepared.ext}`;
  const { error } = await supabase.storage.from('product-images').upload(path, prepared.blob, { cacheControl: '31536000', upsert: false, contentType: prepared.type });
  if (error) throw new Error(uploadError(error));
  const url = supabase.storage.from('product-images').getPublicUrl(path).data?.publicUrl;
  if (!url) throw new Error('The image uploaded, but its public link was not returned. Try saving again.');
  return url;
}
async function saveProduct(event, existing) {
  event.preventDefault();
  if (savingProduct) return;
  const formEl = event.currentTarget, submit = $('#save-product'), label = submit.textContent;
  formError('');
  const values = new FormData(formEl);
  const name = String(values.get('name') || '').trim(), sku = String(values.get('sku') || '').trim(), price = Number(values.get('price_per_kg'));
  if (!name || !sku) return formError('Enter both a product name and a unique SKU.');
  if (!Number.isFinite(price) || price < 0) return formError('Enter a valid price of ₹0 or more.');
  savingProduct = true; submit.disabled = true; $('#cancel-product').disabled = true; $('.dialog-close').disabled = true;
  try {
    let imageUrl = safeAssetUrl(values.get('image_url')) || null;
    const file = $('#product-image').files?.[0];
    if (file) {
      submit.textContent = 'Preparing & uploading…';
      imageUrl = await uploadImage(file);
      // Keep a successful upload when a later product save needs to be retried.
      $('#product-image-url').value = imageUrl; $('#product-image').value = ''; $('#image-selection').textContent = 'Photograph uploaded. Saving product details…';
    }
    submit.textContent = 'Saving product…';
    const split = key => String(values.get(key) || '').split(',').map(value => value.trim()).filter(Boolean);
    const loadValue = String(values.get('usage_percent') || '').trim();
    const payload = { name, sku, inspired_by: String(values.get('inspired_by') || '').trim() || null, description: String(values.get('description') || '').trim(), category: values.get('category'), collection: values.get('collection'), price_per_kg: price, active: values.get('active') === 'true', image_url: imageUrl, notes: { top: split('notes_top'), heart: split('notes_heart'), base: split('notes_base') }, usage_percent: loadValue ? Number(loadValue) : null };
    if (payload.usage_percent !== null && (!Number.isFinite(payload.usage_percent) || payload.usage_percent < 0 || payload.usage_percent > 100)) throw new Error('Suggested fragrance load must be between 0 and 100%.');
    const query = existing ? supabase.from('products').update(payload).eq('id', existing.id) : supabase.from('products').insert(payload);
    const { data, error } = await query.select('id').single();
    if (error) throw new Error(dbError(error));
    if (!data?.id) throw new Error('The product was not saved. Confirm your administrator access and try again.');
    dialog.close();
    try { await refresh(); toast(existing ? 'Product and photograph updated.' : 'Your new product is ready.'); }
    catch { toast('Product saved. The dashboard could not reload; use Refresh to see the latest changes.', true); }
  } catch (error) { formError(error.message || friendlyError(error)); }
  finally { savingProduct = false; submit.disabled = false; submit.textContent = label; $('#cancel-product').disabled = false; $('.dialog-close').disabled = false; }
}

async function updateStatus(table, id, select) {
  const row = state[table].find(item => item.id === id), previous = row?.status, next = select.value;
  select.disabled = true;
  try {
    const { data, error } = await supabase.from(table).update({ status: next }).eq('id', id).select('id').single();
    if (error) throw error;
    if (!data) throw new Error('No record was updated. Refresh the dashboard and try again.');
    if (row) row.status = next;
    toast('Status updated.');
  } catch (error) { select.value = previous; toast(friendlyError(error), true); }
  finally { select.disabled = false; }
}
async function importRows(button, rows, message) {
  await guarded(button, async () => {
    const { error } = await supabase.from('products').upsert(rows, { onConflict: 'sku' });
    if (error) throw new Error(dbError(error));
    await refresh();
  }, message);
}
async function importCatalogue(event) {
  if (!confirm('Import the 70 catalogue candle fragrances? Matching product names, prices and notes will be updated. Existing photographs are kept.')) return;
  const rows = DEFAULT_PRODUCTS.map(product => ({ sku: product.sku, name: product.name, description: product.description, category: product.category, collection: product.tag, price_per_kg: product.price, active: true, notes: craftNotes(product), usage_percent: craftUsage(product) }));
  await importRows(event.currentTarget, rows, 'Candle catalogue imported. Add photographs with the Edit button.');
}
async function importAgarbatti(event) {
  if (!confirm('Import agarbatti and dhoop fragrances? Matching names and prices will be updated. Existing photographs are kept.')) return;
  const rows = AGARBATTI_PRODUCTS.map(product => ({ sku: product.sku, name: product.name, description: '', category: 'agarbatti', collection: 'standard', price_per_kg: product.price, active: true }));
  await importRows(event.currentTarget, rows, 'Agarbatti catalogue imported. Add photographs with the Edit button.');
}
function exportData(kind) {
  const configs = {
    orders: [['Order', 'Placed', 'Name', 'Email', 'Phone', 'Address', 'Products', 'Total INR', 'Payment', 'Status'], state.orders.map(order => [order.order_number, order.created_at, order.customer_name, order.customer_email, order.customer_phone, [order.shipping_address?.address || order.shipping_address?.address_line_1, order.shipping_address?.city, order.shipping_address?.pin || order.shipping_address?.pin_code].filter(Boolean).join(', '), fulfillmentItems(order).map(item => `${productDisplayName(item)} (${orderItemIdentity(item, state.products)}) x ${fulfillmentQuantity(item)}${Array.isArray(item.sample_selections) && item.sample_selections.length ? ': ' + item.sample_selections.map(sample => sample.name + ' (' + sample.sku + ') ' + sample.volume_ml + ' ml').join(', ') : ''}`).join('; '), order.total_amount, order.payment_status, order.status])],
    enquiries: [['Reference', 'Received', 'Name', 'Email', 'Phone', 'Application', 'Product', 'Message', 'Status'], state.enquiries.map(enquiry => [enquiry.id, enquiry.created_at, enquiry.name, enquiry.email, enquiry.phone, enquiry.application, enquiry.products?.name, enquiry.message, enquiry.status])],
    customers: [['Joined', 'Name', 'Email', 'Phone', 'Orders'], state.customers.filter(customer => customer.role === 'customer').map(customer => [customer.created_at, customer.full_name, customer.email, customer.phone, state.orders.filter(order => order.user_id === customer.id).length])]
  };
  const [headers, rows] = configs[kind];
  const cell = value => { let text = String(value ?? ''); if (/^[\s\uFEFF]*[=+\-@]|^[\t\r\n]/.test(text)) text = `'${text}`; return `"${text.replaceAll('"', '""')}"`; };
  const csv = '\ufeff' + [headers, ...rows].map(row => row.map(cell).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a'); link.href = url; link.download = `shiv-prem-${kind}-${new Date().toISOString().slice(0, 10)}.csv`; document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function loadSite() {
  settingsWarning = '';
  const { data, error } = await supabase.from('site_settings').select('key,value');
  if (error) { settingsWarning = 'Site content could not be loaded from the database. Run the current setup script if the site_settings table is missing.'; return; }
  site = Object.fromEntries((data || []).map(row => [row.key, row.value]));
}
async function saveSetting(key, value) {
  const { error } = await supabase.from('site_settings').upsert({ key, value, updated_at: new Date().toISOString() });
  if (error) throw new Error(/row-level security|permission/i.test(error.message) ? 'Your account could not save site content. Sign in as an administrator and confirm the latest Supabase setup has been applied.' : friendlyError(error));
  site[key] = value;
  // Public pages may use this as a same-browser cache; never report success before the database has saved.
  try { const cached = JSON.parse(localStorage.getItem('spa_site_settings') || '{}'); cached[key] = value; localStorage.setItem('spa_site_settings', JSON.stringify(cached)); } catch {}
}
async function uploadSite(file) {
  if (!file.type.startsWith('video/') && !/\.(mp4|webm|mov)$/i.test(file.name)) return uploadImage(file, 'site');
  if (file.size > 50 * 1024 * 1024) throw new Error('Choose a background video under 50 MB. For faster pages, we recommend a short video under 10 MB.');
  if (!['video/mp4', 'video/webm', 'video/quicktime'].includes(file.type) && !/\.(mp4|webm|mov)$/i.test(file.name)) throw new Error('Use an MP4, WebM or MOV background video.');
  const extension = file.name.split('.').pop().toLowerCase(), path = `site/${Date.now()}-${Math.random().toString(36).slice(2)}.${extension}`;
  const { error } = await supabase.storage.from('product-images').upload(path, file, { cacheControl: '31536000', upsert: false, contentType: file.type || (extension === 'webm' ? 'video/webm' : extension === 'mov' ? 'video/quicktime' : 'video/mp4') });
  if (error) throw new Error(uploadError(error));
  return supabase.storage.from('product-images').getPublicUrl(path).data.publicUrl;
}
async function guarded(button, job, okMessage, rerender = false) {
  if (button.disabled) return;
  const label = button.innerHTML; button.disabled = true; button.textContent = 'Saving…';
  const panel = button.closest('.site-panel');
  panel?.querySelector('.site-progress')?.remove();
  try { await job(); toast(okMessage); if (rerender) renderView(); }
  catch (error) {
    const message = error?.message || error?.friendly || friendlyError(error);
    toast(message, true);
    if (panel) { const notice = document.createElement('p'); notice.className = 'site-progress'; notice.setAttribute('role', 'alert'); notice.textContent = message; panel.append(notice); }
  } finally { button.disabled = false; button.innerHTML = label; }
}
const thumb = url => `<div class="site-thumb">${url ? `<img src="${esc(url)}" alt="Current photograph" loading="lazy">` : '<span>Default photograph</span>'}</div>`;
function cleanupSlides() { for (const slide of slides) if (slide.preview) URL.revokeObjectURL(slide.preview); }
function slideRows() {
  return slides.length ? slides.map((slide, i) => `<div class="slide-row">${thumb(slide.preview || slide.image_url)}<div class="slide-fields"><label>Slide ${i + 1} · Title<input type="text" maxlength="120" placeholder="Signature blends" value="${esc(slide.title || '')}" data-slide-title="${i}"></label><label>Caption<input type="text" maxlength="240" placeholder="Made for makers" value="${esc(slide.caption || '')}" data-slide-caption="${i}"></label><label>Image link<input type="text" placeholder="https://…" value="${esc(slide.image_url || '')}" data-slide-url="${i}"></label><label>Or choose a photograph<input type="file" accept="image/png,image/jpeg,image/webp,image/avif" data-slide-file="${i}"></label>${slide.file ? `<p class="image-selection">${esc(slide.file.name)} · Ready to upload</p>` : ''}</div><div class="slide-actions"><button type="button" class="icon-action" data-slide-up="${i}" ${i === 0 ? 'disabled' : ''} aria-label="Move slide ${i + 1} earlier">↑</button><button type="button" class="icon-action" data-slide-down="${i}" ${i === slides.length - 1 ? 'disabled' : ''} aria-label="Move slide ${i + 1} later">↓</button><button type="button" class="icon-action danger" data-slide-del="${i}" aria-label="Remove slide ${i + 1}">×</button></div></div>`).join('') : empty('Make the gallery your own.', 'Add your first campaign photograph below.', 'image');
}
function siteView() {
  slides = (site.slideshow?.slides || []).map(slide => ({ ...slide }));
  const categories = site.categories || {}, announcement = site.announcement || {}, featuredIds = site.featured?.ids || [];
  const live = state.products.filter(product => product.active).sort((a, b) => a.name.localeCompare(b.name));
  const featGroup = (category, title) => { const categoryProducts = live.filter(product => product.category === category); const chosen = featuredIds.filter(id => categoryProducts.some(product => product.id === id)); return `<h3 class="site-subheading">${title}</h3><div class="feat-grid">${[0, 1, 2].map(i => `<label>Product ${i + 1}<select data-feat="${category}-${i}" aria-label="${title} product ${i + 1}"><option value="">Choose automatically</option>${categoryProducts.map(product => `<option value="${esc(product.id)}" ${chosen[i] === product.id ? 'selected' : ''}>${esc(product.name)}</option>`).join('')}</select></label>`).join('')}</div>`; };
  return `<div class="storage-note">${icon('info')}<p><strong>Your storefront, your photographs.</strong> Upload images or paste an existing image link, then save the section. All changes are stored in your business database and appear publicly after saving.</p></div><section class="panel site-panel"><div class="panel-head"><div><h2>A message in motion.</h2><p>The scrolling announcement at the top of your storefront.</p></div></div><div class="site-inputs"><label for="ticker-text">Announcement text · separate messages with ✦</label><textarea id="ticker-text" rows="3">${esc(announcement.text || '25+ years of fragrance expertise ✦ Trusted by 500+ brands & businesses ✦ Dispatch in 3–4 business days')}</textarea><div class="site-options"><label>Scroll speed<select id="ticker-speed">${optionList(['normal', 'slow', 'fast'], announcement.speed || 'normal')}</select></label><label><input type="checkbox" id="ticker-enabled" ${announcement.enabled !== false ? 'checked' : ''}> Show announcement</label></div></div><div class="site-btns"><button class="button primary" id="save-ticker">Save announcement</button></div></section><section class="panel site-panel"><div class="panel-head"><div><h2>The first impression.</h2><p>Your homepage photograph or a short, atmospheric background video.</p></div></div><div class="site-field">${thumb(site.hero?.image_url)}<div class="site-inputs"><label>Background photograph<input type="text" placeholder="Image link · https://…" data-url="hero" value="${esc(site.hero?.image_url || '')}"></label><input aria-label="Upload hero photograph" type="file" accept="image/png,image/jpeg,image/webp,image/avif" data-file="hero"><label>Optional background video<input type="text" placeholder="MP4 or WebM link · https://…" data-url="hero-video" value="${esc(site.hero?.video_url || '')}"></label><input aria-label="Upload hero video" type="file" accept="video/mp4,video/webm,video/quicktime" data-file="hero-video"><p class="site-description">A short MP4 under 10 MB is ideal. The photograph also provides a still background while the video loads.</p></div></div><div class="site-btns"><button class="button primary" id="save-hero">Save homepage background</button><button class="button ghost" data-clear="hero">Use default</button></div></section><section class="panel site-panel"><div class="panel-head"><div><h2>A world for every maker.</h2><p>Photographs for the five collection tiles on your homepage.</p></div></div><div class="cat-grid">${SITE_CATS.map(([key, label]) => `<div class="site-field">${thumb(categories[key])}<div class="site-inputs"><b>${label}</b><input type="text" aria-label="${label} image link" placeholder="Image link · https://…" data-url="${key}" value="${esc(categories[key] || '')}"><input aria-label="Upload ${label} photograph" type="file" accept="image/png,image/jpeg,image/webp,image/avif" data-file="${key}"><button class="text-button" data-clear="${key}">Use default photograph</button></div></div>`).join('')}</div><div class="site-btns"><button class="button primary" id="save-cats">Save collection photographs</button></div></section><section class="panel site-panel"><div class="panel-head"><div><h2>Your story, in photographs.</h2><p>Add, arrange or remove images from your homepage campaign slideshow.</p></div></div><div id="slides-list">${slideRows()}</div><div class="site-btns"><button class="button ghost" id="add-slide">${icon('plus')} Add photograph</button><button class="button primary" id="save-slides">Save slideshow</button></div></section><section class="panel site-panel"><div class="panel-head"><div><h2>A few favourites, up front.</h2><p>Choose three candle and three agarbatti fragrances for the homepage. Leave a slot blank to choose automatically.</p></div></div>${featGroup('candle', 'Candle fragrances')}${featGroup('agarbatti', 'Agarbatti & dhoop')}<div class="site-btns"><button class="button primary" id="save-feat">Save featured fragrances</button></div></section>`;
}
function bindSlides() {
  const list = $('#slides-list'); if (!list) return;
  list.innerHTML = slideRows();
  for (const [attribute, property] of [['slideTitle', 'title'], ['slideCaption', 'caption'], ['slideUrl', 'image_url']]) list.querySelectorAll(`[data-${attribute.replace(/[A-Z]/g, char => `-${char.toLowerCase()}`)}]`).forEach(input => input.oninput = () => { slides[Number(input.dataset[attribute])][property] = input.value; });
  list.querySelectorAll('[data-slide-file]').forEach(input => input.onchange = () => {
    const file = input.files?.[0]; if (!file) return;
    try {
      validateImage(file);
      const slide = slides[Number(input.dataset.slideFile)]; if (slide.preview) URL.revokeObjectURL(slide.preview);
      slide.file = file; slide.preview = URL.createObjectURL(file); bindSlides();
    } catch (error) { input.value = ''; toast(error.message, true); }
  });
  const move = (index, target) => { if (target < 0 || target >= slides.length) return; [slides[index], slides[target]] = [slides[target], slides[index]]; bindSlides(); };
  list.querySelectorAll('[data-slide-up]').forEach(button => button.onclick = () => move(Number(button.dataset.slideUp), Number(button.dataset.slideUp) - 1));
  list.querySelectorAll('[data-slide-down]').forEach(button => button.onclick = () => move(Number(button.dataset.slideDown), Number(button.dataset.slideDown) + 1));
  list.querySelectorAll('[data-slide-del]').forEach(button => button.onclick = () => { const removed = slides.splice(Number(button.dataset.slideDel), 1)[0]; if (removed.preview) URL.revokeObjectURL(removed.preview); bindSlides(); });
}
function bindSite() {
  const file = key => document.querySelector(`[data-file="${key}"]`)?.files?.[0];
  const url = key => safeAssetUrl(document.querySelector(`[data-url="${key}"]`)?.value || '');
  $('#save-ticker').onclick = event => guarded(event.currentTarget, async () => {
    const text = $('#ticker-text').value.trim();
    if ($('#ticker-enabled').checked && !text) throw new Error('Add an announcement message or turn the announcement off.');
    await saveSetting('announcement', { text, speed: $('#ticker-speed').value, enabled: $('#ticker-enabled').checked });
  }, 'Announcement saved.');
  $('#save-hero').onclick = event => guarded(event.currentTarget, async () => {
    const image = file('hero') ? await uploadSite(file('hero')) : url('hero');
    const video = file('hero-video') ? await uploadSite(file('hero-video')) : url('hero-video');
    if (!image && !video) throw new Error('Choose a photograph or video, paste a link, or select Use default.');
    await saveSetting('hero', { image_url: image || null, video_url: video || null, bg_type: video ? 'video' : 'image' });
  }, 'Homepage background saved.', true);
  $('#save-cats').onclick = event => guarded(event.currentTarget, async () => {
    const next = { ...(site.categories || {}) };
    for (const [key] of SITE_CATS) next[key] = file(key) ? await uploadSite(file(key)) : url(key) || null;
    await saveSetting('categories', next);
  }, 'Collection photographs saved.', true);
  document.querySelectorAll('[data-clear]').forEach(button => button.onclick = () => guarded(button, async () => {
    const key = button.dataset.clear;
    await saveSetting(key === 'hero' ? 'hero' : 'categories', key === 'hero' ? {} : { ...(site.categories || {}), [key]: null });
  }, 'Default photograph restored.', true));
  $('#add-slide').onclick = () => { slides.push({ image_url: '', title: '', caption: '' }); bindSlides(); };
  $('#save-slides').onclick = event => guarded(event.currentTarget, async () => {
    const output = [];
    for (const [index, slide] of slides.entries()) {
      const image = slide.file ? await uploadSite(slide.file) : safeAssetUrl(slide.image_url);
      if (!image) throw new Error(`Choose a photograph for slide ${index + 1}, or remove the empty slide.`);
      output.push({ image_url: image, title: (slide.title || '').trim(), caption: (slide.caption || '').trim() });
    }
    await saveSetting('slideshow', { slides: output });
  }, 'Your slideshow is saved.', true);
  $('#save-feat').onclick = event => guarded(event.currentTarget, async () => {
    const ids = [...new Set([...document.querySelectorAll('[data-feat]')].map(select => select.value).filter(Boolean))];
    await saveSetting('featured', { ids });
  }, 'Homepage favourites saved.');
  bindSlides();
}

async function refresh() { await fetchData(); await loadSite(); renderView(); }
async function init() {
  if (!isSupabaseConfigured) return gate();
  try {
    profile = await getCurrentProfile();
    if (!profile) return gate();
    if (profile.role !== 'admin') return gate({ reason: 'This account is a customer account. Please sign in using your administrator email. An administrator must assign admin access in Supabase before this workspace can open.' });
    await fetchData(); await loadSite(); shell(); renderView();
  } catch (error) { gate({ reason: `The dashboard could not connect to your business data. ${friendlyError(error)}` }); }
}
init();
