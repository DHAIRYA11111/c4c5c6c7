// Guest sessions keep row ownership private without asking shoppers to log in.
export function guestSessionManager(auth) {
 let pending;
 return async () => {
  if (pending) return pending;
  pending = (async () => {
   const existing = await auth.getSession();
   if (existing.error) throw existing.error;
   if (existing.data?.session) return existing.data.session.user;
   const result = await auth.signInAnonymously();
   if (result.error || !result.data?.session) throw new Error('Guest checkout is temporarily unavailable. Your bag and delivery details are saved on this page. Please try again or contact us.');
   return result.data.session.user;
  })();
  try { return await pending; } finally { pending = null; }
 };
}
