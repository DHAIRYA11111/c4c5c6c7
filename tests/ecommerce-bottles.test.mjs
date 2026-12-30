import test from 'node:test';
import assert from 'node:assert/strict';
import {cartItems,cartValue,ecommerceItem,purchasePayload} from '../js/ecommerce-model.js';

const product = {sku:'C-039', name:'Vanilla', category:'candle', price_per_kg:1800};

test('analytics represent multiple bottles as one variant with an ex-GST unit price and a true count',()=>{
 const items=cartItems([{...product,litres:'3',quantity_unit:'100ml'}, {...product,litres:.5,quantity_unit:'kg'}]);
 assert.deepEqual(items.map(item=>[item.item_id,item.item_variant,item.price,item.quantity]),[
   ['C-039','100 ml',180,3],['C-039','500 g',900,1]
 ]);
 assert.equal(cartValue(items),1440);
 const purchase=purchasePayload({id:'sample-order',total_amount:2109.20,gst_amount:259.20,shipping_amount:410},items);
 assert.equal(purchase.value,1440);
 assert.equal(purchase.transaction_id,'sample-order');
 assert.deepEqual(purchase.items,items);
});

test('100 ml pricing rounds each bottle first and keeps historical packs distinct',()=>{
 const item=ecommerceItem({...product,price_per_kg:1234.56},3,'100ml');
 assert.equal(item.price,123.46);
 assert.equal(cartValue([item]),370.38);
 assert.equal(ecommerceItem(product,5).item_variant,'5 kg');
 const [old]=cartItems([{...product, price_10ml:21, quantity_unit:'ml', litres:20}]);
 assert.deepEqual([old.item_variant,old.price,old.quantity],['10 ml',21,2]);
});
