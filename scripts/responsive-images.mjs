import {readFile,writeFile,readdir} from 'node:fs/promises';

const widths=JSON.parse(await readFile(new URL('../content/image-widths.json',import.meta.url),'utf8'));
const root=new URL('../',import.meta.url);
const map=JSON.parse(await readFile(new URL('../content/optimized-images.json',import.meta.url),'utf8'));
// Only first-party assets are rewritten. Uploaded product photographs remain intact.
for(const file of (await readdir(root)).filter(f=>f.endsWith('.html'))){
 let html=await readFile(new URL(file,root),'utf8');
 html=html.replace(/<img\b[^>]*>/g,tag=>{
  const src=tag.match(/src="([^"]+)"/)?.[1],optimized=map[src]||src;
  if(!optimized?.endsWith('.webp')||!Object.values(map).includes(optimized))return tag;
  tag=tag.replace(`src="${src}"`,`src="${optimized}"`);
  tag=tag.replace(/ srcset="[^"]*" sizes="[^"]*"/,'');
  const prioritySizes=file==='sample-box.html' && tag.includes('id="sample-hero-image"')
    ? '(max-width: 720px) 88vw, (max-width: 1550px) 43vw, 660px'
    : '100vw';
  const lazySizes = (tag.includes('loading="lazy"') ? 'auto, ' : '') + '(max-width: 640px) 100vw, (max-width: 1000px) 50vw, 640px';
  const elementWidth=Number(tag.match(/ width=\"(\d+)\"/)?.[1]);
  if(elementWidth&&elementWidth<=100){tag=tag.replace(/>$/,` srcset=\"${optimized.replace(/\.webp$/,'-160.webp')} 160w, ${optimized} ${widths[optimized]}w\" sizes=\"${elementWidth}px\">`);return tag;}
  if ((widths[optimized] || 1600) <= 480) return tag;
  if(!tag.includes('srcset='))tag=tag.replace(/>$/,` srcset="${optimized.replace(/\.webp$/,'-480.webp')} 480w, ${(widths[optimized]||1600)>800 ? optimized.replace(/\.webp$/,'-800.webp')+' 800w, ' : ''}${optimized} ${widths[optimized] || 1600}w" sizes="${/fetchpriority="high"/.test(tag)?prioritySizes:lazySizes}">`);
  if(!tag.includes('decoding='))tag=tag.replace(/>$/,' decoding="async">');
  return tag;
 });
 html=html.replace(/<link rel="preload" as="image" href="([^"]+)"(?: imagesrcset="[^"]*" imagesizes="[^"]*"(?: fetchpriority="high")?)?>/g,(tag,src)=>widths[src]?`<link rel="preload" as="image" href="${src}" imagesrcset="${src.replace(/\.webp$/,'-480.webp')} 480w, ${widths[src]>800?src.replace(/\.webp$/,'-800.webp')+' 800w, ':''}${src} ${widths[src]}w" imagesizes="100vw" fetchpriority="high">`:tag);
 await writeFile(new URL(file,root),html);
}
