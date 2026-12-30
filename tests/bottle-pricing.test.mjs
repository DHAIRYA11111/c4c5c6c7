import test from 'node:test';
import assert from 'node:assert/strict';
import {BOTTLE, PACK_OPTIONS, bottlePricing, packLabel, packLandingPath, packPricing, refreshBagPrices} from '../js/product-pricing.js';
import {cartLinePrice, cartPayload, cartQuantityLabel, cartUnitPrice, isValidCartItem} from '../js/cart-quantity.js';
import {cartShipping} from '../js/shipping.js';
import {promoTotals} from '../js/promo-totals.js';
import {matchingProductOrder} from '../js/order-recovery.js';

const product = {id:'oil-1', price_per_kg:4500, original_price_per_kg:5000};
const bottles = litres => ({...product, quantity_unit:BOTTLE, litres});
const bulk = litres => ({...product, quantity_unit:'kg', litres});

test('100 ml is the first option, independent of the 500 g and 1 kg weight packs', () => {
  assert.equal(BOTTLE, '100ml');
  assert.deepEqual(PACK_OPTIONS, [BOTTLE, 0.5, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  assert.equal(packLabel(BOTTLE), '100 ml');
  assert.equal(packLandingPath('/oil.html', BOTTLE), '/oil.html?pack=100ml');
  assert.deepEqual(packPricing(4500, BOTTLE), {base:450, gst:81, total:531});
  assert.deepEqual(packPricing(4500, 0.5), {base:2250, gst:405, total:2655});
  assert.deepEqual(packPricing(4500, 1), {base:4500, gst:810, total:5310});
  assert.equal(packPricing(4500, BOTTLE).total + cartShipping([bottles(1)]), 611);
});

test('round each bottle to paise first, then charge GST on the full line', () => {
  assert.equal(bottlePricing('1234.54').base, 123.45);
  assert.equal(bottlePricing('1234.55').base, 123.46);
  assert.deepEqual(bottlePricing('1234.56',3), {base:370.38, gst:66.67, total:437.05});
  const line = {...bottles(3), price_per_kg:'1234.56'};
  assert.equal(cartUnitPrice(line), 123.46);
  assert.equal(cartLinePrice(line), 370.38);
  assert.equal(promoTotals(cartLinePrice(line)).total, 437.05);
});

test('restored bags retain valid bottle counts and legacy weights only', () => {
  for (const count of [1, 1000]) {
    assert.equal(isValidCartItem(bottles(count)), true);
    assert.equal(bottlePricing(4500, count).base, 450 * count);
  }
  for (const count of [-1, 0, 0.5, 1.1, 1001, Infinity, NaN, null, '']) {
    assert.throws(() => bottlePricing(4500,count), RangeError);
    assert.equal(isValidCartItem(bottles(count)), false);
  }
  assert.equal(isValidCartItem({...product, litres:0.5}), true);
  assert.equal(isValidCartItem({...product, litres:10, quantity_unit:'ml'}), false);
  assert.equal(isValidCartItem({...product, litres:1, quantity_unit:'10ml'}), false);
  assert.equal(isValidCartItem({...bottles(1), price_per_kg:0}), false);
  assert.equal(isValidCartItem(null), false);
});

test('same SKU can have bottle and weight lines without conflating their payloads or totals', () => {
  const cart = [bottles(2), bulk(0.5)];
  assert.deepEqual(cart.map(cartPayload), [
    {id:'oil-1', litres:2, quantity_unit:'100ml'},
    {id:'oil-1', litres:0.5, quantity_unit:'kg'}
  ]);
  assert.deepEqual(cart.map(cartQuantityLabel), ['2 × 100 ml','500 g']);
  const subtotal=cart.reduce((sum,line)=>sum+cartLinePrice(line),0);
  const shipping=cartShipping(cart);
  assert.equal(shipping, 330);
  assert.deepEqual(promoTotals(subtotal,false,shipping), {subtotal:3150, discount:0, gst:567, total:4047});
  assert.deepEqual(promoTotals(subtotal,true,shipping), {subtotal:3150, discount:157.5, gst:538.65, total:3861.15});
});

test('shipping counts each bottle once and combines the weight of bulk lines only', () => {
  const volumes=[bottles(2), {...bottles(1), id:'oil-2'}];
  const weights=[bulk(0.5), {id:'oil-2', litres:0.5}];
  assert.equal(cartShipping([]), 0);
  assert.equal(cartShipping(volumes), 240);
  assert.equal(cartShipping(weights), 320);
  assert.equal(cartShipping([...volumes,...weights]), 560);
  assert.equal(cartShipping([bulk(0.11),bottles(1)]), 160);
});

test('refreshing a discounted rate reprices both units without changing quantities', () => {
  const cart=[bottles(2),bulk(0.5)];
  const updated=[{...product, price_per_kg:3600, original_price_per_kg:4000}];
  assert.equal(refreshBagPrices(cart,updated), true);
  assert.deepEqual(cart.map(cartLinePrice), [720,1800]);
  assert.deepEqual(cart.map(cartUnitPrice), [360,3600]);
  assert.equal(refreshBagPrices(cart,updated), false);
});

test('retry reuses the same unpaid mixed order only for matching units, rates, shipping and counts', () => {
  const details={name:'Test',email:'test@example.invalid',phone:'',address:{city:'Test'}};
  const order={
    id:'pending',customer_name:details.name,customer_email:details.email,customer_phone:details.phone,
    shipping_address:details.address,shipping_amount:330,
    order_items:[
      {product_id:'oil-1',quantity_litres:0.5,quantity_unit:'kg',unit_price:4500},
      {product_id:'oil-1',quantity_litres:2,quantity_unit:'100ml',unit_price:450}
    ]
  };
  const cart=[bottles(2),bulk(0.5)];
  const retry = changes => matchingProductOrder([{...order,...changes}],cart,details);
  assert.equal(retry({}).id, 'pending');
  for (const change of [{quantity_unit:'kg'}, {quantity_unit:'ml'}, {quantity_litres:3}, {unit_price:4500}]) {
    assert.equal(retry({order_items:[order.order_items[0],{...order.order_items[1],...change}]}), null);
  }
  assert.equal(retry({shipping_amount:170}), null);
  assert.equal(retry({discount_code:'other'}), null);
  assert.equal(matchingProductOrder([order],[bulk(0.5)],details), null);
});
