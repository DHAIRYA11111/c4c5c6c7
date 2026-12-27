import {optimizedImage, imageWidths} from './optimized-images.js';
export function applyResponsiveImages(root=document){
 for(const image of root.querySelectorAll('img')){
  let source=optimizedImage(image.getAttribute('src'));
  try{const url=new URL(source,location.href);if(url.origin===location.origin)source=url.pathname;}catch{}
  const width=imageWidths[source];if(!width)continue;
  const candidates = image.getAttribute('srcset');
  if (image.getAttribute('src') === source && candidates?.split(',').some(
    candidate => candidate.trim().split(/\s+/)[0] === source
  ) && image.hasAttribute('sizes')) continue;
  if (image.getAttribute('src') !== source) image.src = source;
  const elementWidth=Number(image.getAttribute('width'));
  const small=elementWidth>0&&elementWidth<=100;
  image.srcset=small ? `${source.replace(/\.webp$/,'-160.webp')} 160w, ${source} ${width}w` : `${source.replace(/\.webp$/,'-480.webp')} 480w, ${width>800?source.replace(/\.webp$/,'-800.webp')+' 800w, ':''}${source} ${width}w`;
  image.sizes=small?`${elementWidth}px`:image.closest('.collection-card,.pcard')?'(max-width:640px) 48vw, (max-width:1000px) 33vw, 400px':'(max-width:640px) 100vw, 640px';
 }
}
