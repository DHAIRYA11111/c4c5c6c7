const candle = [
['Pink Fairy Gumdrop',2550,'Sweet candy-inspired gourmand fragrance with a playful fruity character','premium'],['AAA Fawak',2550,'Rich Arabian fruity fragrance with a luxurious oriental appeal','premium'],['Pumpkin Spice Candle',2450,'Warm spicy gourmand fragrance for festive and cozy environments'],['Rose Oil',2350,'Rich floral fragrance with a classic rose character'],['Rose Saffron',2250,'Elegant floral oriental fragrance with a luxurious premium appeal'],['Rose Amber Oudh',2250,'Rich rose-oudh fragrance with a warm oriental profile'],['Baccarat AG',2250,'Sweet amber woody fragrance with a luxurious niche character'],['Orange Cinnamon',2200,'Fresh citrus-spice fragrance with a warm festive appeal'],['Dark Amber & Charred Birch',2150,'Smoky woody amber fragrance with a sophisticated luxury feel'],['EXP SL Spicy Mountain',2100,'Fresh spicy fragrance inspired by mountain air and woody accords'],['Talisman Oudh',2100,'Rich oriental oudh fragrance with a deep luxurious profile'],['Geranium & Lavender',2080,'Fresh aromatic floral fragrance with a calming character'],['Cedar & Balsam Candle',2025,'Warm woody fragrance with a comforting forest-inspired profile'],['Apple Cinnamon Candle',2000,'Fruity spicy fragrance with a warm baked-apple character'],['Cherry Blossom',2000,'Soft floral fragrance with a delicate feminine appeal'],['Ylang & Vanilla',2000,'Creamy floral gourmand fragrance'],['White Patchouli',2000,'Clean earthy fragrance with luxury appeal'],['Earl Grey & Bergamot',2000,'Sophisticated tea fragrance'],['Matcha Tea',2000,'Modern green tea fragrance'],['Peach Bellini',1800,'Sparkling peach cocktail-inspired fragrance'],['Ylang Ylang Blossom',1800,'Rich exotic floral fragrance with spa appeal'],['Geranium Bergamot',1800,'Fresh citrus floral fragrance with a vibrant uplifting profile'],['Gracious Oud',1800,'Elegant oud fragrance with a smooth oriental character'],['Green Bamboo',1800,'Fresh clean spa fragrance'],['Mango Guava',1750,'Tropical fruity fragrance with a juicy exotic character'],['Litchi',1700,'Juicy exotic fruit fragrance with a sweet tropical character'],['Lemongrass Oil',1700,'Fresh green citrus fragrance with a clean energizing character'],['Ylang Ylang Oil',1700,'Rich floral fragrance with a creamy exotic appeal'],['Golden Breeze',1600,'Fresh airy fragrance with a clean luxury character'],['Lavender Oil',1600,'Fresh aromatic floral fragrance with a relaxing profile'],['Fresh Linen Candle',1550,'Clean laundry-inspired fragrance with a crisp airy character'],['Ginger Bread',1550,'Warm bakery-inspired gourmand fragrance with festive appeal'],['Peach Nectar',1500,'Juicy ripe peach fragrance with a soft sweetness'],['Chamomile',1400,'Soft herbal floral fragrance with a calming character'],['Pineapple',1400,'Bright tropical fruit fragrance with a juicy fresh profile'],['Aqua',1400,'Fresh marine fragrance with a clean aquatic character'],['Breeze',1350,'Light fresh fragrance with an airy and uplifting feel'],['Woodrize',1305,'Modern woody fragrance with a smooth masculine profile'],['Vanilla Candle',1300,'Sweet creamy gourmand fragrance with a comforting character'],['Apple',1300,'Crisp fruity fragrance with a fresh juicy profile'],['Musk',1250,'Soft musky fragrance with a clean elegant character'],['Coffee',1200,'Rich roasted coffee fragrance with a warm gourmand appeal'],['Kiwi',1200,'Fresh fruity fragrance with a vibrant tropical character'],['Peach',1200,'Juicy fruity fragrance with a soft sweet profile'],['Honey',1200,'Sweet gourmand fragrance with a warm golden character'],['Strawberry',1200,'Fresh berry fragrance with a sweet playful appeal'],['Green Apple',1200,'Crisp fruity fragrance with a tart refreshing character']
];
const signature=[['Cardamom & Saffron',4800,'Warm spicy fragrance with an opulent Middle Eastern luxury profile'],['Saffron Oud',3200,'Rich saffron-infused oud fragrance with a luxurious oriental character'],['Cognac & Oak',3100,'Sophisticated luxury fragrance inspired by aged cognac barrels'],['Himalayan Vetiver',3050,'Luxury earthy fragrance with a premium refined profile'],['Cashmere Oud',3000,'Smooth oud fragrance with a soft woody profile'],['Whisky Reserve',2950,'Rich barrel-aged fragrance with a warm luxurious character'],['Leather Patchouli',2950,'Deep woody fragrance for premium collections'],['White Tea & Patchouli',2900,'Luxury hotel-style fragrance'],['Amber & Myrrh',2900,'Rich resinous oriental fragrance'],['Blackberry Merlot',2900,'Dark berry fragrance with a luxurious wine character'],['White Tea & Vetiver',2850,'Fresh premium spa fragrance'],['Oak Barrel',2850,'Aged wood-inspired fragrance'],['Tobacco Patchouli',2800,'Rich masculine luxury fragrance with warm tobacco and earthy patchouli nuances'],['Smoked Cedar',2800,'Rich smoky woody fragrance with a luxurious cabin-inspired character'],['Patchouli Amber',2750,'Rich oriental patchouli fragrance'],['Fig & Vetiver',2750,'Green earthy fragrance with niche appeal'],['White Tea',2700,'Clean luxury spa fragrance with a premium hotel-style character'],['Masala Tea',2700,'Rich Indian spiced tea fragrance with a warm comforting character'],['Amber & Patchouli',2650,'Rich oriental fragrance blending warm amber elegance with earthy patchouli depth'],['Cranberry Wine',2650,'Rich fruity wine-inspired fragrance with festive appeal'],['Sandalwood Patchouli',2600,'Warm creamy woody fragrance with an elegant oriental profile'],['Mulled Wine',2600,'Warm spiced wine fragrance perfect for winter collections'],['Red Sangria',2550,'Fruity cocktail-inspired fragrance with a vibrant appeal']];
// Local product images (generated, stored in public/assets/products/)
const CANDLE_IMAGES = {
  'candle-1':  '/assets/products/candle-1.webp',
  'candle-2':  '/assets/products/candle-2.webp',
  'candle-3':  '/assets/products/candle-3.webp',
  'candle-4':  '/assets/products/candle-4.webp',
  'candle-5':  '/assets/products/candle-5.webp',
  'candle-6':  '/assets/products/candle-6.webp',
  'candle-7':  '/assets/products/candle-7.webp',
  'candle-8':  '/assets/products/candle-8.webp',
  'candle-9':  '/assets/products/candle-9.webp',
  'candle-10': '/assets/products/candle-10.webp',
  'candle-11': '/assets/products/candle-11.webp',
  'candle-12': '/assets/products/candle-12.webp',
};
const SIGNATURE_IMAGES = {
  'signature-1':  '/assets/products/signature-1.webp',   // Cardamom & Saffron
  'signature-6':  '/assets/products/signature-6.webp',   // Whisky Reserve
  'signature-14': '/assets/products/signature-14.webp',  // Smoked Cedar
  'signature-18': '/assets/products/signature-18.webp',  // Masala Tea
  'signature-21': '/assets/products/signature-21.webp',  // Sandalwood Patchouli
};
const BASE_PRODUCTS=[...candle.map((p,i)=>{const id=`candle-${i+1}`;return{id,sku:`C-${String(i+1).padStart(3,'0')}`,name:p[0],price:p[1],description:p[2],tag:p[3]||'standard',category:'candle',image_url:CANDLE_IMAGES[id]||null};}),...signature.map((p,i)=>{const id=`signature-${i+1}`;return{id,sku:`S-${String(i+1).padStart(3,'0')}`,name:p[0],price:p[1],description:p[2],tag:'signature',category:'candle',image_url:SIGNATURE_IMAGES[id]||null};})];

// Application limits and fragrance notes must come from product documentation.
// Undefined fields are omitted during import, preserving any existing verified
// values in the database instead of inventing notes or a dosage from a name.
export function craftNotes(product) {
  // Legacy imported note pyramids have no supplier provenance.
  if (product.notes_verified !== true || !product.notes_source) return undefined;
  const notes = product.notes;
  return notes && ['top', 'heart', 'base'].some(layer => Array.isArray(notes[layer]) && notes[layer].length) ? notes : undefined;
}
export function craftUsage(product) {
  const value = Number(product.usage_percent ?? product.usagePercent);
  return value > 0 && value <= 100 ? value : undefined;
}

export const DEFAULT_PRODUCTS = BASE_PRODUCTS.map(p=>({...p,price_per_kg:p.price}));
