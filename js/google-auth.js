import { supabase } from './supabase.js';
import '../google-auth.css';

export const googleSignInButton = '<button type="button" class="google-sign-in"><span aria-hidden="true" class="google-mark">G</span>Continue with Google</button><div class="auth-divider"><span>or use your email</span></div>';

export function bindGoogleSignIn(container, status, returnPath = '/?auth=google') {
  const button = container.querySelector('.google-sign-in');
  if (!button) return;
  const oauthError = new URLSearchParams(location.hash.slice(1)).get('error_description');
  if (oauthError) status.textContent = 'Google sign-in was not completed. Please try again or use your email.';
  button.addEventListener('click', async () => {
    button.disabled = true;
    status.textContent = 'Connecting to Google…';
    try {
      if (!supabase) throw new Error('Sign-in is temporarily unavailable. Please try again later.');
      const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/auth/v1/settings`, { headers: { apikey: import.meta.env.VITE_SUPABASE_ANON_KEY } });
      if (!response.ok) throw new Error('Could not check sign-in availability.');
      const settings = await response.json();
      if (!settings.external?.google) throw new Error('Google provider is not enabled.');
      const returnUrl = new URL(returnPath, location.origin);
      returnUrl.hash = '';
      const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: returnUrl.href } });
      if (error) throw error;
    } catch (error) {
      status.textContent = /provider|not enabled|unsupported/i.test(error.message) ? 'Google sign-in is not available yet. Please use your email to sign in.' : 'Could not connect to Google. Please try again or sign in with email.';
      button.disabled = false;
    }
  });
}
