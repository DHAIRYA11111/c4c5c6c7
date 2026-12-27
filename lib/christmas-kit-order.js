import {createHash} from 'node:crypto';
import {CHRISTMAS_KIT as kit, kitSubtotal, kitGst, kitTotal} from '../js/christmas-kit-model.js';

const fields = 'id,user_id,order_number,customer_name,customer_email,customer_phone,shipping_address,gst_amount,shipping_amount,total_amount,payment_status,status';
const requestIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

class CheckoutError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

function deliveryDetails(input) {
  function field(name, minLength, maxLength, pattern) {
    const value = typeof input?.[name] === 'string' ? input[name].trim() : '';
    if (value.length < minLength || value.length > maxLength || (pattern && !pattern.test(value))) {
      throw new CheckoutError(400, 'Please check the delivery ' + name + '.');
    }
    return value;
  }
  return {
    customer_name: field('name', 2, 120),
    customer_email: field('email', 3, 254, /^[^\s@]+@[^\s@]+\.[^\s@]+$/),
    customer_phone: field('phone', 7, 20, /^(?=(?:\D*\d){7,15}\D*$)\+?[\d() -]+$/),
    shipping_address: {
      address: field('address', 5, 400),
      city: field('city', 2, 100),
      pin: field('pin', 6, 6, /^[1-9]\d{5}$/)
    }
  };
}

function orderIdentity(userId, requestId) {
  const hex = createHash('sha256').update('christmas-kit/' + userId + '/' + requestId.toLowerCase()).digest('hex');
  return hex.slice(0,8) + '-' + hex.slice(8,12) + '-5' + hex.slice(13,16) + '-8' + hex.slice(17,20) + '-' + hex.slice(20,32);
}

async function loadOrder(db, id, userId) {
  const {data,error} = await db.from('orders').select(fields).eq('id',id).eq('user_id',userId).maybeSingle();
  if (error) throw error;
  return data;
}

async function saveKitOrder(db, id, userId, delivery) {
  const {data: stock, error} = await db.from('products').select('id,sku,name,active,category')
    .in('sku',kit.contents.map(p => p.sku)).eq('active',true).eq('category','candle');
  if (error) throw error;
  const selections = kit.contents.map(product => {
    const match = stock.find(p => p.sku === product.sku && p.name === product.name && p.active && p.category === 'candle');
    if (!match) throw new CheckoutError(409, 'The complete Christmas kit is currently unavailable. Please contact Shiv Prem Agencies.');
    return {id:match.id, sku:match.sku, name:match.name, volume_ml:kit.volumeMl};
  });
  const line = {
    id, order_id:id, product_id:null, product_name:kit.name, category:'Christmas fragrance kit',
    unit_price:kitSubtotal, quantity_litres:1, quantity_unit:'box', line_total:kitSubtotal, sample_selections:selections
  };
  // Write the complete packing manifest with the order atomically. The existing
  // admin also reads this copy if projecting the standard order_items row is interrupted.
  const header = {
    id, user_id:userId, ...delivery, order_number:'SPA-XM-' + id.replaceAll('-',''),
    shipping_address:{...delivery.shipping_address, kit_item:line},
    subtotal:kitSubtotal, gst_amount:kitGst, shipping_amount:kit.shipping, total_amount:kitTotal, currency:'INR'
  };
  const inserted = await db.from('orders').insert(header).select(fields).single();
  if (!inserted.error) return inserted.data;
  if (inserted.error.code !== '23505') throw inserted.error;
  const existing = await loadOrder(db,id,userId);
  if (!existing) throw inserted.error;
  return existing;
}

export async function prepareChristmasKit({requestId, customer, token}, db) {
  try {
    if (typeof requestId !== 'string' || !requestIdPattern.test(requestId)) throw new CheckoutError(400, 'A valid checkout reference is required.');
    if (!token) throw new CheckoutError(401, 'Please reopen checkout to start a session.');
    const delivery = deliveryDetails(customer);
    const {data, error} = await db.auth.getUser(token);
    if (error || !data?.user) throw new CheckoutError(401, 'Your checkout session has expired. Please try again.');
    const userId = data.user.id;
    const id = orderIdentity(userId,requestId);
    const existing = await loadOrder(db,id,userId);
    const order = existing || await saveKitOrder(db,id,userId,delivery);
    const address = order.shipping_address;
    if (order.customer_name !== delivery.customer_name || order.customer_email !== delivery.customer_email ||
      order.customer_phone !== delivery.customer_phone || Object.keys(delivery.shipping_address).some(k => address[k] !== delivery.shipping_address[k])) {
      throw new CheckoutError(409, 'Those delivery details belong to a different checkout. Please start a new checkout.');
    }
    if (order.payment_status !== 'paid' && order.status !== 'pending_payment') throw new CheckoutError(409, 'This order is closed. Please start a new checkout.');
    if (!address.kit_item || Number(order.total_amount) !== kitTotal) throw new CheckoutError(409, 'The saved kit order could not be verified. Please contact Shiv Prem Agencies.');
    const {error:lineError} = await db.from('order_items').upsert(address.kit_item,{onConflict:'id',ignoreDuplicates:true});
    if (lineError) throw lineError;
    const {order_number,total_amount,gst_amount,shipping_amount,payment_status} = order;
    return {status:200, body:{id,order_number,total_amount,gst_amount,shipping_amount,payment_status}};
  } catch (error) {
    return {status:error instanceof CheckoutError ? error.status : 503,body:{error:error instanceof CheckoutError ? error.message : 'Could not prepare the kit order. Please retry with the same details.'}};
  }
}
