import {createHash} from 'node:crypto';
import {BOTTLE} from '../js/product-pricing.js';
import pages from '../content/product-pages.json' with {type:'json'};

const origins = new Set(['https://www.shivpremagencies.in','https://shivpremagencies.in']);
const attempts = new Map();
export function enquiryRecord(body) {
  if (!body || !/^[0-9a-f-]{36}$/i.test(body.requestId || '') || body.website) throw new Error('Invalid request');
  const text = (key,max) => String(body[key] || '').trim().slice(0,max);
  const intent=text('intent',20), sku=text('sku',20), name=text('name',100), email=text('email',180), phone=text('phone',25), application=text('application',120), pin=text('pin',6), notes=text('notes',1500);
  if (!['quote','sample','documents'].includes(intent) || (sku && !Object.hasOwn(pages,sku)) || name.length<2 || !application || String(body.pin || '').trim() !== pin || !/^[1-9][0-9]{5}$/.test(pin)) throw new Error('Check your name, application, product and delivery PIN.');
  if ((!email && !phone) || (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) || (phone && (!/^[+()\d\s-]{7,25}$/.test(phone) || !/^\d{7,15}$/.test(phone.replace(/\D/g, ''))))) throw new Error('Enter a valid email address or phone number.');
  const deadline=text('deadline',10);
  if(deadline && !/^\d{4}-\d{2}-\d{2}$/.test(deadline))throw new Error('Check the requested date.');
  let quantityLine = '';
  if (intent === 'quote') {
    // Older submissions only supplied quantity and always meant kilograms.
    const unit = body.quantity_unit ?? body.pack ?? 'kg';
    if (![BOTTLE, 'kg'].includes(unit) || (body.pack != null && body.pack !== unit)) throw new Error('Choose weight in kg or 100 ml bottles.');
    const quantity = ['string','number'].includes(typeof body.quantity) ? Number(body.quantity) : NaN;
    if (unit === BOTTLE) {
      if (!Number.isInteger(quantity) || quantity < 1 || quantity > 1000) throw new Error('Choose 1 to 1,000 whole 100 ml bottles.');
      quantityLine = `Quantity: ${quantity} ${quantity === 1 ? 'bottle' : 'bottles'} of 100 ml`;
    } else {
      if (!Number.isFinite(quantity) || quantity < 0.5 || quantity > 10000) throw new Error('Enter a quote quantity between 0.5 and 10,000 kg.');
      quantityLine = `Quantity: ${quantity} kg`;
    }
  }
  if (!sku && notes.length<5) throw new Error('Describe the fragrance you need.');
  const message=[`Request: ${intent}`,`Product: ${sku || 'Help me choose'}`,`Application: ${application}`,quantityLine || 'Trial size or documents: please confirm available options',`Delivery PIN: ${pin}`,deadline?`Requested deadline: ${deadline} (subject to confirmation)`:'',notes?`Requirements: ${notes}`:''].filter(Boolean).join('\n');
  const record={name,email,phone:phone||null,application:`Wholesale ${intent} · ${sku||'Help me choose'}`,message,status:'new',user_id:null};
  // Same submission and retry produce the same primary key. Changed requests
  // produce a new key, without storing customer details in URLs or analytics.
  const hash=createHash('sha256').update(body.requestId+'\0'+JSON.stringify(record)).digest('hex');
  record.id=`${hash.slice(0,8)}-${hash.slice(8,12)}-4${hash.slice(13,16)}-8${hash.slice(17,20)}-${hash.slice(20,32)}`;
  return record;
}

export default async function handler(req,res) {
  res.setHeader('Cache-Control','no-store');
  if(req.method!=='POST') return res.status(405).json({error:'Use the enquiry form to submit a request.'});
  if(req.headers.origin && !origins.has(req.headers.origin)) return res.status(403).json({error:'Please submit from our website.'});
  if(!String(req.headers['content-type']||'').includes('application/json'))return res.status(415).json({error:'JSON required.'});
  if(Number(req.headers['content-length']||0)>12000)return res.status(413).json({error:'Request too long.'});
  let record;
  try {record=enquiryRecord(typeof req.body==='string'?JSON.parse(req.body):req.body);} catch(error) {return res.status(400).json({error:error.message});}
  const ip=String(req.headers['x-forwarded-for']||'unknown').split(',')[0], minute=Math.floor(Date.now()/60000), key=minute+':'+ip;
  if(attempts.size>5000)attempts.clear();
  const count=(attempts.get(key)||0)+1;attempts.set(key,count);
  if(count>20)return res.status(429).json({error:'Please wait a minute before trying again.'});
  try {
    const url=process.env.VITE_SUPABASE_URL,key=process.env.VITE_SUPABASE_ANON_KEY;
    if(!url||!key)throw new Error('Not configured');
    // Use the existing public-insert policy. No new database privileges needed.
    const response=await fetch(url+'/rest/v1/enquiries',{method:'POST',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json',Prefer:'return=minimal'},body:JSON.stringify(record),signal:AbortSignal.timeout(12000)});
    if(!response.ok){const error=await response.json().catch(()=>({}));if(!(response.status===409 && error.code==='23505'))throw new Error('Enquiry not saved');}
    return res.status(200).json({received:true,reference:record.id});
  } catch {return res.status(503).json({error:'We could not confirm receipt. Your details are preserved. Please retry or use WhatsApp or email below.'});}
}
