/**
 * supabase-client.js — lazy singleton loader for @supabase/supabase-js
 */
import { SUPABASE, isDemo } from './config.js';

const CDN_URL = 'https://esm.sh/@supabase/supabase-js@2.45.4';

let clientPromise = null;

export function getSupabase() {
  if (isDemo()) return Promise.resolve(null);
  if (clientPromise) return clientPromise;

  // Auto-sanitize URL regardless of how it was entered (e.g. with /rest/v1/, dashboard path, or trailing slash)
  let cleanUrl = String(SUPABASE.url || '').trim();
  cleanUrl = cleanUrl.replace(/\/rest\/v1\/?$/, '').replace(/\/+$/, '');
  const match = cleanUrl.match(/project\/([a-zA-Z0-9_-]+)/);
  if (match) {
    cleanUrl = `https://${match[1]}.supabase.co`;
  }

  clientPromise = import(CDN_URL)
    .then(({ createClient }) =>
      createClient(cleanUrl, String(SUPABASE.anonKey || '').trim(), {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
          storage: window.localStorage,
          storageKey: 'sokoshamba.supabase.auth'
        },
        global: { headers: { 'x-client-info': 'sokoshamba-web/1.0' } }
      })
    )
    .catch((err) => {
      console.error('[supabase-client] failed to load supabase-js from CDN:', err);
      clientPromise = null;
      return null;
    });

  return clientPromise;
}
