// Refresh near-expiry sessions and retry one rejected API request with a new JWT.
export async function paymentRequest(auth, fetcher, path, body) {
  let { data, error } = await auth.getSession();
  if (error || !data?.session) throw new Error('Please sign in before making a payment.');
  let session = data.session;
  const refresh = async () => {
    const result = await auth.refreshSession();
    if (result.error || !result.data?.session) throw new Error('Your sign-in could not be renewed. Please sign in again. Your order is saved.');
    return result.data.session;
  };
  if (session.expires_at && session.expires_at * 1000 <= Date.now() + 60000) session = await refresh();
  const send = () => fetcher(path, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` }, body: JSON.stringify(body) });
  let response = await send();
  if (response.status === 401) { session = await refresh(); response = await send(); }
  return response;
}
