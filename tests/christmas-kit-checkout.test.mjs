import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID, createHmac} from 'node:crypto';
import {CHRISTMAS_KIT as kit} from '../js/christmas-kit-model.js';
import {prepareChristmasKit} from '../lib/christmas-kit-order.js';
import {handleCreateOrder,handlePaymentWebhook} from '../lib/payments.js';

const user = randomUUID();
const customer = {name:'Local Tester', email:'example@example.invalid',phone:'9999999999',address:'Test street 1',city:'Delhi',pin:'110001'};
const request = () => ({requestId:randomUUID(),customer,token:'test-session'});

function fixture() {
  const data = {
    products:kit.contents.map(p => ({...p,id:randomUUID(),active:true,category:'candle'})),orders:[],order_items:[]
  };
  const db = {
    data, failLineOnce:false,
    auth:{getUser:async token => ({data:{user:token === 'test-session' ? {id:user} : null}})},
    from(table) {
      let operation = 'read', value, one = false;
      const filters = [];
      const query = {
        select() { return query; },
        eq(key,val) { filters.push(row => row[key] === val); return query; },
        in(key,vals) { filters.push(row => vals.includes(row[key])); return query; },
        is(key,val) { return query.eq(key,val); },
        maybeSingle() { one = true; return query; },
        single() { one = true; return query; },
        insert(v) { operation = 'insert'; value = v; return query; },
        upsert(v) { operation = 'upsert'; value = v; return query; },
        update(v) { operation = 'update'; value = v; return query; },
        then(resolve,reject) {
          try {
            let rows = data[table].filter(row => filters.every(f => f(row)));
            if (operation === 'upsert' && db.failLineOnce) {
              db.failLineOnce = false; return resolve({error:{code:'unavailable'}});
            }
            if (operation === 'insert' || operation === 'upsert') {
              const found = data[table].find(row => row.id === value.id);
              if (operation === 'insert' && found) return resolve({error:{code:'23505'}});
              if (!found) {
                const row = {...value,...(table === 'orders' ? {payment_status:'unpaid',status:'pending_payment',razorpay_order_id:null} : {})};
                data[table].push(row); rows = [row];
              }
            } else if (operation === 'update') rows.forEach(row => Object.assign(row,value));
            resolve({data:structuredClone(one ? rows[0] ?? null : rows),error:null});
          } catch (error) { reject(error); }
        }
      };
      return query;
    }
  };
  return db;
}

test('uses the fixed price and the five real candle SKUs with their packing volumes',async () => {
  const db = fixture();
  const r = request();
  const [a,b] = await Promise.all([prepareChristmasKit({...r,price:1,shipping:0,selected:['FO-001']},db),prepareChristmasKit(r,db)]);
  assert.equal(a.status,200); assert.deepEqual(a,b);
  assert.equal(db.data.orders.length,1); assert.equal(db.data.order_items.length,1);
  assert.deepEqual([a.body.total_amount,a.body.gst_amount,a.body.shipping_amount],[1349,198.15,50]);
  const [item] = db.data.order_items;
  assert.equal(item.unit_price,1100.85); assert.equal(item.quantity_unit,'box'); assert.equal(item.quantity_litres,1);
  assert.deepEqual(item.sample_selections.map(p => [p.sku,p.volume_ml]),kit.contents.map(p => [p.sku,50]));
  assert.deepEqual(db.data.orders[0].shipping_address.kit_item,item);
  assert.equal((await prepareChristmasKit({...r,customer:{...customer,pin:'110002'}},db)).status,409);
});

test('rejects invalid sessions, invalid details, and renamed or unavailable components before saving',async () => {
  const db = fixture();
  assert.equal((await prepareChristmasKit({...request(),token:'invalid'},db)).status,401);
  assert.equal((await prepareChristmasKit({...request(),customer:{...customer,pin:'abc'}},db)).status,400);
  db.data.products[0].active = false;
  assert.equal((await prepareChristmasKit(request(),db)).status,409);
  db.data.products[0].active = true;
  db.data.products[1].name = 'Something else';
  assert.equal((await prepareChristmasKit(request(),db)).status,409);
  assert.equal(db.data.orders.length,0);
});

test('a transient line write can be recovered without a duplicate charge or missing packing list',async () => {
  const db = fixture(), r = request();
  db.failLineOnce = true;
  assert.equal((await prepareChristmasKit(r,db)).status,503);
  assert.equal(db.data.orders[0].shipping_address.kit_item.sample_selections.length,5);
  assert.equal(db.data.order_items.length,0);
  const recovered = await prepareChristmasKit(r,db);
  assert.equal(recovered.status,200);
  assert.equal(db.data.orders.length,1);
  assert.equal(db.data.order_items.length,1);
});

test('mock gateway charges the saved ₹1,349 and a verified webhook confirms the same order',async () => {
  const db = fixture(),r = request();
  const saved = await prepareChristmasKit(r,db);
  const gatewayOrder = {id:'order_mock',amount:134900,currency:'INR'};
  const payment = {id:'pay_mock',order_id:gatewayOrder.id,status:'captured',amount:134900,currency:'INR'};
  let creates = 0;
  const gateway = {orders:{
    create:async payload => { creates++; assert.equal(payload.amount,134900); return gatewayOrder; },
    fetch:async () => gatewayOrder
  },payments:{fetch:async () => payment}};
  const deps = {database:db,gateway};
  const create = () => handleCreateOrder({order_id:saved.body.id,amount:1,accessToken:r.token},deps);
  assert.equal((await create()).body.amount,134900);
  assert.equal((await create()).body.order_id,gatewayOrder.id);
  assert.equal(creates,1);
  const key = 'local-fixture-key';
  const original = process.env.RAZORPAY_WEBHOOK_SECRET;
  try {
    process.env.RAZORPAY_WEBHOOK_SECRET = key;
    const rawBody = Buffer.from(JSON.stringify({event:'payment.captured',payload:{payment:{entity:payment}}}));
    const signature = createHmac('sha256',key).update(rawBody).digest('hex');
    assert.equal((await handlePaymentWebhook({rawBody,signature},deps)).status,200);
    assert.equal((await handlePaymentWebhook({rawBody,signature},deps)).status,200);
    assert.equal((await prepareChristmasKit(r,db)).body.payment_status,'paid');
    assert.equal((await create()).status,409);
  } finally {
    if (original === undefined) delete process.env.RAZORPAY_WEBHOOK_SECRET;
    else process.env.RAZORPAY_WEBHOOK_SECRET = original;
  }
});
