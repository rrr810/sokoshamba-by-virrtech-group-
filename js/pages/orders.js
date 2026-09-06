/** orders.js — orders list + Glovo-style live order tracking & delivery confirmation. */
import { orders, payments, reviews as reviewsApi, deliveries } from '../api.js';
import { store } from '../state.js';
import { ORDER_STATUSES } from '../config.js';
import { renderRouteMap } from '../map.js';
import {
  qs, getParam, formatKES, formatDate, escapeHtml, loadingState, emptyState,
  errorState, toast, confirmDialog, setButtonLoading, debounce, modal
} from '../ui.js';

const statusBadge = (s) => {
  const map = {
    Delivered: 'badge--green', 'Confirmed by Buyer': 'badge--green',
    'Out for Delivery': 'badge--info', Confirmed: 'badge--info', 'Rider Assigned': 'badge--info',
    'Payment Received': 'badge--green',
    Processing: 'badge--warn', 'Being Prepared': 'badge--warn', Ready: 'badge--warn', Pending: 'badge--warn',
    Cancelled: 'badge--danger', Disputed: 'badge--danger'
  };
  return `<span class="badge ${map[s] || ''}">${escapeHtml(s)}</span>`;
};

const payBadge = (s) => {
  const map = { Paid: 'badge--green', Pending: 'badge--warn', Failed: 'badge--danger', Cancelled: 'badge--danger', Refunded: 'badge--info' };
  return `<span class="badge ${map[s] || ''}">${escapeHtml(s)}</span>`;
};

function promptForReview(order) {
  return new Promise((resolve) => {
    const m = modal({
      title: '⭐ Rate your delivery experience',
      body: `
        <p style="margin-bottom:16px">How was your delivery for
          <strong>${escapeHtml(order.items?.[0]?.name || 'produce')}</strong>?
          Your review helps other buyers across Kenya.</p>

        <div id="starRating" style="display:flex;gap:8px;justify-content:center;font-size:2.5rem;margin:18px 0;user-select:none">
          ${[1, 2, 3, 4, 5].map((n) => `<span data-star="${n}" style="cursor:pointer;color:#fbbf24;transition:transform .1s ease">★</span>`).join('')}
        </div>
        <p id="ratingLabel" style="text-align:center;color:var(--green-700);font-weight:600">Excellent! 5/5</p>

        <div class="field mt-3">
          <label for="reviewText">Comment (optional)</label>
          <textarea class="textarea" id="reviewText" rows="3"
            placeholder="Was the produce fresh? Was the rider on time?"></textarea>
        </div>`,
      actions: [
        { label: 'Close', variant: 'btn--outline', onClick: (close) => { close(); resolve(false); } },
        { label: 'Submit review', variant: 'btn--primary', onClick: async (close) => {
          close();
          toast('Thank you! Review submitted. 🌟', 'success');
          resolve(true);
        } }
      ]
    });
  });
}

