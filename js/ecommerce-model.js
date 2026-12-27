import {packLabel} from './product-pricing.js';
import {cartLinePrice} from './cart-quantity.js';
export function ecommerceItem(product, kg = 1) {
 return {item_id:String(product.sku || product.id),item_name:String(product.name || ''),item_brand:'Shiv Prem Agencies',item_category:product.category || 'fragrance',item_variant:packLabel(kg),price:cartLinePrice({...product,litres:kg,quantity_unit:'kg'}),quantity:1};
}
export const cartItems = cart => cart.map(p=>ecommerceItem(p, Number(p.litres)));
export function purchasePayload(order, items) {
 const total=Number(order.total_amount), tax=Number(order.gst_amount), shipping=Number(order.shipping_amount || 0);
 if (!order.id || !Number.isFinite(total) || !Number.isFinite(tax)) return null;
 const value=Math.round((total-tax-shipping)*100)/100;
 const before=items.reduce((sum,p)=>sum+p.price*p.quantity,0), ratio=before>0?value/before:1;
 return {transaction_id:String(order.id),currency:'INR',value,tax,shipping,items:items.map(p=>({...p,price:Math.round(p.price*ratio*100)/100}))};
}
