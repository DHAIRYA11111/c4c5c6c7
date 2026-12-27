import {createRequire} from 'node:module';
import {merchantFeed} from '../lib/merchant-feed.js';
const require=createRequire(import.meta.url);
const pages=require('../content/product-pages.json');
const imageMap=require('../content/optimized-images.json');
const snapshot=require('../content/catalogue-snapshot.json');
const fallback=new Map(snapshot.products.map(p=>[p.sku,p]));
export default async function handler(req,res){
 res.setHeader('X-Robots-Tag','noindex');
 res.setHeader('Content-Type','application/xml; charset=utf-8');
 res.setHeader('Cache-Control','public, max-age=0, must-revalidate');
 if(!['GET','HEAD'].includes(req.method))return res.status(405).end();
 try{
  const url=process.env.VITE_SUPABASE_URL,key=process.env.VITE_SUPABASE_ANON_KEY;
  if(!url||!key)throw new Error('Catalogue configuration unavailable');
  const response=await fetch(`${url}/rest/v1/products?select=sku,name,description,category,image_url,price_per_kg&active=eq.true&order=sku&limit=1000`,{headers:{apikey:key},signal:AbortSignal.timeout(15000)});
  if(!response.ok)throw new Error('Catalogue request failed');
  const products=await response.json();
  if(!Array.isArray(products)||!products.length)throw new Error('Empty catalogue');
  const feed=merchantFeed(products.map(p=>({...fallback.get(p.sku),...p,image_url:p.image_url||fallback.get(p.sku)?.image_url})),pages,imageMap);
  res.setHeader('Vercel-CDN-Cache-Control', 'public, s-maxage=300');
  return res.status(200).end(req.method==='HEAD'?'':feed);
 }catch{
  // Never replace Google's last successful inventory with an empty or guessed feed.
  res.setHeader('Cache-Control','no-store');
  return res.status(503).end('<?xml version="1.0" encoding="UTF-8"?><error>Catalogue temporarily unavailable. Please retry later.</error>');
 }
}
