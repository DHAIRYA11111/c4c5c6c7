import {guestSessionManager} from './guest-session.js';
import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(url && anonKey);
export const supabase = isSupabaseConfigured
  ? createClient(url, anonKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } })
  : null;

export async function getCurrentProfile() {
  if (!supabase) return null;
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data } = await supabase.from('profiles').select('*').eq('id', user.id).single();
  // Authentication is valid even if the optional customer profile is missing
  // or its row policy prevents a read. Never infer administrator access.
  const profile = data || { id: user.id, email: user.email || '', full_name: user.user_metadata?.full_name || user.user_metadata?.name || '', role: 'customer' };
  return user.is_anonymous ? {...profile, email:'', is_guest:true} : profile;
}

export function friendlyError(error) {
  const message = error?.message || 'Something went wrong. Please try again.';
  if (message.includes('Invalid login credentials')) return 'Email or password is incorrect.';
  if (message.includes('Email not confirmed')) return 'Please confirm your email, then sign in.';
  return message;
}

const ensureSession = supabase ? guestSessionManager(supabase.auth) : null;
export async function ensureCheckoutProfile() {
 if (!ensureSession) throw new Error('Online ordering is temporarily unavailable. Please contact our team.');
 const user = await ensureSession();
 return {id:user.id, email:user.is_anonymous?'':user.email||'', full_name:user.user_metadata?.full_name||'', phone:user.phone||'', role:'customer'};
}