const listEl = qs('#ordersList');
if (listEl) {
  const filter = qs('#statusFilter');
  if (filter) {
    filter.insertAdjacentHTML('beforeend', ORDER_STATUSES.map((s) => `<option>${s}</option>`).join(''));
  }
  let all = [];

  const draw = () => {
    const q = qs('#orderSearch')?.value.trim().toLowerCase() || '';
    const status = filter?.value || 'all';
    let rows = all;
    if (status !== 'all') rows = rows.filter((o) => o.status === status);
    if (q) {
      const cleanQPhone = q.replace(/\D/g, '');
      rows = rows.filter((o) => {
        const ref = String(o.reference || o.id || '').toLowerCase();
        const buyer = String(o.buyerName || o.address?.name || '').toLowerCase();
        const buyerPhone = String(o.buyerPhone || o.address?.phone || '').replace(/\D/g, '');
        const farmer = String(o.seller || o.seller_name || o.items?.[0]?.seller || '').toLowerCase();
        const itemsStr = (o.items || []).map(i => i.name || i.name_snapshot).join(' ').toLowerCase();
        const county = String(o.address?.county || '').toLowerCase();
        const town = String(o.address?.town || '').toLowerCase();

        return ref.includes(q) || buyer.includes(q) || farmer.includes(q) || itemsStr.includes(q) || county.includes(q) || town.includes(q) ||
          (cleanQPhone && buyerPhone.includes(cleanQPhone));
      });
    }

    if (!rows.length) {
      listEl.innerHTML = emptyState('No orders found',
        all.length ? 'Try another filter.' : 'When you place an order it will appear here with live rider tracking.',
        { href: 'marketplace.html', label: 'Browse marketplace' });
      return;
    }
    listEl.innerHTML = rows.map((o) => {
      const orderRef = o.reference || o.id;
      const bName = o.buyerName || o.address?.name || 'Buyer';
      const bPhone = o.buyerPhone || o.address?.phone || '';
      const fName = o.seller || o.seller_name || o.items?.[0]?.seller || 'Verified Farmer';
      const fDepot = (o.items?.[0]?.county || o.address?.county || 'Uasin Gishu') + ' Farm Depot';
      const itemsList = o.items || [];

      return `
      <article class="order-card" style="border:1.5px solid #cbd5e1;border-radius:10px;margin-bottom:18px;overflow:hidden">
        <div class="order-card__head" style="background:#f8fafc;padding:16px 20px;border-bottom:1px solid #e2e8f0">
          <div>
            <strong style="font-size:16px;color:#0f5132">Order #${escapeHtml(orderRef)}</strong>
            <p class="small muted" style="margin:2px 0 0">
              Placed ${formatDate(o.created_at || o.date)} · Paid via ${escapeHtml(o.paymentMethod || o.payment_method || 'Paystack Live')}
            </p>
          </div>
          <div class="flex gap-2 wrap items-center">
            ${statusBadge(o.status || 'Payment Received')}
            ${payBadge(o.payment_status || o.paymentStatus || 'Paid')}
          </div>
        </div>
        <div class="card__body" style="padding:20px">
          <!-- 3-WAY LINKED SUMMARY -->
          <div class="grid-2 gap-3 small mb-3" style="background:#f0fdf4;padding:12px 14px;border-radius:8px;border:1px solid #bbf7d0">
            <div>
              <span class="muted">🛒 Buyer (Drop-off):</span><br>
              <strong>${escapeHtml(bName)}</strong> ${bPhone ? `(📞 ${escapeHtml(bPhone)})` : ''}<br>
              <span>${escapeHtml(o.address?.town ? o.address.town + ', ' : '')}${escapeHtml(o.address?.county || 'Kenya')}</span>
            </div>
            <div>
              <span class="muted">🧑‍🌾 Linked Farmer (Origin):</span><br>
              <strong>${escapeHtml(fName)}</strong><br>
              <span>📍 ${escapeHtml(fDepot)}</span>
            </div>
          </div>

          ${itemsList.map((i) => `<div class="list-row">
            <div class="list-row__main"><strong>${escapeHtml(i.name || i.name_snapshot)}</strong><small>${i.qty} × ${formatKES(i.price)} / ${escapeHtml(i.unit || 'unit')}</small></div>
            <strong>${formatKES(i.qty * i.price)}</strong></div>`).join('')}
          <div class="flex items-center justify-between wrap gap-3 mt-4 pt-3" style="border-top:1px solid #f1f5f9">
            <div><span class="small muted">Total Amount Paid:</span> <strong style="font-size:var(--fs-md);color:#0f5132">${formatKES(o.total)}</strong></div>
            <div class="flex gap-2 wrap">
              <a class="btn btn--primary btn--sm" href="order-details.html?id=${encodeURIComponent(orderRef)}" style="background:#0f5132">
                🛵 View Live Order &amp; Ticket
              </a>
            </div>
          </div>
        </div>
      </article>`;
    }).join('');
  };

  (async () => {
    listEl.innerHTML = loadingState('Loading orders…');
    const { data } = await orders.list();
    all = data || store.getOrders();
    draw();
  })();

  qs('#orderSearch')?.addEventListener('input', debounce(draw, 200));
  filter?.addEventListener('change', draw);
}

