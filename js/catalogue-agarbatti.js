import {withIncenseDescription} from './incense-descriptions.js';
// Agarbatti fragrance compounds and dhoop compounds, per-kg pricing.
// Sourced from the Shiv Prem Agencies Agarbatti & Dhoop rate table.
const agarbatti = [
['Geranium DB',2200],['Geranium Green',1800],['Musk KTL',4000],['Morgrra',1400],['Mogra JPC',950],
['Rose 200',1200],['Rose 600',3800],['Sandal 202',1200],['Sandal Gold',5300],
['Jasmine 300',800],['Jasmine 600',780],['Cannabis (JB)',1200],['Spa Opium (JB)',1150],
['Bharat Darshan',1450],['Opium',1700],['Precious Chandan',1800],['Silver Rose',1100],
['Pineapple',950],['Denim',1750],['Poshak',900],['Good Night',850],['Frooti 3399',820],
['Flora Bouquet',1500],['Gajra',1000],['Ganpati',1000],['Champa 600',875],['Intimate No.1',1200],
['Durga',1500],['Elegant',1275],['Fancy Bouquet',5850],['Fantasia B',1550],['Fancy Flower',950],
['Firangi',1250],['K.B. Bouquet',1800],['Kamna',750],['Mangla Champa',1100],['Phulera',1250],
['Poison 2244',1400],['Poshak',850],['Rajnigandha',1300],['White Rose',950],['Wood',1500],
['Bharat Vasi',1350],['Bharat Ratan',800]
];
const dhoop = [
['Amber Compound',1000],['Anupam Dhoop',1350],['Black Diamond',1500],['Chamel',950],
['Dev Dhoop',1500],['Gulab Dhoop',1000],['Guggal P',1500],['Kashmiri Guggal',1400],
['Kashmiri Loban',1300],['Havan Dhoop',1200],['Sandal DLX',1400]
];

const BASE_PRODUCTS = [
  ...agarbatti.map((p,i)=>({id:`agarbatti-${i+1}`,sku:`AG-${String(i+1).padStart(3,'0')}`,name:p[0],price:p[1],description:'',tag:'agarbatti',category:'agarbatti',image_url:null})),
  ...dhoop.map((p,i)=>({id:`dhoop-${i+1}`,sku:`DH-${String(i+1).padStart(3,'0')}`,name:p[0],price:p[1],description:'',tag:'dhoop',category:'agarbatti',image_url:null}))
];

export const AGARBATTI_PRODUCTS = BASE_PRODUCTS.map(p=>({...p,price_per_kg:p.price})).map(withIncenseDescription);
