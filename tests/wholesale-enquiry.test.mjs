import test from 'node:test';
import assert from 'node:assert/strict';
import handler,{enquiryRecord} from '../api/wholesale-enquiry.js';
const valid={requestId:'4ce34811-4bc9-497e-95f7-5e7d014fc975',intent:'sample',sku:'FO-023',name:'Test buyer',email:'test@example.invalid',application:'Perfume formulation',pin:'110058'};
test('perfume trial needs no kilogram purchase; retries are idempotent and changed requests distinct',()=>{const a=enquiryRecord(valid);assert.equal(a.id,enquiryRecord({...valid}).id);assert.notEqual(a.id,enquiryRecord({...valid,pin:'110059'}).id);assert.match(a.message,/FO-023/);assert.doesNotMatch(a.message,/Quantity:/);assert.equal(a.user_id,null);assert.equal(a.status,'new');});
test('invalid contacts, products, PINs, bulk quantities and bots never reach the inbox',()=>{for(const patch of [{email:'',phone:''},{sku:'made-up'},{pin:'123'},{intent:'quote',quantity:0},{website:'bot'},{email:'invalid'}])assert.throws(()=>enquiryRecord({...valid,...patch}));});
test('confirmation follows database acceptance; failures preserve uncertain receipt',async()=>{const old=globalThis.fetch,oldUrl=process.env.VITE_SUPABASE_URL,oldKey=process.env.VITE_SUPABASE_ANON_KEY;process.env.VITE_SUPABASE_URL='https://test.invalid';process.env.VITE_SUPABASE_ANON_KEY='test';try{for(const scenario of [{ok:true,status:201,expected:200},{ok:false,status:409,code:'23505',expected:200},{ok:false,status:503,expected:503}]){let writes=0;globalThis.fetch=async()=>{writes++;return {...scenario,json:async()=>({code:scenario.code})}};let code,result;const res={setHeader(){},status(s){code=s;return this},json(body){result=body;return this}};await handler({method:'POST',headers:{origin:'https://www.shivpremagencies.in','content-type':'application/json'},body:valid},res);assert.equal(writes,1);assert.equal(code,scenario.expected);assert.equal(result.received,scenario.expected===200?true:undefined);}}finally{globalThis.fetch=old;if(oldUrl===undefined)delete process.env.VITE_SUPABASE_URL;else process.env.VITE_SUPABASE_URL=oldUrl;if(oldKey===undefined)delete process.env.VITE_SUPABASE_ANON_KEY;else process.env.VITE_SUPABASE_ANON_KEY=oldKey;}});

test('bulk quote keeps the selected weight with a phone-only reply',()=>{
 const r=enquiryRecord({...valid,sku:'C-039',intent:'quote',quantity:'5',email:'',phone:'9876543210',application:'Candle making'});
 assert.match(r.message,/Quantity: 5 kg/);
 assert.match(r.message,/C-039/);
 assert.equal(r.phone,'9876543210');
});
test('documents and help choosing need no kilogram commitment; invalid contact and codes fail',()=>{
 const r=enquiryRecord({...valid,sku:'',intent:'documents',notes:'I need documents for a candle oil.'});
 assert.doesNotMatch(r.message,/Quantity:/);
 for (const patch of [{phone:'-------',email:''},{pin:'1100587'},{sku:'constructor'},{sku:'',notes:''}]) {
   assert.throws(()=>enquiryRecord({...valid,...patch}));
 }
});

test('a bottle quote preserves the count and has a distinct reference from the same kg order',()=>{
 const quote={...valid,intent:'quote',quantity:'3',quantity_unit:'100ml'};
 const bottle=enquiryRecord(quote);
 assert.match(bottle.message,/Quantity: 3 bottles of 100 ml/);
 assert.doesNotMatch(bottle.message,/kg/);
 assert.equal(bottle.id,enquiryRecord({...quote}).id);
 assert.notEqual(bottle.id,enquiryRecord({...quote,quantity_unit:'kg'}).id);
 const single=enquiryRecord({...valid,intent:'quote',quantity:1,pack:'100ml'});
 assert.match(single.message,/Quantity: 1 bottle of 100 ml/);
 const kg=enquiryRecord({...valid,intent:'quote',quantity:0.5});
 assert.match(kg.message,/Quantity: 0.5 kg/);
 assert.equal(kg.id,enquiryRecord({...valid,intent:'quote',quantity:'0.5',quantity_unit:'kg'}).id);
});

test('invalid bottle counts or conflicting units are rejected and trials remain quantity-free',()=>{
 const quote={...valid,intent:'quote',quantity_unit:'100ml',quantity:1};
 for (const quantity of [undefined,'',0,-1,0.5,2.1,1001,'NaN',true,[2]]) {
   assert.throws(()=>enquiryRecord({...quote,quantity}),/whole 100 ml bottles/);
 }
 assert.throws(()=>enquiryRecord({...quote,quantity_unit:'ml'}),/Choose weight/);
 assert.throws(()=>enquiryRecord({...quote,pack:'kg'}),/Choose weight/);
 for (const intent of ['sample','documents']) {
   const result=enquiryRecord({...quote,intent,quantity:0.5});
   assert.doesNotMatch(result.message,/Quantity:|bottles|kg/);
 }
});
