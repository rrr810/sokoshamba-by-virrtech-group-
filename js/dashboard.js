/**
 * dashboard.js — Shared dashboard shell + role-specific views for Farmer, Buyer, Rider, Supplier.
 * SokoShamba by VirrTech
 */
import { products, orders, wallet, adminService, deliveries } from './api.js';
import { store } from './state.js';
import { getSupabase } from './supabase-client.js';
import { calculateOrderFinancials } from './pricing.js';
import {
  qs, qsa, formatKES, formatNumber, formatDate, escapeHtml, loadingState,
  emptyState, initials, page, toast, confirmDialog, setButtonLoading
} from './ui.js';

const ROLE_LABEL = {
  farmer: 'Farmer',
  buyer: 'Buyer',
  supplier: 'Supplier',
  service: 'Service Provider',
  rider: 'Rider / Transporter',
  admin: 'Administrator'
};

export function renderSidebar(user, active) {
  const common = [
    ['Overview', 'dashboard.html', '📊'],
    ['Marketplace', 'marketplace.html', '🛒'],
    ['My Orders', 'orders.html', '📦'],
    ['Help & FAQ', 'help.html', '❓']
  ];
  const byRole = {
    farmer: [
      ['Farmer Dashboard', 'farmer-dashboard.html', '🧑‍🌾'],
      ['Add Product', 'sell.html', '➕'],
      ['Farm Calculator', 'calculator.html', '🧮'],
      ['Market Prices', 'market-prices.html', '📈'],
      ['Advisory Guides', 'advisory.html', '📚']
    ],
    buyer: [
      ['Buyer Dashboard', 'buyer-dashboard.html', '🛍️'],
      ['My Orders', 'orders.html', '📦'],
      ['Marketplace', 'marketplace.html', '🛒'],
      ['Market Prices', 'market-prices.html', '📈']
    ],
    supplier: [
      ['Supplier Dashboard', 'supplier-dashboard.html', '🏪'],
      ['Add Product', 'sell.html', '➕'],
      ['Market Prices', 'market-prices.html', '📈']
    ],
    rider: [
      ['Rider Hub', 'rider-dashboard.html', '🛵'],
      ['Available Jobs', 'rider-dashboard.html#available', '📦'],
      ['Active Routes', 'rider-dashboard.html#active', '🗺️'],
      ['Earnings', 'rider-dashboard.html#earnings', '💰']
    ],
    service: [
      ['Provider Home', 'service-dashboard.html', '🚜'],
      ['Services Directory', 'services.html', '🧰']
    ],
    admin: [
      ['Admin Console', 'admin.html', '🛡️']
    ]
  };
  const account = [
    ['Profile', 'profile.html', '👤'],
    ['Settings', 'settings.html', '⚙️']
  ];

  const roleNav = byRole[user.accountType] || byRole.farmer;
  const link = ([label, href, icon]) =>
    `<a href="${href}"${href.split('#')[0] === active ? ' class="active" aria-current="page"' : ''}><span aria-hidden="true">${icon}</span>${label}</a>`;

  return `
  <aside class="dash-side" aria-label="Dashboard navigation">
    <div class="dash-side__user">
      <div class="avatar">${initials(user.fullName || user.email || 'User')}</div>
      <div><strong>${escapeHtml(user.fullName || user.email || 'User')}</strong><span>${ROLE_LABEL[user.accountType] || user.accountType}</span></div>
    </div>
    <nav class="dash-nav">
      <p class="group-label">Workspace</p>
      ${roleNav.map(link).join('')}
      <p class="group-label">General</p>
      ${common.map(link).join('')}
      <p class="group-label">Account</p>
      ${account.map(link).join('')}
    </nav>
  </aside>`;
}

const statCard = (label, value, meta, mod = '') =>
  `<div class="stat ${mod}"><p class="stat__label">${label}</p><p class="stat__value">${value}</p><p class="stat__meta">${meta}</p></div>`;

