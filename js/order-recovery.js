import {promoTotals,normalisePromoCode} from './promo-totals.js';
import {sampleTotals} from './sample-box-model.js';
import {cartShipping,BASE_SHIPPING} from './shipping.js';
import { tenMlPrice } from './cart-quantity.js';
// Only reuse a recent, unpaid order when every order and delivery detail matches.
export function matchingSampleOrder(orders, ids, orderData) {
  const wanted = [...ids].map(String).sort().join('|');
  const sameAddress = (a, b) => ['address','city','pin','notes'].every(key => String(a?.[key] || '').trim() === String(b?.[key] || '').trim());
  return (orders || []).find(order => Number(order.total_amount) === promoTotals(sampleTotals().subtotal,!!orderData.promo_code,BASE_SHIPPING).total && normalisePromoCode(order.discount_code) === normalisePromoCode(orderData.promo_code) && order.customer_name === orderData.name && order.customer_email === orderData.email && order.customer_phone === orderData.phone && sameAddress(order.shipping_address, orderData.address) && order.order_items?.some(item => item.quantity_unit === 'box' && Array.isArray(item.sample_selections) && item.sample_selections.length === 7 && item.sample_selections.map(sample => String(sample.id)).sort().join('|') === wanted)) || null;
}

export function matchingProductOrder(orders, items, orderData) {
  const addressMatches = (a,b) => ['address','city','pin','notes'].every(key => String(a?.[key] || '').trim() === String(b?.[key] || '').trim());
  const key = (id, quantity, price, unit) => `${id}|${Number(quantity).toFixed(2)}|${Number(price).toFixed(2)}|${unit || 'kg'}`;
  const desired = items.map(item => key(item.id, item.litres, item.quantity_unit === 'ml' ? tenMlPrice(item) : item.price_per_kg, item.quantity_unit)).sort().join(';');
  return (orders || []).find(order => Number(order.shipping_amount) === cartShipping(items) && normalisePromoCode(order.discount_code) === normalisePromoCode(orderData.promo_code) && order.customer_name === orderData.name && order.customer_email === orderData.email && order.customer_phone === orderData.phone && addressMatches(order.shipping_address,orderData.address) && Array.isArray(order.order_items) && order.order_items.length === items.length && order.order_items.map(item => key(item.product_id,item.quantity_litres,item.unit_price,item.quantity_unit)).sort().join(';') === desired) || null;
}

export async function recoverProductOrder(supabase, userId, items, orderData) {
  const {data,error} = await supabase.from('orders').select('id,order_number,total_amount,shipping_amount,discount_code,discount_amount,customer_name,customer_email,customer_phone,shipping_address,order_items(product_id,quantity_litres,quantity_unit,unit_price)').eq('user_id',userId).eq('status','pending_payment').eq('payment_status','unpaid').gte('created_at',new Date(Date.now()-24*60*60*1000).toISOString()).order('created_at',{ascending:false}).limit(30);
  if (error) throw error;
  return matchingProductOrder(data,items,orderData);
}
