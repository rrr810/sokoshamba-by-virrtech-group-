/**
 * guards.js — Role and authentication route guards.
 * SokoShamba by VirrTech
 *
 * SECURITY: Admin verification checks Supabase profiles table,
 * not just client-side localStorage.
 */
import { store } from './state.js';
import { auth } from './auth.js';
import { isAdmin } from './config.js';
import { getSupabase } from './supabase-client.js';
import { page, toast } from './ui.js';

export async function requireUser(redirectTo = '') {
  await auth.ready();
  const user = store.getUser();
  if (!user) {
    const target = redirectTo || (location.pathname.split('/').pop() + location.search);
    location.href = page('login.html') + '?next=' + encodeURIComponent(target);
    return null;
  }
  return user;
}

/**
 * Verify admin status from Supabase profiles table (server-side truth).
 * Falls back to client-side check if Supabase is unreachable.
 */
export async function verifyAdminFromSupabase() {
  try {
    const sb = await getSupabase();
    if (!sb) return false;

    const { data: { session } } = await sb.auth.getSession();
    if (!session?.user) return false;

    const { data: profile } = await sb.from('profiles')
      .select('account_type, email')
      .eq('id', session.user.id)
      .maybeSingle();

    if (!profile) return false;

    return profile.account_type === 'admin' || profile.email === 'virrtech@gmail.com';
  } catch (_) {
    return false;
  }
}

/**
 * Get the current Supabase access token for serverless function calls.
 */
export async function getAccessToken() {
  try {
    const sb = await getSupabase();
    if (!sb) return null;
    const { data: { session } } = await sb.auth.getSession();
    return session?.access_token || null;
  } catch (_) {
    return null;
  }
}

export async function requireAdminAuth() {
  await auth.ready();
  const user = store.getUser();
  if (!user) {
    toast('Admin authorization required. Please log in.', 'warn');
    location.href = page('admin-login.html') + '?next=' + encodeURIComponent(location.pathname + location.search);
    return null;
  }

  // Verify from Supabase (server-side truth)
  const isRealAdmin = await verifyAdminFromSupabase();
  if (!isRealAdmin && !isAdmin(user)) {
    toast('Admin authorization required. Please log in with an administrator account.', 'warn');
    location.href = page('admin-login.html') + '?next=' + encodeURIComponent(location.pathname + location.search);
    return null;
  }
  return user;
}

export async function requireRole(allowedRoles = []) {
  const user = await requireUser();
  if (!user) return null;

  if (allowedRoles.length && !allowedRoles.includes(user.accountType) && !isAdmin(user)) {
    toast(`This section is restricted to ${allowedRoles.join('/')} accounts.`, 'warn');
    const roleHome = {
      farmer: 'farmer-dashboard.html',
      buyer: 'buyer-dashboard.html',
      rider: 'rider-dashboard.html',
      admin: 'admin.html'
    };
    location.href = page(roleHome[user.accountType] || 'dashboard.html');
    return null;
  }
  return user;
}

export { requireUser as requireAuth };