/* ---------------------------------------------------- 1. FARMER DASHBOARD */
export async function farmerView(user) {
  let myProducts = [];
  let myOrders = [];

  try {
    const sb = await getSupabase();
    if (sb) {
      const [pRes, oRes] = await Promise.all([
        sb.from('products').select('*').order('created_at', { ascending: false }),
        sb.from('orders').select('*').order('created_at', { ascending: false })
      ]);
      if (pRes.data && pRes.data.length) myProducts = pRes.data;
      if (oRes.data && oRes.data.length) myOrders = oRes.data;
    }
  } catch (_) {}

  // Fallback to local store products
  if (!myProducts.length) {
    myProducts = store.getProducts();
  }

  // Merge any local orders placed in browser
  const localOrders = store.getOrders() || [];
  localOrders.forEach(lo => {
    const exists = myOrders.some(o => o.reference === lo.reference || o.id === lo.id || o.reference === lo.id);
    if (!exists) {
      myOrders.unshift(lo);
    }
  });

  const totalSales = myOrders.filter(o => o.payment_status === 'Paid' || o.paymentStatus === 'Paid')
    .reduce((sum, o) => sum + Number(o.subtotal || o.total || 0), 0);
  
  const estimatedPayout = Math.round(totalSales * 0.95);

  // Active / pending orders requiring farmer preparation
  const pendingOrders = myOrders.filter(o => o.status !== 'Confirmed by Buyer' && o.status !== 'Delivered' && o.status !== 'Collected by Buyer');

  return `
  <div class="dash-header flex justify-between items-center wrap gap-3 mb-5">
    <div>
      <h1 style="font-size:var(--fs-xl)">Farmer Business Hub 🧑‍🌾</h1>
      <p class="muted small">Welcome back, <strong>${escapeHtml(user.fullName || 'Ryan Lagat')}</strong> · Location: <strong>${escapeHtml(user.county || 'Uasin Gishu')}</strong></p>
    </div>
    <div class="flex gap-2">
      <a class="btn btn--primary" href="sell.html">➕ Add Produce Listing</a>
    </div>
  </div>

  <div class="stat-grid mb-6">
    ${statCard('Total Sales', formatKES(totalSales), 'Gross produce sales')}
    ${statCard('Net Farmer Earnings (95%)', formatKES(estimatedPayout), 'After 5% platform commission', 'stat--info')}
    ${statCard('Active Produce Listings', formatNumber(myProducts.length), 'Available on marketplace', 'stat--gold')}
    ${statCard('Buyer Orders Received', formatNumber(myOrders.length), 'Total orders to date', 'stat--info')}
  </div>

  <!-- INCOMING BUYER ORDERS & PREPARATION WORKFLOW -->
  <section class="card mb-6" style="border:2px solid var(--green-600);background:#fff">
    <div class="card__head flex justify-between items-center wrap gap-2" style="background:var(--green-50)">
      <div>
        <h2 style="color:var(--green-950);font-size:var(--fs-md)">📦 Buyer Orders &amp; Fulfillment (${myOrders.length})</h2>
        <span class="small muted">Prepare produce for collection or local rider dispatch.</span>
      </div>
      <span class="badge badge--green">${pendingOrders.length} Pending Preparation</span>
    </div>
    <div class="card__body">
      ${myOrders.length ? `
        <div class="grid gap-4">
          ${myOrders.map(o => {
            const orderRef = o.reference || o.id;
            const isPickup = o.deliveryType === 'pickup' || o.address?.type === 'pickup' || String(o.delivery_type).toLowerCase() === 'pickup' || (o.address?.line && o.address.line.includes('Self-Pickup'));
            const buyerName = o.buyerName || o.address?.name || 'Buyer';
            const buyerPhone = o.buyerPhone || o.address?.phone || '+254740793959';
            const items = o.items || [{ name: 'Produce Cargo', qty: 1, unit: 'bag', price: o.subtotal || o.total }];
            const fin = calculateOrderFinancials({ subtotal: o.subtotal || o.total });
            const netPayout = o.farmer_net_payout || fin.farmerNetPayout;

            const isReady = o.status === 'Ready for Collection' || o.status === 'Being Prepared';
            const isComplete = o.status === 'Confirmed by Buyer' || o.status === 'Delivered' || o.status === 'Collected by Buyer';

            return `
            <div class="card card--pad" style="background:#f8fafc;border:1px solid #e2e8f0;border-left:5px solid ${isComplete ? 'var(--green-600)' : isReady ? '#2563eb' : '#eab308'}">
              <div class="flex justify-between items-center wrap gap-2 mb-3">
                <div>
                  <strong style="font-size:var(--fs-md)">Order ${escapeHtml(orderRef)}</strong>
                  <span class="badge ${isPickup ? 'badge--green' : 'badge--light'} ml-2">
                    ${isPickup ? '🧑‍🌾 Self-Pickup' : '🚚 Home Delivery'}
                  </span>
                  <span class="badge badge--green ml-1">✅ Paid</span>
                </div>
                <div class="price" style="color:var(--green-800);font-size:var(--fs-md)">
                  ${formatKES(netPayout)} <small style="font-size:11px;color:var(--ink-500)">your net (95%)</small>
                </div>
              </div>

              <div class="grid-2 gap-3 small mb-3">
                <div>
                  <span class="muted">Fulfillment Mode:</span> <strong>🚚 SokoShamba Managed Delivery</strong><br>
                  <span class="muted">Pickup Origin:</span> <strong>${escapeHtml(user.county || 'Uasin Gishu')} Farm Depot</strong><br>
                  <span class="muted">Escrow Payout:</span> <strong style="color:var(--green-800)">${formatKES(netPayout)} (95% Net)</strong>
                </div>
                <div>
                  <span class="muted">Produce to Package:</span><br>
                  ${items.map(i => `<strong>${escapeHtml(i.name || i.name_snapshot)}</strong> (${i.qty} ${escapeHtml(i.unit || 'unit')})`).join(', ')}<br>
                  <span class="muted">Status:</span> <strong style="color:${isComplete ? 'var(--green-700)' : '#d97706'}">${escapeHtml(o.status || 'Payment Received')}</strong>
                </div>
              </div>

              <!-- ACTION BAR (STRICT PRIVACY: ALL DISPATCH COORDINATED BY SOKOSHAMBA OPERATIONS) -->
              <div class="flex justify-between items-center wrap gap-2 pt-3" style="border-top:1px solid var(--border-light)">
                <div class="flex gap-2">
                  <a class="btn btn--outline btn--sm" href="tel:+254740793959">📞 Call Ops (+254 740 793 959)</a>
                  <a class="btn btn--primary btn--sm" href="https://wa.me/254740793959?text=Hi%20SokoShamba%20Operations!%20Farmer%20updating%20on%20Order%20${encodeURIComponent(orderRef)}" target="_blank" rel="noopener" style="background:#25D366;border-color:#25D366">💬 WhatsApp Ops</a>
                </div>
                <div class="flex gap-2 items-center">
                  ${!isReady && !isComplete ? `
                    <button class="btn btn--primary btn--sm" data-farmer-ready-rider="${escapeHtml(orderRef)}" style="background:#0f5132;font-weight:700">
                      📦 Mark as Prepared for Rider
                    </button>
                  ` : (!isComplete ? `
                    <span class="badge badge--info" style="padding:6px 12px">🛵 Rider Assigned &amp; In Transit</span>
                  ` : `
                    <span class="badge badge--green" style="padding:6px 12px">✅ Delivered &amp; Completed</span>
                  `)}
                  <a class="btn btn--outline btn--sm" href="order-details.html?id=${encodeURIComponent(orderRef)}">View Tracking</a>
                </div>
              </div>
            </div>`;
          }).join('')}
        </div>
      ` : `
        <div style="padding:28px;text-align:center">
          <p class="muted small">No orders received yet. When buyers purchase your produce, their orders will appear here for preparation.</p>
        </div>
      `}
    </div>
  </section>

  <!-- FARMER PAYOUT STATEMENT & TRANSACTION LEDGER -->
  <section class="card mb-6" style="border:1.5px solid var(--green-600);background:#fff">
    <div class="card__head flex justify-between items-center wrap gap-2" style="background:#f0fdf4">
      <div>
        <h2 style="color:var(--green-950);font-size:var(--fs-md)">💳 SokoShamba Payout Statement &amp; Transaction Ledger</h2>
        <p class="small muted">Audited record of all produce sales, 5% platform commission deductions, and 3-day M-Pesa disbursements from SokoShamba Ltd.</p>
      </div>
      <div class="price" style="color:var(--green-800);font-size:var(--fs-md)">
        Total Earnings: <strong>${formatKES(estimatedPayout)}</strong>
      </div>
    </div>
    <div class="card__body">
      ${myOrders.length ? `
        <div class="table-wrap"><table class="data">
          <thead><tr><th>Date</th><th>Order Ref</th><th>Produce Description</th><th>Gross Sale</th><th>Commission (5%)</th><th>Net Payout (95%)</th><th>Statement Status</th></tr></thead>
          <tbody>
            ${myOrders.map(o => {
              const fin = calculateOrderFinancials({ subtotal: o.subtotal || o.total });
              const subtotal = Number(o.subtotal || fin.subtotal);
              const comm = Number(o.farmer_commission || o.farmerCommission || fin.farmerCommission);
              const netPayout = Number(o.farmer_net_payout || o.farmerNetPayout || fin.farmerNetPayout);
              const orderId = o.reference || o.id;
              const isPaidOut = o.payout_status === 'paid' || o.payoutStatus === 'paid';
              const itemsDesc = (o.items || []).map(i => `${i.name || i.name_snapshot} (${i.qty} ${i.unit || ''})`).join(', ') || 'Produce Harvest';

              return `
              <tr>
                <td>${formatDate(o.created_at || o.date)}</td>
                <td><strong>${escapeHtml(orderId)}</strong></td>
                <td><small>${escapeHtml(itemsDesc)}</small></td>
                <td>${formatKES(subtotal)}</td>
                <td><span class="small" style="color:var(--danger-600)">-${formatKES(comm)}</span></td>
                <td><strong style="color:var(--green-800)">+${formatKES(netPayout)}</strong></td>
                <td>
                  ${isPaidOut ? `
                    <span class="badge badge--green" title="Disbursed by SokoShamba Ltd">
                      ✅ Paid by SokoShamba via M-Pesa
                    </span>
                    <br><small class="muted">Ref: ${escapeHtml(o.mpesa_receipt || 'SK' + String(orderId).replace(/\D/g, '') + 'K')}</small>
                  ` : `
                    <span class="badge badge--warn" title="Held in SokoShamba Escrow">
                      ⏳ Escrow Pending (3-Day SLA)
                    </span>
                    <br><small class="muted">Settles after buyer receipt</small>
                  `}
                </td>
              </tr>`;
            }).join('')}
          </tbody>
        </table></div>
      ` : '<p class="muted small" style="padding:24px;text-align:center">No transaction records yet. As buyers purchase your produce, your official statement ledger will populate here.</p>'}
    </div>
  </section>

  <!-- MY PRODUCE LISTINGS -->
  <section class="card mb-6">
    <div class="card__head flex justify-between items-center wrap gap-2">
      <h2>🌾 My Produce Listings (${myProducts.length})</h2>
      <a class="btn btn--outline btn--sm" href="sell.html">➕ List New Product</a>
    </div>
    <div class="card__body">
      ${myProducts.length ? `
        <div class="table-wrap"><table class="data">
          <thead><tr><th>Produce</th><th>Category</th><th>Price / Unit</th><th>Farmer Payout (95%)</th><th>Available Stock</th><th>Status</th><th>Action</th></tr></thead>
          <tbody>
            ${myProducts.map(p => `
              <tr>
                <td><strong>${escapeHtml(p.name)}</strong></td>
                <td>${escapeHtml(p.category_id || p.category || 'Produce')}</td>
                <td>${formatKES(p.price)} / ${escapeHtml(p.unit)}</td>
                <td><strong style="color:var(--green-800)">${formatKES(Math.round(p.price * 0.95))}</strong></td>
                <td>${formatNumber(p.quantity)} ${escapeHtml(p.unit)}</td>
                <td><span class="badge badge--green">Live</span></td>
                <td><a class="btn btn--outline btn--sm" href="sell.html?edit=${encodeURIComponent(p.id)}">Edit</a></td>
              </tr>
            `).join('')}
          </tbody>
        </table></div>
      ` : `
        <div style="padding:32px;text-align:center">
          <div style="font-size:3rem;margin-bottom:10px" aria-hidden="true">🌱</div>
          <h3>No products listed yet</h3>
          <p class="muted small mb-4">Start selling your harvest directly to verified buyers across Kenya.</p>
          <a class="btn btn--primary" href="sell.html">List Your First Produce Now</a>
        </div>
      `}
    </div>
  </section>

  <!-- AGRIBUSINESS TOOLS -->
  <section class="card card--pad" style="background:#f0fdf4;border-color:var(--green-400)">
    <h2 style="font-size:var(--fs-md);margin-bottom:8px">🛠️ Farm Management Tools</h2>
    <p class="small muted mb-4">Calculate crop production budgets, check regional market prices, and read agronomist guides.</p>
    <div class="flex gap-3 wrap">
      <a class="btn btn--outline btn--sm" href="calculator.html">🧮 Farm Cost Calculator</a>
      <a class="btn btn--outline btn--sm" href="market-prices.html">📈 Regional Market Prices</a>
      <a class="btn btn--outline btn--sm" href="advisory.html">📚 Agronomy Guides</a>
    </div>
  </section>
  `;
}

