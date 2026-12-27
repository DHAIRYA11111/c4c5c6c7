import Razorpay from 'razorpay';
import crypto from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

const ORDER_COLUMNS = 'id,user_id,order_number,total_amount,currency,status,payment_status,razorpay_order_id,razorpay_payment_id';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

class PaymentError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

export function getRazorpayClient() {
  const key_id = process.env.RAZORPAY_KEY_ID;
  const key_secret = process.env.RAZORPAY_KEY_SECRET;
  if (!key_id || !key_secret) throw new PaymentError(503, 'Payments are not configured yet. Please contact Shiv Prem Agencies to place your order.');
  return new Razorpay({ key_id, key_secret });
}

export function getDatabaseClient() {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY;
  if (!url || !secret) throw new PaymentError(503, 'Secure payment verification is not configured yet. Please contact Shiv Prem Agencies to place your order.');
  return createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
}

async function ownedOrder(db, orderId, accessToken) {
  if (!UUID.test(String(orderId || ''))) throw new PaymentError(400, 'A valid saved order is required.');
  if (!accessToken) throw new PaymentError(401, 'Please sign in before making a payment.');
  const { data: auth, error: authError } = await db.auth.getUser(accessToken);
  if (authError && /api.?key/i.test(authError.message || '')) throw new PaymentError(503, 'Payment server authentication is unavailable. Your order is saved; please contact us.');
  if (authError || !auth?.user) throw new PaymentError(401, 'Your session has expired. Please sign in again.');
  const { data: order, error } = await db.from('orders').select(ORDER_COLUMNS).eq('id', orderId).eq('user_id', auth.user.id).maybeSingle();
  if (error) throw new PaymentError(503, 'Your saved order could not be loaded. Please try again.');
  if (!order) throw new PaymentError(404, 'This order could not be found in your account.');
  return order;
}

function amountInPaise(order) {
  const amount = Math.round(Number(order.total_amount) * 100);
  if (!Number.isSafeInteger(amount) || amount < 100 || order.currency !== 'INR') throw new PaymentError(400, 'This order has an invalid total or currency. Please contact us.');
  return amount;
}

function failure(error) {
  if (error instanceof PaymentError) return { status: error.status, body: { success: false, error: error.message } };
  console.error('Payment request failed:', error?.statusCode || error?.code || 'gateway_error');
  return { status: 502, body: { success: false, error: 'The payment service is temporarily unavailable. Your order is saved; please try again.' } };
}

// Prices and ownership are always checked against the saved database order.
export async function handleCreateOrder({ order_id, notes = {}, activity, accessToken } = {}, dependencies = {}) {
  try {
    const db = dependencies.database || getDatabaseClient();
    const order = await ownedOrder(db, order_id, accessToken);
    if (order.payment_status === 'paid') throw new PaymentError(409, 'This order has already been paid.');
    if (order.status !== 'pending_payment') throw new PaymentError(409, 'This order is not awaiting payment.');
    const gateway = dependencies.gateway || getRazorpayClient();
    const amount = amountInPaise(order);
    let gatewayOrder;
    if (order.razorpay_order_id) gatewayOrder = await gateway.orders.fetch(order.razorpay_order_id);
    else {
      const created = await gateway.orders.create({ amount, currency: 'INR', receipt: order.order_number, notes: { order_id: order.id, order_number: order.order_number } });
      const {data:saved,error} = await db.from('orders').update({razorpay_order_id:created.id}).eq('id',order.id).is('razorpay_order_id',null).select('id').maybeSingle();
      if(error) throw new PaymentError(503,'Could not save your payment reference. Please retry.');
      if(saved) gatewayOrder=created;
      else {
        const {data:current,error:readError}=await db.from('orders').select(ORDER_COLUMNS).eq('id',order.id).maybeSingle();
        if(readError||!current?.razorpay_order_id)throw new PaymentError(503,'Could not load your payment reference. Please retry.');
        gatewayOrder=await gateway.orders.fetch(current.razorpay_order_id);
      }
    }
    if(Number(gatewayOrder.amount)!==amount||gatewayOrder.currency!=='INR')throw new PaymentError(400,'Payment reference does not match the saved order.');
    // Only the authenticated owner can link this order. Reports read its current payment status.
    if (activity && UUID.test(String(activity.visit))) {
      try {
        const page = ['/candle-fragrances.html','/agarbatti-fragrances.html','/essential-oils.html','/fragrance-oils.html','/sample-box.html','/all-products.html'].includes(activity.page) ? activity.page : '/';
        await db.from('store_activity').upsert({id: crypto.randomUUID(), visit:activity.visit, step:501,
          kind:'payment_link', page, order_id:order.id}, {onConflict:'order_id',ignoreDuplicates:true})
          .abortSignal(AbortSignal.timeout(1200));
      } catch { /* Reporting availability must never block payment. */ }
    }
    return {status:200,body:{order_id:gatewayOrder.id,amount,currency:'INR',key_id:process.env.RAZORPAY_KEY_ID}};
  } catch(error){return failure(error);}
}

