import {readFile, writeFile, mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {loadEnv} from 'vite';
import sharp from 'sharp';
const root=new URL('../',import.meta.url),env={...loadEnv('production',process.cwd(),''),...process.env};
const map=JSON.parse(await readFile(new URL('content/optimized-images.json',root),'utf8'));
const widths=JSON.parse(await readFile(new URL('content/image-widths.json',root),'utf8'));
const stats=[];
if(env.VITE_SUPABASE_URL&&env.VITE_SUPABASE_ANON_KEY){
 const response=await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/products?select=sku,name,image_url&active=eq.true&order=sku&limit=1000`,{headers:{apikey:env.VITE_SUPABASE_ANON_KEY},signal:AbortSignal.timeout(15000)});
 if(!response.ok)throw new Error('Product image catalogue request failed: '+response.status);
 const products=await response.json();
 const images=new Map(products.filter(p=>p.image_url?.startsWith('https://')).map(p=>[p.image_url,p]));
 const settingsResponse=await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/site_settings?select=key,value`,{headers:{apikey:env.VITE_SUPABASE_ANON_KEY},signal:AbortSignal.timeout(15000)});
 if(!settingsResponse.ok)throw new Error('Public storefront settings could not be loaded for image optimization.');
 const collect=(value,keys)=>{
  if(typeof value==='string'&&value.startsWith(env.VITE_SUPABASE_URL+'/storage/v1/object/public/product-images/')&&!/\.(mp4|webm|mov|m4v)(?:$|\?)/i.test(value)){if(!images.has(value))images.set(value,{sku:'SITE-'+keys.join('-'),name:'Shiv Prem '+keys.join(' ')});}
  else if(value&&typeof value==='object')for(const [key,item]of Object.entries(value))collect(item,[...keys,key]);
 };
 for(const row of await settingsResponse.json())collect(row.value,[row.key]);

 await mkdir(new URL('public/assets/products/',root),{recursive:true});
 for(const [url,p]of images){
  // Only optimize public uploads from this site's configured storage project.
  if(new URL(url).origin!==new URL(env.VITE_SUPABASE_URL).origin||!new URL(url).pathname.startsWith('/storage/v1/object/public/product-images/'))continue;
  const result=await fetch(url,{signal:AbortSignal.timeout(30000)});
  if(!result.ok)throw new Error(`Product image ${p.sku} returned ${result.status}`);
  if(Number(result.headers.get('content-length'))>15000000)throw new Error('Product image exceeds 15 MB: '+p.sku);
  const data=Buffer.from(await result.arrayBuffer());
  if(data.length>15000000)throw new Error('Product image exceeds 15 MB: '+p.sku);
  const hash=createHash('sha256').update(data).digest('hex').slice(0,12);
  const name=p.name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
  const path=`/assets/products/${name}-${hash}.webp`;
  const full=await sharp(data,{limitInputPixels:40000000}).rotate().resize({width:1200,withoutEnlargement:true}).webp({quality:82}).keepXmp().toBuffer({resolveWithObject:true});
  const small=await sharp(data,{limitInputPixels:40000000}).rotate().resize({width:480,withoutEnlargement:true}).webp({quality:80}).toBuffer();
  await writeFile(new URL('public'+path,root),full.data);
  await writeFile(new URL('public'+path.replace(/\.webp$/,'-480.webp'),root),small);
  map[url]=path;widths[path]=full.info.width;
  stats.push({sku:p.sku,source:url,path,originalBytes:data.length,fullBytes:full.data.length,mobileBytes:small.length,width:full.info.width,height:full.info.height});
 }
}
// Add an intermediate size so high-density phones need not download desktop images.
for(const file of new Set(Object.values(map))){
 if((widths[file]||0)<=160)continue;
 const source=fileURLToPath(new URL('public'+file,root));
 const thumb=await sharp(source).resize({width:160,withoutEnlargement:true}).webp({quality:80}).toBuffer();
 await writeFile(new URL('public'+file.replace(/\.webp$/,'-160.webp'),root),thumb);
 if((widths[file]||0)<=800)continue;
 const medium=await sharp(source).resize({width:800,withoutEnlargement:true}).webp({quality:82}).toBuffer();
 await writeFile(new URL('public'+file.replace(/\.webp$/,'-800.webp'),root),medium);
}
await writeFile(new URL('content/optimized-images.json',root),JSON.stringify(map,null,2)+'\n');
await writeFile(new URL('content/image-widths.json',root),JSON.stringify(widths,null,2)+'\n');
await writeFile(new URL('js/optimized-images.js',root),`const images=${JSON.stringify(map)};\nexport const optimizedImage = source => images[source] || source;\nexport const imageWidths = ${JSON.stringify(widths)};\nexport {applyResponsiveImages} from './responsive-image-dom.js';\n`);
await writeFile(new URL('content/product-image-optimization.json',root),JSON.stringify(stats,null,2)+'\n');
console.log(`Optimized ${stats.length} public product uploads into full and mobile WebP assets.`);
