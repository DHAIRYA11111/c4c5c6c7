// Keep an image off a listing when it names or depicts a different product type.
const mislabeledPhotos=new Map([
 ['AG-004','https://ohxxgfoqnbgyrgvifips.supabase.co/storage/v1/object/public/product-images/1790589028430-2ee12b81-8082-4b89-b57f-65ba1bd6698f.png'],
 ['AG-019','https://ohxxgfoqnbgyrgvifips.supabase.co/storage/v1/object/public/product-images/1790588994494-db0b4dd3-bb75-4b56-9ce7-bc0659ff26ba.png']
]);
export const isMislabeledPhoto = product =>
  Boolean(product.image_url) && (mislabeledPhotos.get(product.sku) === product.image_url ||
    /\/(?:agarbatti-4|(?:morgrra|denim)-2088c71c99fe)(?:-\d+)?\.(?:jpg|webp)(?:[?#]|$)/i.test(product.image_url));

export function isCatalogueIllustration(source) {
  return !source || /\/catalogue-(?:illustrations|containers)\//.test(source) || /\/(?:soap-fragrance-bottle|fragrance-template|perfume-oil-template|product-placeholder)(?:-\d+)?\.[a-z]+(?:[?#]|$)/i.test(source);
}
