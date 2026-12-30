import {CHRISTMAS_KIT} from '../js/christmas-kit-model.js';
import {SAMPLE_PRICE} from '../js/sample-box-model.js';
import {BASE_SHIPPING, BOTTLE_SHIPPING, shippingCharge} from '../js/shipping.js';

const rupees = amount => '₹' + amount.toLocaleString('en-IN');

export default {
  slug: 'guide-candle-fragrance-oil-pack-sizes',
  title: 'Candle fragrance oil sizes in India from 10 ml samples to 10 kg',
  shortTitle: 'Which candle fragrance oil pack should you buy?',
  category: 'Wholesale buying',
  readTime: '3 min read',
  published: '2026-12-11',
  updated: '2026-12-30',
  description: 'Compare 10 ml samples, a festive kit, single 100 ml candle fragrance oils and 500 g to 10 kg packs. See delivery costs and plan your next order in India.',
  image: '/assets/sample-discovery-v2.webp',
  imageAlt: 'Shiv Prem Agencies candle fragrance Discovery Box',
  intro: 'If you are choosing scents for a market stall, seven small bottles let you explore seven ideas. A repeat order for one popular candle calls for a different purchase. Start with how much you need of each individual oil.',
  sections: [
    {
      id: 'choose-seven-samples',
      title: 'Choose seven 10 ml samples when the scent is still open',
      html: `<p>Suppose a shop asks you to propose one floral candle and one after-dinner scent. You could use three places in the <a href="/sample-box.html">build-your-own candle fragrance Discovery Box</a> for floral candidates, then use the other four for coffee, vanilla or spice directions. Choose seven different oils. Each comes in a 10 ml bottle, giving you 70 ml across the box and 10 ml to work with for any one idea.</p>
<p>The box costs ${rupees(SAMPLE_PRICE)} including GST. Delivery within India is ${rupees(BASE_SHIPPING)}, bringing the order to <strong>${rupees(SAMPLE_PRICE + BASE_SHIPPING)}</strong>. This suits a project where the biggest decision is which scent to develop.</p>`
    },
    {
      id: 'choose-five-festive-oils',
      title: 'Choose five 50 ml bottles for a festive range',
      html: `<p>If your shortlist already includes Pumpkin Spice, Gingerbread, Coffee, Cherry Blossom and Vanilla, the <a href="/christmas-candle-fragrance-kit.html">Christmas candle fragrance oil kit</a> supplies 50 ml of each. The fixed selection costs ${rupees(CHRISTMAS_KIT.price)} including GST, plus ${rupees(CHRISTMAS_KIT.shipping)} delivery within India. The delivered total is <strong>${rupees(CHRISTMAS_KIT.price + CHRISTMAS_KIT.shipping)}</strong>.</p>
<p>For a workshop comparing Gingerbread and Vanilla across two jar designs, the larger bottles give you more of each to work with. Before buying, decide what you will do with the other three scents. Even if your entire workshop uses Gingerbread, only 50 ml of the kit’s 250 ml is Gingerbread.</p>`
    },
    {
      id: 'one-100ml-bottle',
      title: 'Choose 100 ml for another trial of one scent',
      html: `<p>If Coffee was the favourite in your sample box, you can order <a href="/fragrance-c-042-coffee.html#buy">Coffee C-042 in a 100 ml bottle</a> for the next round. Check that the code matches the sample label. Keep a record of the new batch so you can compare the two pours.</p>
<p>Delivery within India adds ₹${BOTTLE_SHIPPING} for one 100 ml bottle or ₹${2 * BOTTLE_SHIPPING} for two. If you buy a 500 g pack in the same order, add its weight-based delivery charge. <a href="/wholesale-fragrance-oils.html#pack-price-heading">Compare prices with GST and delivery</a> for your shortlist.</p>`
    },
    {
      id: 'buy-one-oil-in-bulk',
      title: 'Move to bulk when you know the oil and the order size',
      html: `<p>Once a customer has approved a candle, look up its oil by name and product code in the <a href="/candle-fragrances.html">candle fragrance oil catalogue</a>. Select 500 g or a whole-kilogram pack from 1 to 10 kg. The base rate is per kilogram and varies by fragrance. Allow for 18% GST plus delivery. For a single 500 g pack delivery is ${rupees(shippingCharge(500))}, and for 1 kg it is ${rupees(shippingCharge(1000))}. Multiple bulk packs ship by combined weight under the <a href="/shipping-delivery.html">India shipping policy</a>.</p>
<p>For example, if your batch sheet calls for 610 g of Coffee and you have 160 g of usable Coffee left, the shortfall is 450 g. A 500 g pack covers it with 50 g remaining. Run that calculation separately for each fragrance. Surplus Vanilla cannot fill a Coffee order. If that size works for your batch, <a href="/500g-candle-fragrance-oils.html">compare 500 g candle fragrance oils by delivered price</a>.</p>`
    },
    {
      id: 'compare-volume-and-weight',
      title: 'Weigh the oil you have before ordering by the kilogram',
      html: `<p>Samples and 100 ml bottles are labelled in millilitres and bulk packs in grams or kilograms. A half-full 50 ml bottle does not tell you how many grams remain. Weigh the usable oil in a tared container before deducting it from your batch requirement. The <a href="/guide-bulk-candle-fragrance-order.html">bulk fragrance ordering guide</a> walks through allowances for planned test pours, transfer losses and the delivered oil cost per candle.</p>`
    }
  ],
  takeaway: 'Write the required amount beside each fragrance code before comparing pack prices. It makes clear which oils still need sampling and which are ready to reorder.'
};
