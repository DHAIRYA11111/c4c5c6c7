import {paymentVisit} from './store-activity.js';
import { paymentRequest } from './payment-session.js';
import { supabase } from './supabase.js';
import { suspendPaymentDialogs } from './payment-dialogs.js';

/**
 * Razorpay Standard Web Checkout Integration Helper
 */

// Dynamically load Razorpay checkout script if not already loaded
export function loadRazorpayScript() {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      return resolve(true);
    }
    const existingScript = document.querySelector('script[src="https://checkout.razorpay.com/v1/checkout.js"]');
    const script = existingScript || document.createElement('script');
    let settled = false;
    const finish = (success) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      script.removeEventListener('load', onLoad);
      script.removeEventListener('error', onError);
      if (!success) script.remove();
      resolve(success);
    };
    const onLoad = () => finish(Boolean(window.Razorpay));
    const onError = () => finish(false);
    const timeout = setTimeout(onError, 15000);
    script.addEventListener('load', onLoad);
    script.addEventListener('error', onError);
    if (existingScript) {
      return;
    }
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    document.body.appendChild(script);
  });
}

/**
 * Initiate Razorpay checkout flow
 * @param {Object} options
 * @param {number} options.amountInRupees - Order total amount in INR
 * @param {string} [options.receipt] - Receipt / internal order identifier
 * @param {string} [options.name] - Customer name
 * @param {string} [options.email] - Customer email
 * @param {string} [options.phone] - Customer phone
 * @param {Object} [options.notes] - Additional metadata
 * @param {(verifyData: any) => Promise<void> | void} options.onSuccess - Success callback
 * @param {(err: any) => void} options.onError - Error callback
 * @param {() => void} [options.onDismiss] - Modal closed by user callback
 */
export async function openRazorpayCheckout({
  amountInRupees,
  receipt,
  name,
  email,
  phone,
  notes = {},
  onSuccess,
  onError,
  onDismiss
}) {
  const isLoaded = await loadRazorpayScript();
  if (!isLoaded || !window.Razorpay) {
    throw new Error('Could not load Razorpay payment gateway. Please check your internet connection.');
  }

  if (!supabase) throw new Error('Please sign in before making a payment.');
  if (!notes.order_id) throw new Error('Please save your order before making a payment.');
  const orderRes = await paymentRequest(supabase.auth, fetch, '/api/create-order', {
    order_id: notes.order_id, receipt, notes, activity: paymentVisit()
  });

  const orderData = await orderRes.json();
  if (!orderRes.ok || !orderData.order_id) {
    throw new Error(orderData.error || 'Failed to initialize payment order with server.');
  }
  const keyId = orderData.key_id || import.meta.env.VITE_RAZORPAY_KEY_ID;
  if (!keyId) throw new Error('Payments are not configured yet. Please contact Shiv Prem Agencies.');

  // STEP 2: Configure & open Razorpay modal
  let restoreDialogs = () => {};
  let paymentComplete = false;
  let lastPaymentError = null;
  const rzpOptions = {
    key: keyId,
    amount: orderData.amount,
    currency: orderData.currency || 'INR',
    name: 'Shiv Prem Agencies',
    description: receipt ? `Order ${receipt}` : 'Fragrance Wholesale Order',
    image: '/assets/shivprem-logo.webp',
    order_id: orderData.order_id,
    prefill: {
      name: name || '',
      email: email || '',
      contact: phone || ''
    },
    theme: {
      color: '#1a3324'
    },
    handler: async function (response) {
      // Razorpay can dismiss its modal while verification is still in flight.
      // Do not replace a verification result with the generic dismissal message.
      paymentComplete = true;
      try {
        // STEP 3: Verify signature with backend
        const verifyRes = await paymentRequest(supabase.auth, fetch, '/api/verify-payment', {
          order_id: notes.order_id,
          razorpay_order_id: response.razorpay_order_id,
          razorpay_payment_id: response.razorpay_payment_id,
          razorpay_signature: response.razorpay_signature
        });

        const verifyData = await verifyRes.json();
        if (!verifyRes.ok || !verifyData.success) {
          restoreDialogs();
          if (onError) onError(new Error('Your payment may have gone through but confirmation is pending. Please do not pay again; contact us with your order number.'));
          return;
        }

        if (onSuccess) {
          await onSuccess({
            ...verifyData,
            razorpay_payment_id: response.razorpay_payment_id,
            razorpay_order_id: response.razorpay_order_id
          });
        }
      } catch (err) {
        restoreDialogs();
        if (onError) onError(new Error('Your payment may have gone through but confirmation is pending. Please do not pay again; contact us with your order number.'));
      }
    },
    modal: {
      ondismiss: function () {
        if (paymentComplete) return;
        restoreDialogs();
        if (lastPaymentError && onError) onError(lastPaymentError);
        else if (onDismiss) onDismiss();
      }
    }
  };

  const razorpayInstance = new window.Razorpay(rzpOptions);

  razorpayInstance.on('payment.failed', function (response) {
    const errorDesc = response.error?.description || response.error?.reason || 'Payment failed';
    lastPaymentError = new Error(errorDesc);
    if (onError) onError(lastPaymentError);
  });

  restoreDialogs = suspendPaymentDialogs();
  try {
    razorpayInstance.open();
  } catch (error) {
    restoreDialogs();
    throw error;
  }
  return razorpayInstance;
}