export async function handleVerifyPayment({order_id,accessToken,razorpay_order_id,razorpay_payment_id,razorpay_signature}={},dependencies={}) {
  try {
    const db=dependencies.database||getDatabaseClient();
    const order=await ownedOrder(db,order_id,accessToken);
    if(!razorpay_order_id||!razorpay_payment_id||!razorpay_signature||order.razorpay_order_id!==razorpay_order_id)throw new PaymentError(400,'Payment reference does not match your saved order.');
    const secret=process.env.RAZORPAY_KEY_SECRET;
    if(!secret)throw new PaymentError(503,'Payment verification is not configured. Please contact us before paying again.');
    const expected=crypto.createHmac('sha256',secret).update(`${razorpay_order_id}|${razorpay_payment_id}`).digest('hex');
    const received=Buffer.from(String(razorpay_signature));
    if(received.length!==expected.length||!crypto.timingSafeEqual(Buffer.from(expected),received))throw new PaymentError(400,'Payment signature verification failed.');
    const gateway=dependencies.gateway||getRazorpayClient();
    const payment=await gateway.payments.fetch(razorpay_payment_id);
    if(payment.order_id!==order.razorpay_order_id||Number(payment.amount)!==amountInPaise(order)||payment.currency!==order.currency)throw new PaymentError(400,'Payment does not match the saved order.');
    if(payment.status!=='captured'||Number(payment.amount_refunded||0)>0||order.payment_status==='refunded')throw new PaymentError(409,'Payment is awaiting capture or has been refunded. Please contact us before paying again.');
    if(order.payment_status==='paid'){
      if(order.razorpay_payment_id!==razorpay_payment_id)throw new PaymentError(409,'A different payment is already recorded for this order.');
      return {status:200,body:{success:true}};
    }
    const nextStatus=order.status==='pending_payment'?'paid':order.status;
    const {data:saved,error}=await db.from('orders').update({payment_status:'paid',status:nextStatus,razorpay_payment_id}).eq('id',order.id).eq('razorpay_order_id',razorpay_order_id).eq('status',order.status).in('payment_status',['unpaid','failed']).select('id').maybeSingle();
    if(error)throw new PaymentError(503,'Payment was captured but confirmation could not be saved. Please contact us before paying again.');
    if(!saved){
      const {data:current,error:reloadError}=await db.from('orders').select('payment_status,razorpay_payment_id').eq('id',order.id).maybeSingle();
      if(reloadError||current?.payment_status!=='paid'||current.razorpay_payment_id!==razorpay_payment_id)throw new PaymentError(503,'Order changed while saving payment. Please contact us before paying again.');
    }
    return {status:200,body:{success:true}};
  }catch(error){return failure(error);}
}

// Razorpay sends this signed callback independently of the browser. It also
// confirms payment if a customer closes their tab immediately after paying.
export async function handlePaymentWebhook({ rawBody, signature } = {}, dependencies = {}) {
  try {
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
    if (!secret) throw new PaymentError(503, 'Payment notifications are not configured.');
    if (!Buffer.isBuffer(rawBody) || rawBody.length > 1048576 || !/^[a-f0-9]{64}$/i.test(String(signature || ''))) throw new PaymentError(400, 'Invalid webhook request.');
    const expected = crypto.createHmac('sha256', secret).update(rawBody).digest();
    const received = Buffer.from(signature, 'hex');
    if (received.length !== expected.length || !crypto.timingSafeEqual(expected, received)) throw new PaymentError(400, 'Invalid webhook signature.');
    let event;
    try { event = JSON.parse(rawBody.toString('utf8')); } catch { throw new PaymentError(400, 'Invalid webhook body.'); }
    if (event.event !== 'payment.captured') return { status: 200, body: { received: true, ignored: true } };
    const entity = event.payload?.payment?.entity;
    if (!entity?.order_id || !entity?.id || entity.status !== 'captured') throw new PaymentError(400, 'Incomplete captured payment event.');
    const db = dependencies.database || getDatabaseClient();
    const { data: order, error } = await db.from('orders').select(ORDER_COLUMNS).eq('razorpay_order_id', entity.order_id).maybeSingle();
    if (error) throw new PaymentError(503, 'Payment notification could not be saved.');
    // A shared merchant account can receive events for other websites too.
    if (!order) return { status: 200, body: { received: true, ignored: true } };
    const gateway = dependencies.gateway || getRazorpayClient();
    const payment = await gateway.payments.fetch(entity.id);
    if (payment.order_id !== order.razorpay_order_id || Number(payment.amount) !== amountInPaise(order) || payment.currency !== order.currency) throw new PaymentError(400, 'Payment notification does not match the saved order.');
    // Fetch current status so a delayed captured event cannot overwrite a refund.
    if (payment.status !== 'captured' || Number(payment.amount_refunded || 0) > 0 || order.payment_status === 'refunded') return { status: 200, body: { received: true, ignored: true } };
    if (order.payment_status === 'paid') {
      if (order.razorpay_payment_id !== entity.id) throw new PaymentError(409, 'A different payment is already recorded for this order.');
      return { status: 200, body: { received: true } };
    }
    const nextStatus = order.status === 'pending_payment' ? 'paid' : order.status;
    const { data: saved, error: saveError } = await db.from('orders').update({ payment_status: 'paid', status: nextStatus, razorpay_payment_id: entity.id }).eq('id', order.id).eq('razorpay_order_id', entity.order_id).eq('status', order.status).in('payment_status', ['unpaid', 'failed']).select('id').maybeSingle();
    if (saveError) throw new PaymentError(503, 'Payment notification could not be saved.');
    if (!saved) {
      const { data: current, error: reloadError } = await db.from('orders').select('payment_status,razorpay_payment_id').eq('id', order.id).maybeSingle();
      if (reloadError || current?.payment_status !== 'paid' || current.razorpay_payment_id !== entity.id) throw new PaymentError(503, 'The order changed while saving payment. Please retry the notification.');
    }
    return { status: 200, body: { received: true } };
  } catch (error) { return failure(error); }
}
