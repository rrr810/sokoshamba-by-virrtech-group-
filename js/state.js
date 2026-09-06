/**
 * state.js — Single source of truth for client state.
 * Real data persisted to localStorage and synced with Supabase.
 */
import { KEYS, read, write, remove, seed } from './storage.js';

const listeners = new Set();

let broadcastChannel = null;
try {
  if (typeof BroadcastChannel !== 'undefined') {
    broadcastChannel = new BroadcastChannel('sokoshamba_realtime');
    broadcastChannel.onmessage = (msg) => {
      if (msg.data?.event) {
        emit(msg.data.event, msg.data.payload);
      }
    };
  }
} catch (_) {}

function emit(event, payload) {
  listeners.forEach((fn) => { try { fn(event, payload); } catch (e) { console.error(e); } });
  try {
    if (broadcastChannel && !payload?._fromBroadcast) {
      broadcastChannel.postMessage({ event, payload: { ...payload, _fromBroadcast: true } });
    }
  } catch (_) {}
}

function bootstrap() {
  seed(KEYS.products, []);
  seed(KEYS.orders, []);
  seed(KEYS.notifications, []);
  seed(KEYS.services, []);
  seed(KEYS.deliveryJobs, []);
  seed(KEYS.cart, []);
  seed(KEYS.favorites, []);
  seed(KEYS.savedArticles, []);
  seed(KEYS.settings, {
    emailOrders: true, emailMarketing: false, smsAlerts: true,
    priceAlerts: true, language: 'en', currency: 'KES', compactCards: false
  });
}
bootstrap();

export const store = {
  subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
  emit,

  /* -------------------------------------------------------- session */
  getUser() { return read(KEYS.session, null); },
  setUser(user) { write(KEYS.session, user); emit('user', user); },
  clearUser() { write(KEYS.session, null); emit('user', null); },
  getUsers() { return read(KEYS.users, []); },
  setUsers(list) { write(KEYS.users, list); emit('users', list); },

  /* ------------------------------------------------------- products */
  getProducts() { return read(KEYS.products, []); },
  setProducts(list) { write(KEYS.products, list); emit('products', list); },
  getProduct(id) { return this.getProducts().find((p) => p.id === id) || null; },
  addProduct(product) {
    const list = this.getProducts();
    list.unshift(product);
    this.setProducts(list);
    return product;
  },
  /** Insert or update-in-place a product by id (used by Supabase-backed fetch). */
  upsertProduct(product) {
    const list = this.getProducts();
    const idx = list.findIndex((p) => p.id === product.id);
    if (idx === -1) list.unshift(product); else list[idx] = { ...list[idx], ...product };
    this.setProducts(list);
    return product;
  },
  updateProduct(id, patch) {
    const list = this.getProducts().map((p) => (p.id === id ? { ...p, ...patch } : p));
    this.setProducts(list);
    return list.find((p) => p.id === id);
  },
  deleteProduct(id) { this.setProducts(this.getProducts().filter((p) => p.id !== id)); },

  /* ----------------------------------------------------------- cart */
  getCart() { return read(KEYS.cart, []); },
  setCart(items) { write(KEYS.cart, items); emit('cart', items); },
  cartCount() { return this.getCart().reduce((n, i) => n + i.qty, 0); },

  /* ------------------------------------------------------- favorites */
  getFavorites() { return read(KEYS.favorites, []); },
  isFavorite(id) { return this.getFavorites().includes(id); },
  toggleFavorite(id) {
    const favs = this.getFavorites();
    const next = favs.includes(id) ? favs.filter((f) => f !== id) : [...favs, id];
    write(KEYS.favorites, next);
    emit('favorites', next);
    return next.includes(id);
  },

  /* -------------------------------------------------- saved articles */
  getSavedArticles() { return read(KEYS.savedArticles, []); },
  toggleSavedArticle(id) {
    const list = this.getSavedArticles();
    const next = list.includes(id) ? list.filter((a) => a !== id) : [...list, id];
    write(KEYS.savedArticles, next);
    emit('saved-articles', next);
    return next.includes(id);
  },

  /* --------------------------------------------------------- orders */
  getOrders() { return read(KEYS.orders, []); },
  setOrders(list) { write(KEYS.orders, list); emit('orders', list); },
  addOrder(order) { const l = this.getOrders(); l.unshift(order); this.setOrders(l); return order; },
  getOrder(id) {
    if (!id) return null;
    const cleanId = String(id).trim().toLowerCase();
    return this.getOrders().find((o) =>
      o.id === id || o.reference === id ||
      String(o.id).toLowerCase() === cleanId ||
      String(o.reference).toLowerCase() === cleanId
    ) || null;
  },
  updateOrder(id, patch) {
    if (!id) return null;
    const cleanId = String(id).trim().toLowerCase();
    const list = this.getOrders().map((o) => {
      if (o.id === id || o.reference === id || String(o.id).toLowerCase() === cleanId || String(o.reference).toLowerCase() === cleanId) {
        return { ...o, ...patch };
      }
      return o;
    });
    this.setOrders(list);
    return this.getOrder(id);
  },

  /* -------------------------------------------------- delivery jobs */
  getDeliveryJobs() { return read(KEYS.deliveryJobs, []); },
  setDeliveryJobs(list) { write(KEYS.deliveryJobs, list); emit('delivery-jobs', list); },
  addDeliveryJob(job) {
    const l = this.getDeliveryJobs();
    l.unshift(job);
    this.setDeliveryJobs(l);
    return job;
  },
  updateDeliveryJob(id, patch) {
    const list = this.getDeliveryJobs().map((j) => (j.id === id ? { ...j, ...patch } : j));
    this.setDeliveryJobs(list);
    return list.find((j) => j.id === id);
  },

  /* ------------------------------------------------------- services */
  getServices() { return read(KEYS.services, []); },
  addService(svc) { const l = this.getServices(); l.unshift(svc); write(KEYS.services, l); emit('services', l); return svc; },

  /* -------------------------------------------------- notifications */
  getNotifications() { return read(KEYS.notifications, []); },
  setNotifications(list) { write(KEYS.notifications, list); emit('notifications', list); },
  unreadCount() { return this.getNotifications().filter((n) => !n.read).length; },
  pushNotification(n) {
    const list = this.getNotifications();
    list.unshift({
      id: 'ntf-' + Date.now(), read: false,
      at: new Date().toISOString().slice(0, 16).replace('T', ' '),
      ...n
    });
    this.setNotifications(list);
  },
  markRead(id) { this.setNotifications(this.getNotifications().map((n) => (n.id === id ? { ...n, read: true } : n))); },
  markAllRead() { this.setNotifications(this.getNotifications().map((n) => ({ ...n, read: true }))); },

  /* ------------------------------------------------------- settings */
  getSettings() { return read(KEYS.settings, {}); },
  updateSettings(patch) {
    const next = { ...this.getSettings(), ...patch };
    write(KEYS.settings, next); emit('settings', next); return next;
  },

  /* --------------------------------------------------------- drafts */
  getDrafts() { return read(KEYS.drafts, []); },
  saveDraft(draft) {
    const list = this.getDrafts().filter((d) => d.id !== draft.id);
    list.unshift(draft); write(KEYS.drafts, list); emit('drafts', list); return draft;
  },
  deleteDraft(id) { write(KEYS.drafts, this.getDrafts().filter((d) => d.id !== id)); emit('drafts', null); }
};

/** Keep tabs in sync. */
window.addEventListener('storage', (e) => {
  if (e.key && e.key.startsWith('sokoshamba:')) emit('external', e.key);
});
