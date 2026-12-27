import {paymentRequest} from './payment-session.js';
import {trackEcommerce, trackPurchase} from './ecommerce.js';
import {CHRISTMAS_KIT as kit,kitSubtotal,kitGst,kitTotal} from './christmas-kit-model.js';

const mount = document.querySelector('#christmas-kit-checkout');
const format = value => '₹' + value.toLocaleString('en-IN');
const analyticsItem = {item_id:kit.sku,item_name:kit.name,item_brand:'Shiv Prem Agencies',item_category:'sample box',price:kitSubtotal,quantity:1};
const sessionKey = 'spa_christmas_kit_checkout_v1';
let currentAttempt;

async function checkoutReference(userId, customer) {
  const digest = await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify([userId,customer,kitTotal])));
  const signature = Array.from(new Uint8Array(digest),byte => byte.toString(16).padStart(2,'0')).join('');
  if (!currentAttempt) {
    try { currentAttempt = JSON.parse(sessionStorage.getItem(sessionKey)); } catch { /* in-memory retry still works */ }
  }
  if (currentAttempt?.signature !== signature) {
    currentAttempt = {signature,id:crypto.randomUUID()};
    try { sessionStorage.setItem(sessionKey,JSON.stringify(currentAttempt)); } catch { /* private browsing */ }
  }
  return currentAttempt.id;
}

function mountCheckout() {
  const dialog = document.createElement('dialog');
  dialog.className = 'sample-dialog sample-delivery-dialog christmas-kit-dialog';
  dialog.setAttribute('aria-labelledby','christmas-kit-delivery-title');
  dialog.innerHTML = `<button class="sample-dialog-close" type="button" aria-label="Close checkout">×</button>
    <h2 id="christmas-kit-delivery-title">Christmas kit delivery</h2>
    <p>One fixed kit with five 50 ml candle fragrance oils.</p>
    <form class="sample-address-form form-grid">
      <label>Full name<input name="name" autocomplete="name" minlength="2" maxlength="120" required></label>
      <label>Phone number<input name="phone" type="tel" autocomplete="tel" minlength="7" maxlength="20" required></label>
      <label class="wide">Email address<input name="email" type="email" autocomplete="email" maxlength="254" required></label>
      <label class="wide">Street address<input name="address" autocomplete="street-address" minlength="5" maxlength="400" required></label>
      <label>City<input name="city" autocomplete="address-level2" minlength="2" maxlength="100" required></label>
      <label>PIN code<input name="pin" autocomplete="postal-code" inputmode="numeric" pattern="[1-9][0-9]{5}" maxlength="6" required></label>
      <div class="sample-checkout-total wide"><div><span>Order total</span><b>${format(kitTotal)}</b></div>
      <small>${format(kit.price)} including ${format(kitGst)} GST, plus ${format(kit.shipping)} delivery in India.</small></div>
      <p class="checkout-policy-note wide">Review our <a href="/terms-conditions.html">terms</a>, <a href="/returns-refunds.html">returns policy</a> and <a href="/privacy.html">privacy notes</a> before placing your order.</p>
      <p class="sample-status wide" role="status"></p>
      <button class="button primary wide" type="submit">Continue to secure payment</button>
    </form>`;
  mount.append(dialog);
  const status = dialog.querySelector('[role="status"]');
  const form = dialog.querySelector('form');
  const pay = form.querySelector('[type="submit"]');
  const close = dialog.querySelector('.sample-dialog-close');
  const announce = document.createElement('p');
  announce.setAttribute('role','status');
  mount.append(announce);
  const buyButtons = document.querySelectorAll('[data-christmas-kit-buy]');
  const reset = () => { pay.disabled = false; close.disabled = false; };
  close.addEventListener('click',() => dialog.close());
  dialog.addEventListener('cancel',event => {
    if (pay.disabled) event.preventDefault();
  });
  buyButtons.forEach(button => button.addEventListener('click',() => {
    if (!dialog.open && !pay.disabled) {
      dialog.showModal();
      trackEcommerce('begin_checkout',{currency:'INR',value:kitSubtotal,items:[analyticsItem]});
    }
  }));
  document.querySelectorAll('[data-christmas-kit-shipping]').forEach(el => { el.textContent = format(kit.shipping); });

  form.addEventListener('submit',async event => {
    event.preventDefault();
    if (pay.disabled || !form.reportValidity()) return;
    pay.disabled = true;
    close.disabled = true;
    status.textContent = 'Preparing your kit order…';
    let order;
    function confirmPayment() {
      trackPurchase(order,[analyticsItem]);
      dialog.close();
      form.reset();
      currentAttempt = null;
      try { sessionStorage.removeItem(sessionKey); } catch { /* private browsing */ }
      announce.textContent = 'Payment confirmed for your Christmas kit. Order ' + order.order_number + '.';
      announce.tabIndex = -1;
      announce.focus();
      status.textContent = '';
      reset();
    }
    try {
      const {ensureCheckoutProfile, supabase} = await import('./supabase.js');
      const profile = await ensureCheckoutProfile();
      const customer = Object.fromEntries(Array.from(new FormData(form),([key,value]) => [key,value.trim()]));
      const request_id = await checkoutReference(profile.id,customer);
      const response = await paymentRequest(supabase.auth,fetch,'/api/prepare-christmas-kit',{request_id,customer});
      order = await response.json();
      if (!response.ok || !order.id) throw new Error(order.error || 'Could not prepare the kit. Please try again.');
      if (order.payment_status === 'paid') { confirmPayment(); return; }
      status.textContent = 'Order ' + order.order_number + ' is ready for payment.';
      const {openRazorpayCheckout} = await import('./razorpay.js');
      await openRazorpayCheckout({
        name:customer.name,email:customer.email,phone:customer.phone,
        receipt:order.order_number,amountInRupees:order.total_amount,notes:{order_id:order.id},
        onSuccess:confirmPayment,
        onError:error => { status.textContent = error.message + ' Order ' + order.order_number + '.'; reset(); },
        onDismiss:() => { status.textContent = 'Order ' + order.order_number + ' is saved. You can continue payment here.'; reset(); }
      });
    } catch (error) {
      status.textContent = error.message || 'Checkout is unavailable. Please contact Shiv Prem Agencies.';
      reset();
    }
  });
}

if (mount) mountCheckout();
