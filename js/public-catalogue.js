import {supabase} from './supabase.js';
import {withIncenseDescription} from './incense-descriptions.js';
let request;
export function loadPublicCatalogue(){return request ||= (supabase ? supabase.from('products').select('*').eq('active',true).order('sku').then(result=>({...result,data:result.data?.map(withIncenseDescription)})) : Promise.resolve({data:[],error:null}));}
