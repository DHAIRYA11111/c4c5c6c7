import {BOTTLE, packLabel} from './product-pricing.js';
import {cartLinePrice, cartUnitPrice, isTenMl} from './cart-quantity.js';

export function ecommerceItem(product, amount = 1, unit = 'kg') {
 const line = {...product, litres:Number(amount), quantity_unit:unit};
 const item = {item_id:String(product.sku || product.id), item_name:String(product.name || ''),
  item_brand:'Shiv Prem Agencies', item_category:product.category || 'fragrance'};
 // GA4 price is the price of one unit. A kilogram pack remains one purchase item.
 if (unit === BOTTLE) return {...item,item_variant:packLabel(BOTTLE),price:cartUnitPrice(line),quantity:line.litres};
 if (isTenMl(line)) return {...item,item_variant:'10 ml',price:cartUnitPrice(line),quantity:line.litres / 10};
 return {...item,item_variant:packLabel(line.litres),price:cartLinePrice(line),quantity:1};
}
export const cartItems = cart => cart.map(p=>ecommerceItem(p, p.litres, p.quantity_unit));
export const cartValue = items => Math.round(items.reduce((sum,p)=>sum+p.price*p.quantity,0)*100)/100;

export function purchasePayload(order, items) {
 const total=Number(order.total_amount), tax=Number(order.gst_amount), shipping=Number(order.shipping_amount || 0);
 if (!order.id || !Number.isFinite(total) || !Number.isFinite(tax)) return null;
 const value=Math.round((total-tax-shipping)*100)/100;
 const before=items.reduce((sum,p)=>sum+p.price*p.quantity,0), ratio=before>0?value/before:1;
 return {transaction_id:String(order.id),currency:'INR',value,tax,shipping,items:items.map(p=>({...p,price:Math.round(p.price*ratio*100)/100}))};
}