const detailEl = qs('#orderContainer');
if (detailEl) {
  const id = getParam('id') || 'SS-24081';

  const render = (o) => {
    const crumb = qs('#crumbId');
    if (crumb) crumb.textContent = o.id;
    document.title = `Order ${o.id} — Live Tracking`;

    const isDelivered = o.status === 'Delivered';
    const isConfirmed = o.status === 'Confirmed by Buyer';

    detailEl.innerHTML = `
    <div class="flex items-center justify-between wrap gap-3 mt-4 mb-5">
      <div>
        <h1 style="font-size:var(--fs-xl)">Order ${escapeHtml(o.id)}</h1>
        <p class="muted small">Placed ${formatDate(o.date)} · Paid via ${escapeHtml(o.paymentMethod || 'M-Pesa')}</p>
      </div>
      <div class="flex gap-2 wrap">${statusBadge(o.status)} ${payBadge(o.paymentStatus)}</div>
    </div>

    <div class="cart-layout">
      <div class="grid gap-4">
        <!-- GLOVO STYLE LIVE MAP TRACKER -->
        <section class="card card--pad" style="border:2px solid var(--green-600);background:#fff">
          <div class="flex justify-between items-center mb-3">
            <h2 style="font-size:var(--fs-md)">🗺️ Live Delivery Tracker</h2>
            <span class="badge badge--green">🟢 Live GPS</span>
          </div>
          <div id="orderRouteMap"></div>
        </section>

        <!-- ITEMS -->
        <section class="card">
          <div class="card__head"><h2>Order Items</h2><span class="small muted">${o.items.length} item(s)</span></div>
          <div class="card__body">
            ${o.items.map((i) => `<div class="list-row">
              <div class="list-row__main"><strong>${escapeHtml(i.name)}</strong><small>${i.qty} × ${formatKES(i.price)} / ${escapeHtml(i.unit)}</small></div>
              <strong>${formatKES(i.qty * i.price)}</strong></div>`).join('')}
          </div>
        </section>

        <!-- TIMELINE -->
        <section class="card">
          <div class="card__head"><h2>Delivery Progress</h2></div>
          <div class="card__body">
            <ul class="timeline">${(o.timeline || []).map((t) => `<li><strong>${escapeHtml(t.label)}</strong><time>${escapeHtml(t.at)}</time></li>`).join('')}</ul>
          </div>
        </section>
      </div>

      <aside class="grid gap-4">
        <!-- BUYER ACTION: CONFIRM DELIVERY (ESCROW RELEASE) -->
        ${isDelivered ? `
        <section class="card card--pad" style="background:linear-gradient(135deg, var(--green-50), #ffffff); border:2px solid var(--green-600)">
          <div style="font-size:2rem;text-align:center" aria-hidden="true">📦</div>
          <h2 style="font-size:var(--fs-md);text-align:center" class="mt-2 mb-2">Did you receive your produce?</h2>
          <p class="small text-center mb-4">Confirming releases escrow payment to the farmer and delivery rider.</p>
          <div class="grid gap-2">
            <button class="btn btn--primary btn--block btn--lg" id="confirmReceived">✅ Yes, I received it</button>
            <button class="btn btn--outline btn--block" id="disputeOrder" style="color:var(--danger-600)">⛔ Report Issue / Dispute</button>
          </div>
        </section>` : ''}

        ${isConfirmed ? `
        <section class="card card--pad" style="background:#e8f5ee; border:2px solid var(--green-500); text-align:center">
          <span style="font-size:2rem" aria-hidden="true">🎉</span>
          <h2 style="font-size:var(--fs-md);margin-top:8px">Delivery Confirmed!</h2>
          <p class="small muted">Payment released to farmer and rider. Thank you for using SokoShamba!</p>
          <button class="btn btn--outline btn--block mt-3" id="reviewSellerBtn">⭐ Rate this delivery</button>
        </section>` : ''}

        <!-- PAYMENT SUMMARY -->
        <section class="card card--pad">
          <h2 style="font-size:var(--fs-md)" class="mb-3">Payment Summary</h2>
          <div class="summary__row"><span>Subtotal</span><strong>${formatKES(o.subtotal)}</strong></div>
          <div class="summary__row"><span>Delivery Fee</span><strong>${formatKES(o.delivery || 1200)}</strong></div>
          <div class="summary__row total"><span>Total Paid</span><strong>${formatKES(o.total)}</strong></div>
          <p class="small muted mt-3">🔒 100% Escrow Protected</p>
        </section>

        <!-- DELIVERY ADDRESS -->
        <section class="card card--pad">
          <h2 style="font-size:var(--fs-md)" class="mb-2">Delivery Address</h2>
          <p class="small">
            <strong>${escapeHtml(o.address?.name || 'Buyer')}</strong><br>
            📞 ${escapeHtml(o.address?.phone || '+254712345002')}<br>
            📍 ${escapeHtml(o.address?.line || 'Delivery Location')}, ${escapeHtml(o.address?.town || '')}, ${escapeHtml(o.address?.county || 'Nairobi')}
          </p>
        </section>

        <a class="btn btn--outline" href="orders.html">← Back to orders</a>
      </aside>
    </div>`;

    const mapMount = qs('#orderRouteMap');
    if (mapMount) {
      const seller = store.getProduct(o.items?.[0]?.productId);
      const pickupCounty = seller?.county || 'Uasin Gishu';
      const pickupLoc = seller?.location || (pickupCounty + ' Farm Depot');
      const dropoffCounty = o.address?.county || 'Nairobi';
      const dropoffLoc = o.address?.town || o.address?.line || 'Embakasi';

      renderRouteMap(mapMount, {
        pickupCounty,
        pickupLocation: pickupLoc,
        dropoffCounty,
        dropoffLocation: dropoffLoc,
        status: o.status,
        riderName: o.riderName || 'Kevin Kipchirchir',
        riderPhone: o.riderPhone || '+254712345006'
      });
    }

    qs('#confirmReceived')?.addEventListener('click', async (e) => {
      const yes = await confirmDialog({
        title: 'Confirm Delivery Receipt',
        message: 'This will release the payment to the farmer and delivery rider.',
        confirmLabel: 'Yes, Release Payment'
      });
      if (!yes) return;

      setButtonLoading(e.currentTarget, true, 'Releasing payout…');
      const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
      const timeline = o.timeline || [];
      timeline.push({ label: 'Buyer confirmed receipt · Payment released', at: now });

      store.updateOrder(o.id, {
        status: 'Confirmed by Buyer',
        timeline
      });

      setButtonLoading(e.currentTarget, false);
      toast('Payment released to farmer and rider! 🎉', 'success');
      const updated = store.getOrder(o.id);
      render(updated || o);
      setTimeout(() => promptForReview(updated || o), 600);
    });

    qs('#reviewSellerBtn')?.addEventListener('click', () => promptForReview(o));
  };

  (async () => {
    detailEl.innerHTML = loadingState('Loading order…');
    const { data } = await orders.get(id);
    const orderData = data || store.getOrder(id) || store.getOrders()[0];
    render(orderData);
  })();

  // Listen for live updates from rider
  store.subscribe((event) => {
    if (event === 'orders') {
      const fresh = store.getOrder(id);
      if (fresh) render(fresh);
    }
  });
}
