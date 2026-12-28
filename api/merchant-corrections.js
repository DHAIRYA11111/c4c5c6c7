import {merchantCorrections} from '../lib/merchant-corrections.js';

export default async function handler(req, res) {
  res.setHeader('X-Robots-Tag', 'noindex');
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
  if (!['GET', 'HEAD'].includes(req.method)) return res.status(405).end();
  try {
    const url = process.env.VITE_SUPABASE_URL, key = process.env.VITE_SUPABASE_ANON_KEY;
    if (!url || !key) throw new Error('Catalogue configuration unavailable');
    const response = await fetch(`${url}/rest/v1/products?select=sku,price_per_kg&active=eq.true&order=sku&limit=1000`, {headers:{apikey:key}, signal:AbortSignal.timeout(15000)});
    if (!response.ok) throw new Error('Catalogue request failed');
    const products = await response.json();
    if (!Array.isArray(products) || !products.length) throw new Error('Empty catalogue');
    const feed = merchantCorrections(products);
    res.setHeader('Vercel-CDN-Cache-Control', 'public, s-maxage=300');
    return res.status(200).end(req.method === 'HEAD' ? '' : feed);
  } catch {
    // Preserve Google's last successful values during a catalogue failure.
    res.setHeader('Cache-Control', 'no-store');
    return res.status(503).end('<?xml version="1.0" encoding="UTF-8"?><error>Catalogue temporarily unavailable. Please retry later.</error>');
  }
}