/* ---------------------------------------------------- 2. BUYER DASHBOARD */
export async function buyerView(user) {
  let myOrders = store.getOrders().filter(o => o.buyer_id === user?.id || o.userId === user?.id || !o.seller_id);
  
  return `
  <div class="dash-header flex justify-between items-center wrap gap-3 mb-5">
    <div>
      <h1 style="font-size:var(--fs-xl)">Buyer Dashboard 🛒</h1>
      <p class="muted small">Source produce directly from verified Kenyan farmers · <strong>${escapeHtml(user.fullName || 'Buyer')}</strong></p>
    </div>
    <a class="btn btn--primary" href="marketplace.html">Browse Marketplace</a>
  </div>

  <div class="stat-grid mb-6">
    ${statCard('My Orders', formatNumber(myOrders.length), 'Total orders placed')}
    ${statCard('Active Deliveries', formatNumber(myOrders.filter(o => o.status === 'Out for Delivery' || o.status === 'Rider Assigned').length), 'On the way to you', 'stat--info')}
    ${statCard('Saved Items', formatNumber(store.getFavorites().length), 'Favorite produce', 'stat--gold')}
  </div>

  <section class="card mb-6">
    <div class="card__head flex justify-between items-center wrap gap-2">
      <h2>📦 My Recent Orders (${myOrders.length})</h2>
      <a class="btn btn--outline btn--sm" href="orders.html">View All</a>
    </div>
    <div class="card__body">
      ${myOrders.length ? `
        <div class="table-wrap"><table class="data">
          <thead><tr><th>Order Ref</th><th>Date</th><th>Total Paid</th><th>Payment</th><th>Status</th><th>Action</th></tr></thead>
          <tbody>
            ${myOrders.map(o => `
              <tr>
                <td><strong>${escapeHtml(o.reference || o.id)}</strong></td>
                <td>${formatDate(o.created_at || o.date)}</td>
                <td><strong>${formatKES(o.total)}</strong></td>
                <td><span class="badge badge--green">${escapeHtml(o.payment_status || o.paymentStatus || 'Paid')}</span></td>
                <td><span class="badge badge--info">${escapeHtml(o.status || 'Processing')}</span></td>
                <td><a class="btn btn--outline btn--sm" href="order-details.html?id=${encodeURIComponent(o.reference || o.id)}">Track</a></td>
              </tr>
            `).join('')}
          </tbody>
        </table></div>
      ` : emptyState('No orders placed yet', 'Browse fresh produce directly from farmers on the marketplace.', { href: 'marketplace.html', label: 'Start Shopping' })}
    </div>
  </section>`;
}

/* ---------------------------------------------------- 3. RIDER DASHBOARD */
export async function riderView(user) {
  let availableJobs = [];
  let activeJobs = [];
  let completedJobs = [];
  let earn = { total: 0, released: 0, pending: 0, jobs: 0 };

  try {
    const [avRes, acRes, compRes, earnRes] = await Promise.all([
      deliveries.available(),
      deliveries.myActive(),
      deliveries.myCompleted(),
      deliveries.earnings()
    ]);
    if (avRes?.data) availableJobs = avRes.data;
    if (acRes?.data) activeJobs = acRes.data;
    if (compRes?.data) completedJobs = compRes.data;
    if (earnRes?.data) earn = earnRes.data;
  } catch (_) {}

  return `
  <div class="dash-header flex justify-between items-center wrap gap-3 mb-5">
    <div>
      <h1 style="font-size:var(--fs-xl)">Rider Logistics Hub 🛵</h1>
      <p class="muted small">${escapeHtml(user?.fullName || 'Rider')} · Active in <strong>${escapeHtml(user?.county || 'Uasin Gishu')}</strong></p>
    </div>
    <span class="badge badge--green" style="font-size:13px;padding:6px 14px">🟢 Online &amp; Ready</span>
  </div>

  <div class="stat-grid mb-6">
    ${statCard('Total Earned', formatKES(earn.total || 0), 'Completed delivery payouts')}
    ${statCard('Available Payout', formatKES(earn.released || 0), 'Instant release', 'stat--info')}
    ${statCard('Active Deliveries', formatNumber(activeJobs.length), 'Trip in progress', activeJobs.length ? 'stat--gold' : '')}
    ${statCard('Incoming Jobs', formatNumber(availableJobs.length), 'Available in pool', 'stat--info')}
  </div>

  <section class="card mb-6">
    <div class="card__head flex justify-between items-center wrap gap-2">
      <h2>📦 Available Delivery Jobs Pool (${availableJobs.length})</h2>
      <a class="btn btn--outline btn--sm" href="rider-dashboard.html">Open Full Rider Hub</a>
    </div>
    <div class="card__body">
      ${availableJobs.length ? `
        <div class="grid gap-4">
          ${availableJobs.map((j) => `
            <div class="card card--pad" style="border-left:4px solid var(--green-600);box-shadow:var(--shadow-sm)">
              <div class="flex justify-between items-center wrap gap-2 mb-2">
                <strong>Job ${escapeHtml(j.id)}</strong>
                <strong style="color:var(--green-800)">${formatKES(j.rider_earns || 315)} payout</strong>
              </div>
              <p class="small muted">Pickup: <strong>${escapeHtml(j.pickup_location || 'Farm Depot')}</strong> ➔ Dropoff: <strong>${escapeHtml(j.dropoff_location || 'Buyer Address')}</strong></p>
              <div class="mt-3">
                <a class="btn btn--primary btn--sm" href="rider-dashboard.html">View &amp; Accept on Rider Hub</a>
              </div>
            </div>
          `).join('')}
        </div>
      ` : '<p class="muted small" style="padding:24px;text-align:center">No pending delivery jobs in the pool right now.</p>'}
    </div>
  </section>`;
}

/* ---------------------------------------------------- WIRE ACTIONS */
function wireFarmerActions(user) {
  // Mark Ready for Pickup (Self-Pickup)
  qsa('[data-farmer-ready-pickup]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const orderRef = btn.dataset.farmerReadyPickup;
      setButtonLoading(btn, true, 'Updating…');
      try {
        const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
        const order = store.getOrders().find(o => o.id === orderRef || o.reference === orderRef);
        const timeline = order?.timeline || [];
        timeline.push({ label: 'Farmer packaged produce · Ready for pickup at farm depot', at: now });

        store.updateOrder(order?.id || orderRef, {
          status: 'Ready',
          timeline
        });

        // Non-blocking background database sync
        getSupabase().then(sb => {
          if (!sb) return;
          const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(orderRef);
          if (isUuid) sb.from('orders').update({ status: 'Ready', timeline }).eq('id', orderRef);
          else sb.from('orders').update({ status: 'Ready', timeline }).eq('reference', orderRef);
        }).catch(err => console.warn('[farmer-ready-pickup] sync note:', err));

        store.pushNotification({
          type: 'order',
          title: `Order ${orderRef} Ready for Pickup`,
          body: 'Your produce is packaged and waiting for collection at the farm depot!'
        });

        toast(`✅ Order ${orderRef} marked as Ready for Pickup! Buyer has been notified.`, 'success');
        mountDashboard('farmer');
      } catch (err) {
        console.error('[farmer-ready-pickup]', err);
        toast('Unable to update status. Please try again.', 'warn');
      } finally {
        setButtonLoading(btn, false);
      }
    });
  });

  // Mark as Collected by Buyer
  qsa('[data-farmer-collected]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const orderRef = btn.dataset.farmerCollected;
      const yes = await confirmDialog({
        title: 'Confirm Produce Collection',
        message: `Has the buyer collected order ${orderRef} safely from your farm depot?`,
        confirmLabel: 'Yes, Collected'
      });
      if (!yes) return;

      setButtonLoading(btn, true, 'Confirming…');
      try {
        const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
        const order = store.getOrders().find(o => o.id === orderRef || o.reference === orderRef);
        const timeline = order?.timeline || [];
        timeline.push({ label: 'Produce handed over & collected by buyer at farm depot', at: now });

        store.updateOrder(order?.id || orderRef, {
          status: 'Confirmed by Buyer',
          timeline
        });

        getSupabase().then(sb => {
          if (!sb) return;
          const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(orderRef);
          if (isUuid) sb.from('orders').update({ status: 'Confirmed by Buyer', timeline }).eq('id', orderRef);
          else sb.from('orders').update({ status: 'Confirmed by Buyer', timeline }).eq('reference', orderRef);
        }).catch(err => console.warn('[farmer-collected] sync note:', err));

        toast(`🎉 Order ${orderRef} completed & handed over!`, 'success');
        mountDashboard('farmer');
      } catch (err) {
        console.error('[farmer-collected]', err);
        toast('Unable to complete collection update.', 'warn');
      } finally {
        setButtonLoading(btn, false);
      }
    });
  });

  // Mark Prepared for Rider (Home Delivery)
  qsa('[data-farmer-ready-rider]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const orderRef = btn.dataset.farmerReadyRider;
      setButtonLoading(btn, true, 'Updating…');
      try {
        const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
        const order = store.getOrders().find(o => o.id === orderRef || o.reference === orderRef);
        const timeline = order?.timeline || [];
        timeline.push({ label: 'Produce prepared & packaged by farmer · Waiting for rider pickup', at: now });

        // Update local state immediately with valid schema status 'Ready'
        store.updateOrder(order?.id || orderRef, {
          status: 'Ready',
          timeline
        });

        // Background Supabase update without blocking UI
        getSupabase().then(sb => {
          if (!sb) return;
          const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(orderRef);
          if (isUuid) sb.from('orders').update({ status: 'Ready', timeline }).eq('id', orderRef);
          else sb.from('orders').update({ status: 'Ready', timeline }).eq('reference', orderRef);
        }).catch(err => console.warn('[farmer-ready-rider] sync note:', err));

        toast(`📦 Order ${orderRef} marked as Prepared for Rider! Ready for transport pickup.`, 'success');
        mountDashboard('farmer');
      } catch (err) {
        console.error('[farmer-ready-rider]', err);
        toast('Unable to update preparation status.', 'warn');
      } finally {
        setButtonLoading(btn, false);
      }
    });
  });
}

/* ---------------------------------------------------- MAIN MOUNT */
export async function mountDashboard(forcedRole = '') {
  const root = qs('#dashRoot');
  const sideMount = qs('#dashSide');
  const user = store.getUser() || { fullName: 'Farmer', accountType: forcedRole || 'farmer', county: 'Uasin Gishu' };
  const role = forcedRole || user.accountType || 'farmer';

  if (sideMount) sideMount.outerHTML = renderSidebar({ ...user, accountType: role }, `${role}-dashboard.html`);
  if (!root) return;

  root.innerHTML = loadingState('Loading your dashboard…');

  try {
    if (role === 'farmer') {
      root.innerHTML = await farmerView(user);
      wireFarmerActions(user);
    } else if (role === 'buyer') {
      root.innerHTML = await buyerView(user);
    } else if (role === 'rider') {
      root.innerHTML = await riderView(user);
    } else {
      root.innerHTML = await farmerView(user);
      wireFarmerActions(user);
    }
  } catch (err) {
    console.error('[dashboard]', err);
    root.innerHTML = `<div class="card card--pad"><p>Unable to load dashboard.</p></div>`;
  }
}
