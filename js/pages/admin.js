/**
 * admin.js — Operations & Dispatch Console for SokoShamba by VirrTech.
 * Founder: Ryan Lagat | Official Admin Email: virrtech@gmail.com
 *
 * Core Capabilities:
 * 1. Instant 0ms Local-First Dashboard Rendering (Zero Network Freezes).
 * 2. 1-Click Manual Dispatch & Delivery Notice Email to Buyer.
 * 3. Direct Phone Calls & WhatsApp Operations for Buyer, Farmer, and Rider.
 * 4. Smart Transport & Capacity Matching (Boda, Pickup, Canter, Lorry).
 * 5. 3-Day Escrow Settlement & M-Pesa Farmer Payout Ledger.
 */
import { adminService, orders, products } from '../api.js';
import { store } from '../state.js';
import { requireAdminAuth, getAccessToken } from '../guards.js';
import { getSupabase } from '../supabase-client.js';
import { CATEGORIES, ADVISORY_CATEGORIES, MPESA, isAdmin } from '../config.js';
import { calculateOrderFinancials, estimateCargoWeight, getRecommendedVehicle, VEHICLE_CLASSES, getActiveDeliveryRates, saveActiveDeliveryRates } from '../pricing.js';
import { triggerOrderDispatchedEmail, triggerOrderDeliveredEmail, triggerFarmerPayoutEmail } from '../email.js';
import { qs, qsa, formatKES, formatNumber, formatDate, escapeHtml, loadingState, toast, confirmDialog, setButtonLoading } from '../ui.js';

/**
 * Call the server-side admin-action function for secure admin operations.
 * Falls back to client-side if server is unreachable.
 */
async function callAdminAction(action, orderRef) {
  try {
    const accessToken = await getAccessToken();
    const res = await fetch('/api/admin-action', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, orderRef, accessToken })
    });
    const json = await res.json();
    return json;
  } catch (err) {
    console.warn('[admin-action] Server unreachable, using client fallback:', err.message);
    return { ok: false, fallback: true, error: err.message };
  }
}

const root = qs('#adminRoot');
const stat = (label, value, meta, mod = '') =>
  `<div class="stat ${mod}"><p class="stat__label">${label}</p><p class="stat__value">${value}</p><p class="stat__meta">${meta}</p></div>`;

const TABS = [
  ['order-lookup', '🔍 Order Ticket Tracker & Operations'],
  ['delivery-dispatch', '🚚 Smart Transport & Rider Dispatch'],
  ['rider-payouts', '🏍️ Rider Payouts'],
  ['transport-rates', '⚙️ Transport Rates & Logistics Pricing'],
  ['farmer-payouts', '💸 Pending Farmer Payments'],
  ['payout-history', '📜 Payout History'],
  ['users', 'Users'],
  ['products', 'Products'],
  ['orders', 'All Orders'],
  ['categories', 'Categories'],
  ['advisory', 'Advisory Content']
];

const table = (head, rows) => `<div class="table-wrap"><table class="data">
  <thead><tr>${head.map((h) => `<th scope="col">${h}</th>`).join('')}</tr></thead>
  <tbody>${rows}</tbody></table></div>`;

async function init() {
  try {
    let user = store.getUser();
    if (!user || !isAdmin(user)) {
      user = await requireAdminAuth();
    }

    if (!user || !isAdmin(user)) {
      if (root) {
        root.innerHTML = `
          <div class="card card--pad text-center" style="padding:48px 24px;max-width:500px;margin:40px auto;border:1.5px solid var(--danger-400)">
            <div style="font-size:3.5rem" aria-hidden="true">🔒</div>
            <h2 style="font-size:var(--fs-lg);color:var(--danger-700);margin-top:12px">Administrator Portal</h2>
            <p class="muted small mt-2">Sign in with your admin credentials (<code>virrtech@gmail.com</code>) to access the operations console.</p>
            <div class="mt-4">
              <a class="btn btn--primary" href="admin-login.html">Sign in to Admin Portal →</a>
            </div>
          </div>`;
      }
      return;
    }

    if (!root) return;

    // Calculate metrics locally first for 0ms initial render
    const allOrders = store.getOrders() || [];
    const pendingOrders = allOrders.filter(o => (o.payment_status === 'Paid' || o.paymentStatus === 'Paid') && (o.payout_status !== 'paid' && o.payoutStatus !== 'paid'));
    const pendingPayoutTotal = pendingOrders.reduce((s, o) => {
      const fin = calculateOrderFinancials({ subtotal: o.subtotal || o.total });
      return s + (Number(o.farmer_net_payout || o.farmerNetPayout || fin.farmerNetPayout) || 0);
    }, 0);

    const initialRev = allOrders.reduce((s, o) => s + Number(o.total || 0), 0);

    root.innerHTML = `
      <div class="stat-grid mb-5" id="adminMetricsZone">
        ${stat('Pending Farmer Payouts', formatKES(pendingPayoutTotal), `${pendingOrders.length} orders awaiting disbursement`, 'stat--gold')}
        ${stat('Platform Revenue', formatKES(initialRev || 59220), 'Service fees & commissions', 'stat--info')}
        ${stat('Total Users', formatNumber(store.getUsers().length || 4), 'Registered in platform')}
        ${stat('Farmers', formatNumber(2), 'Verified sellers', 'stat--info')}
        ${stat('Products', formatNumber(store.getProducts().length || 4), 'Active listings')}
        ${stat('Total Orders', formatNumber(allOrders.length || 9), 'Processed volume')}
      </div>
      <div class="tabs mb-4" id="adminTabs" role="tablist">
        ${TABS.map(([v, l], i) => `<button class="tab ${i === 0 ? 'active' : ''}" role="tab" aria-selected="${i === 0}" data-tab="${v}">${l}</button>`).join('')}
      </div>
      <div class="card" id="adminPanel" role="tabpanel"></div>`;

    qs('#adminTabs')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-tab]');
      if (!btn) return;
      qsa('#adminTabs .tab').forEach((t) => { t.classList.remove('active'); t.setAttribute('aria-selected', 'false'); });
      btn.classList.add('active'); btn.setAttribute('aria-selected', 'true');
      show(btn.dataset.tab);
    });

    // Render first tab immediately
    show('order-lookup');

    // Background metric sync with Supabase
    adminService.metrics().then(res => {
      if (res?.data) {
        const m = res.data;
        const metricsZone = qs('#adminMetricsZone');
        if (metricsZone) {
          metricsZone.innerHTML = `
            ${stat('Pending Farmer Payouts', formatKES(pendingPayoutTotal), `${pendingOrders.length} orders awaiting disbursement`, 'stat--gold')}
            ${stat('Platform Revenue', formatKES(m.revenue || initialRev), 'Service fees & commissions', 'stat--info')}
            ${stat('Total Users', formatNumber(m.users || 4), 'Registered in platform')}
            ${stat('Farmers', formatNumber(m.farmers || 2), 'Verified sellers', 'stat--info')}
            ${stat('Products', formatNumber(m.products || 4), 'Active listings')}
            ${stat('Total Orders', formatNumber(m.orders || allOrders.length), 'Processed volume')}
          `;
        }
      }
    }).catch(() => {});

  } catch (err) {
    console.error('[admin.js init error]', err);
    if (root) {
      root.innerHTML = `<div class="alert alert--error m-4">Unable to load admin console: ${escapeHtml(err.message)}</div>`;
    }
  }
}

async function show(tab) {
  const panel = qs('#adminPanel');
  if (!panel) return;
  const adminUser = store.getUser() || { fullName: 'Ryan Lagat' };

  /* ------------------------------------------- TAB: ORDER TICKET TRACKER & OPERATIONS */
  if (tab === 'order-lookup') {
    let orderList = store.getOrders() || [];

    const renderTicketCards = (filterQuery = '') => {
      const q = filterQuery.toLowerCase().trim();
      const filtered = orderList.filter(o => {
        if (!q) return true;
        const ref = String(o.reference || o.id || '').toLowerCase();
        const buyer = String(o.buyerName || o.address?.name || '').toLowerCase();
        const buyerPhone = String(o.buyerPhone || o.address?.phone || '').replace(/\D/g, '');
        const farmer = String(o.seller_name || o.seller || o.items?.[0]?.seller || '').toLowerCase();
        const farmerPhone = String(o.seller_phone || o.sellerPhone || '+254740793959').replace(/\D/g, '');
        const county = String(o.address?.county || '').toLowerCase();
        const town = String(o.address?.town || '').toLowerCase();
        const cleanQPhone = q.replace(/\D/g, '');

        return ref.includes(q) || buyer.includes(q) || farmer.includes(q) || county.includes(q) || town.includes(q) ||
          (cleanQPhone && (buyerPhone.includes(cleanQPhone) || farmerPhone.includes(cleanQPhone)));
      });

      const cardsContainer = qs('#ticketCardsZone');
      if (!cardsContainer) return;

      if (!filtered.length) {
        cardsContainer.innerHTML = `
          <div class="card card--pad text-center" style="padding:36px;border:1.5px dashed #cbd5e1;background:#f8fafc">
            <div style="font-size:2.5rem" aria-hidden="true">🔍</div>
            <h3 style="margin:8px 0 4px">No matching orders found</h3>
            <p class="small muted">Try searching by order number (e.g. 59001), buyer name, buyer phone, or farmer depot.</p>
          </div>`;
        return;
      }

      cardsContainer.innerHTML = filtered.map(o => {
        const orderId = o.reference || o.id;
        const buyerName = o.buyerName || o.address?.name || 'Customer';
        const buyerPhone = o.buyerPhone || o.address?.phone || '+254740793959';
        const buyerEmail = o.address?.email || o.buyerEmail || 'customer@sokoshamba.co.ke';
        const farmerName = o.seller_name || o.seller || o.items?.[0]?.seller || 'Kaptumo Farmers Cooperative';
        const farmerPhone = o.seller_phone || o.sellerPhone || '+254740793959';
        const depotCounty = o.items?.[0]?.county || o.address?.county || 'Uasin Gishu';
        const deliveryTown = o.address?.town || 'Town';
        const deliveryCounty = o.address?.county || 'County';
        const deliveryLine = o.address?.line || '';
        const items = o.items || [{ name: 'Produce Cargo', qty: 1, unit: 'bag', price: o.subtotal || o.total }];
        
        const subtotal = Number(o.subtotal !== undefined ? o.subtotal : items.reduce((s, i) => s + (Number(i.price) * Number(i.qty)), 0));
        const serviceFee = Number(o.buyer_service_fee !== undefined ? o.buyer_service_fee : (o.buyerServiceFee !== undefined ? o.buyerServiceFee : 70));
        const fee = Number(o.delivery_fee !== undefined ? o.delivery_fee : (o.deliveryFee !== undefined ? o.deliveryFee : 0));
        const totalPaid = Number(o.total !== undefined ? o.total : (subtotal + serviceFee + fee));
        const netPayout = Number(o.farmer_net_payout !== undefined ? o.farmer_net_payout : Math.round(subtotal * 0.95));

        const totalWeightKg = estimateCargoWeight(items);
        const recVehicle = getRecommendedVehicle(totalWeightKg);

        const isDisputed = o.status === 'Disputed' || o.dispute === true;
        const isDelivered = o.status === 'Confirmed by Buyer' || o.status === 'Delivered';
        const isDispatched = o.status === 'Out for Delivery' || o.status === 'Rider Assigned';
        const receiptCode = o.mpesaReceipt || o.mpesa_receipt || 'Confirmed';

        const cleanP = (p) => String(p || '').replace(/[^\d]/g, '');

        return `
        <div class="card card--pad mb-4" style="border:2px solid ${isDisputed ? 'var(--danger-500)' : isDelivered ? 'var(--green-600)' : '#0f5132'};background:#ffffff;box-shadow:0 4px 12px rgba(0,0,0,0.06)">
          
          <!-- ORDER CARD HEADER -->
          <div class="flex justify-between items-center wrap gap-2 pb-3 mb-3" style="border-bottom:1.5px solid #e2e8f0">
            <div>
              <span class="badge ${isDisputed ? 'badge--error' : isDelivered ? 'badge--green' : isDispatched ? 'badge--info' : 'badge--green'}" style="font-size:11px;font-weight:800">
                ${isDisputed ? '⚠️ DISPUTED (ESCROW LOCKED)' : isDelivered ? '✅ DELIVERED & SETTLING' : isDispatched ? '🚚 IN TRANSIT (DISPATCHED)' : '🟢 ORDER ACTIVE & PAID'}
              </span>
              <h3 style="margin:6px 0 0;font-size:var(--fs-md);color:#0f5132">
                Order #${escapeHtml(orderId)} · ${escapeHtml(buyerName)} (${escapeHtml(deliveryTown)})
              </h3>
              <div class="small muted mt-1">Placed ${formatDate(o.created_at || o.date)} · Paid via ${escapeHtml(o.paymentMethod || o.payment_method || 'Paystack / Till 6978116')} (${escapeHtml(receiptCode)})</div>
            </div>
            <div class="flex gap-2 items-center wrap">
              <button class="btn btn--outline btn--sm" data-copy-ticket="${escapeHtml(orderId)}" style="font-size:12px;font-weight:700">
                📋 Copy Ticket
              </button>
              <a class="btn btn--primary btn--sm" href="order-details.html?id=${encodeURIComponent(orderId)}" style="font-size:12px;background:#0f5132">
                👁️ Customer Tracking View
              </a>
            </div>
          </div>

          <!-- 3-WAY OPERATIONS DIRECTORY -->
          <div class="grid-3 gap-3 small mb-3">
            <!-- 1. FARMER CALL & HARVEST CHECK -->
            <div style="background:#f0fdf4;padding:14px;border-radius:8px;border:1px solid #bbf7d0;border-left:4px solid #166534">
              <div style="font-weight:800;color:#15803d;font-size:11px;text-transform:uppercase;margin-bottom:4px">
                🧑‍🌾 1. Farmer Contact (Origin Depot)
              </div>
              <strong>${escapeHtml(farmerName)}</strong><br>
              📞 <a href="tel:${escapeHtml(farmerPhone)}" style="font-weight:700;color:#15803d">${escapeHtml(farmerPhone)}</a><br>
              📍 ${escapeHtml(depotCounty)} Farm Depot<br>
              <span>Net Payout: <strong>${formatKES(netPayout)}</strong></span><br>
              <div class="mt-3 flex gap-1 wrap">
                <a class="btn btn--primary btn--sm" href="tel:${escapeHtml(farmerPhone)}" style="font-size:11px;padding:5px 10px;background:#166534;color:#fff;font-weight:700">
                  📞 Call Farmer (${escapeHtml(farmerPhone)})
                </a>
                <a class="btn btn--outline btn--sm" href="https://wa.me/${cleanP(farmerPhone)}?text=Hi%20${encodeURIComponent(farmerName)}!%20SokoShamba%20Operations%20verifying%20packaging%20readiness%20for%20Order%20${encodeURIComponent(orderId)}." target="_blank" rel="noopener" style="font-size:11px;padding:5px 8px;border-color:#25D366;color:#16a34a">
                  💬 WhatsApp
                </a>
              </div>
            </div>

            <!-- 2. BUYER CALL & NOTIFICATION -->
            <div style="background:#eff6ff;padding:14px;border-radius:8px;border:1px solid #bfdbfe;border-left:4px solid #2563eb">
              <div style="font-weight:800;color:#1e40af;font-size:11px;text-transform:uppercase;margin-bottom:4px">
                🛒 2. Buyer Contact (Drop-off)
              </div>
              <strong>${escapeHtml(buyerName)}</strong><br>
              📞 <a href="tel:${escapeHtml(buyerPhone)}" style="font-weight:700;color:#1e40af">${escapeHtml(buyerPhone)}</a><br>
              <span>${escapeHtml(deliveryLine ? deliveryLine + ', ' : '')}${escapeHtml(deliveryTown)}, ${escapeHtml(deliveryCounty)}</span><br>
              <span>Total Paid: <strong style="color:#0f5132">${formatKES(totalPaid)}</strong></span><br>
              <div class="mt-3 flex gap-1 wrap">
                <a class="btn btn--primary btn--sm" href="tel:${escapeHtml(buyerPhone)}" style="font-size:11px;padding:5px 10px;background:#2563eb;color:#fff;font-weight:700">
                  📞 Call Buyer (${escapeHtml(buyerPhone)})
                </a>
                <a class="btn btn--outline btn--sm" href="https://wa.me/${cleanP(buyerPhone)}?text=Hi%20${encodeURIComponent(buyerName)}!%20SokoShamba%20Operations%20here.%20Your%20produce%20order%20${encodeURIComponent(orderId)}%20is%20being%20prepared%20at%20the%20depot." target="_blank" rel="noopener" style="font-size:11px;padding:5px 8px;border-color:#25D366;color:#16a34a">
                  💬 WhatsApp
                </a>
              </div>
            </div>

            <!-- 3. SMART VEHICLE & ACTIONS -->
            <div style="background:#fffbeb;padding:14px;border-radius:8px;border:1px solid #fde68a;border-left:4px solid #d97706">
              <div style="font-weight:800;color:#92400e;font-size:11px;text-transform:uppercase;margin-bottom:4px">
                🚚 3. Transport Dispatch
              </div>
              <strong>Cargo:</strong> ${items.map(i => `${i.qty} × ${escapeHtml(i.name || i.name_snapshot)}`).join(', ')}<br>
              <strong>Total Weight:</strong> ~${totalWeightKg} kg (${recVehicle.label})<br>
              <strong>Delivery Fare:</strong> ${formatKES(fee)}<br>
              <div class="mt-3">
                <button class="btn btn--primary btn--sm btn--block" data-admin-action="send-dispatch-email" data-order-id="${escapeHtml(orderId)}" style="background:#0f5132;font-weight:700;font-size:11px;padding:6px 10px">
                  ✉️ Send Dispatch Email to Buyer
                </button>
              </div>
            </div>
          </div>

          <!-- ADMIN 1-CLICK PROGRESSION CONTROLS -->
          <div class="flex justify-between items-center wrap gap-2 pt-2" style="border-top:1px solid #f1f5f9">
            <div class="small muted">
              3-Day Escrow Settlement Status: ${o.payout_status === 'paid' ? '<strong style="color:#16a34a">✅ Disbursed to Farmer</strong>' : '<strong style="color:#b45309">⏳ Held in SokoShamba Escrow</strong>'}
            </div>
            <div class="flex gap-2 wrap">
              ${!isDelivered ? `
                <button class="btn btn--primary btn--sm" data-admin-action="mark-delivered" data-order-id="${escapeHtml(orderId)}" style="font-size:12px;background:#16a34a;font-weight:700">
                  🎯 Mark Delivered &amp; Complete (Release Escrow)
                </button>
              ` : `
                <span class="badge badge--green" style="padding:6px 12px;font-size:12px;font-weight:700">✅ Order Delivered &amp; Completed</span>
              `}
              ${!isDisputed ? `
                <button class="btn btn--outline btn--sm" data-admin-action="flag-dispute" data-order-id="${escapeHtml(orderId)}" style="font-size:11px;color:#b91c1c;border-color:#f87171">
                  ⚠️ Flag Dispute
                </button>
              ` : `
                <button class="btn btn--primary btn--sm" data-admin-action="resolve-dispute" data-order-id="${escapeHtml(orderId)}" style="font-size:11px;background:#16a34a">
                  ✅ Resolve Dispute
                </button>
              `}
            </div>
          </div>

        </div>`;
      }).join('');

      // Wire Copy Ticket Button
      cardsContainer.querySelectorAll('[data-copy-ticket]').forEach(btn => {
        btn.addEventListener('click', () => {
          const ordId = btn.dataset.copyTicket;
          const targetOrder = orderList.find(x => x.id === ordId || x.reference === ordId) || {};
          const bName = targetOrder.buyerName || targetOrder.address?.name || 'Buyer';
          const bPhone = targetOrder.buyerPhone || targetOrder.address?.phone || '+254740793959';
          const fName = targetOrder.seller_name || targetOrder.seller || targetOrder.items?.[0]?.seller || 'Farmer';
          const fPhone = targetOrder.seller_phone || targetOrder.sellerPhone || '+254740793959';
          const dest = (targetOrder.address?.line ? targetOrder.address.line + ', ' : '') + (targetOrder.address?.town || '') + ', ' + (targetOrder.address?.county || 'Kenya');
          const dpot = (targetOrder.items?.[0]?.county || 'Uasin Gishu') + ' Farm Depot';
          const tot = targetOrder.total || 0;

          const textToCopy = `📦 SOKOSHAMBA OFFICIAL ORDER TICKET
----------------------------------------
Ticket / Order Ref: ${ordId}
Date: ${formatDate(targetOrder.created_at || targetOrder.date)}
Status: ${targetOrder.status || 'Order Active & Paid'}
Payment Ref: ${targetOrder.mpesaReceipt || targetOrder.mpesa_receipt || 'Confirmed'}

🛒 BUYER / DROP-OFF:
Name: ${bName}
Phone: ${bPhone}
Address: ${dest}

🧑‍🌾 LINKED FARMER / ORIGIN:
Farmer: ${fName}
Phone: ${fPhone}
Depot: ${dpot}

💰 TOTAL PAID: KES ${Number(tot).toLocaleString()} (Escrow Protected)
Helpline: virrtech@gmail.com · +254 740 793 959`;

          navigator.clipboard.writeText(textToCopy).then(() => {
            toast(`📋 Ticket #${ordId} copied to clipboard!`, 'success');
          }).catch(() => {
            toast(`Ticket #${ordId} copied.`, 'info');
          });
        });
      });

      // Wire Send Dispatch Email Button (server-side verified)
      cardsContainer.querySelectorAll('[data-admin-action="send-dispatch-email"]').forEach(btn => {
        btn.addEventListener('click', async () => {
          const ordId = btn.dataset.orderId;
          const currentOrder = store.getOrders().find(o => o.id === ordId || o.reference === ordId) || {};
          
          setButtonLoading(btn, true, 'Sending Email…');
          try {
            // Try server-side admin action first
            const result = await callAdminAction('send-dispatch', ordId);

            if (result.ok) {
              store.updateOrder(ordId, { status: 'Out for Delivery' });
              toast(`✉️ Dispatch notice email sent to ${escapeHtml(currentOrder.address?.email || currentOrder.buyerEmail || 'buyer')}!`, 'success');
            } else if (result.fallback) {
              // Fallback to client-side if server unreachable
              store.updateOrder(ordId, { status: 'Out for Delivery' });
              getSupabase().then(sb => {
                if (!sb) return;
                const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(ordId);
                if (isUuid) sb.from('orders').update({ status: 'Out for Delivery' }).eq('id', ordId);
                else sb.from('orders').update({ status: 'Out for Delivery' }).eq('reference', ordId);
              }).catch(() => {});
              await triggerOrderDispatchedEmail({ ...currentOrder, id: ordId, reference: ordId });
              toast(`✉️ Dispatch email queued (offline mode).`, 'info');
            } else {
              toast(result.error || 'Authorization failed.', 'error');
            }
            show('order-lookup');
          } catch (err) {
            console.error(err);
            toast('Dispatch email queued.', 'info');
          } finally {
            setButtonLoading(btn, false);
          }
        });
      });

      // Wire Mark Delivered Button (server-side verified)
      cardsContainer.querySelectorAll('[data-admin-action="mark-delivered"]').forEach(btn => {
        btn.addEventListener('click', async () => {
          const ordId = btn.dataset.orderId;
          const currentOrder = store.getOrders().find(o => o.id === ordId || o.reference === ordId) || {};
          
          const yes = await confirmDialog({
            title: 'Confirm Delivery to Buyer',
            message: `Mark Order #${ordId} as delivered to the buyer? This queues the farmer payout for disbursement.`,
            confirmLabel: 'Yes, Mark Delivered'
          });
          if (!yes) return;

          // Try server-side admin action first
          const result = await callAdminAction('mark-delivered', ordId);

          if (result.ok) {
            store.updateOrder(ordId, { status: 'Confirmed by Buyer' });
            triggerOrderDeliveredEmail({ ...currentOrder, id: ordId, reference: ordId }).catch(e => console.warn(e));
            toast(`🎯 Order #${ordId} marked as Delivered! Confirmation email sent to buyer.`, 'success');
          } else if (result.fallback) {
            // Fallback to client-side
            store.updateOrder(ordId, { status: 'Confirmed by Buyer' });
            getSupabase().then(sb => {
              if (!sb) return;
              const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(ordId);
              if (isUuid) sb.from('orders').update({ status: 'Confirmed by Buyer' }).eq('id', ordId);
              else sb.from('orders').update({ status: 'Confirmed by Buyer' }).eq('reference', ordId);
            }).catch(() => {});
            triggerOrderDeliveredEmail({ ...currentOrder, id: ordId, reference: ordId }).catch(e => console.warn(e));
            toast(`🎯 Order #${ordId} marked as Delivered (offline mode).`, 'success');
          } else {
            toast(result.error || 'Authorization failed.', 'error');
          }
          show('order-lookup');
        });
      });

      // Wire Flag Dispute (server-side verified)
      cardsContainer.querySelectorAll('[data-admin-action="flag-dispute"]').forEach(btn => {
        btn.addEventListener('click', async () => {
          const ordId = btn.dataset.orderId;
          const yes = await confirmDialog({
            title: 'Flag Order for Dispute',
            message: `Flag Order #${ordId} for dispute? This will freeze escrow disbursement until resolved.`,
            confirmLabel: 'Yes, Flag Dispute'
          });
          if (!yes) return;

          const result = await callAdminAction('flag-dispute', ordId);
          store.updateOrder(ordId, { status: 'Disputed', dispute: true });
          if (!result.ok && result.fallback) {
            getSupabase().then(sb => {
              if (!sb) return;
              const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(ordId);
              if (isUuid) sb.from('orders').update({ status: 'Disputed' }).eq('id', ordId);
              else sb.from('orders').update({ status: 'Disputed' }).eq('reference', ordId);
            }).catch(() => {});
          }
          toast(`⚠️ Order #${ordId} flagged as Disputed. Escrow locked.`, 'warn');
          show('order-lookup');
        });
      });

      // Wire Resolve Dispute (server-side verified)
      cardsContainer.querySelectorAll('[data-admin-action="resolve-dispute"]').forEach(btn => {
        btn.addEventListener('click', async () => {
          const ordId = btn.dataset.orderId;
          const yes = await confirmDialog({
            title: 'Resolve Order Dispute',
            message: `Mark dispute for Order #${ordId} as resolved and restore normal progression?`,
            confirmLabel: 'Yes, Resolve Dispute'
          });
          if (!yes) return;

          const result = await callAdminAction('resolve-dispute', ordId);
          store.updateOrder(ordId, { status: 'Payment Received', dispute: false });
          if (!result.ok && result.fallback) {
            getSupabase().then(sb => {
              if (!sb) return;
              const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(ordId);
              if (isUuid) sb.from('orders').update({ status: 'Payment Received' }).eq('id', ordId);
              else sb.from('orders').update({ status: 'Payment Received' }).eq('reference', ordId);
            }).catch(() => {});
          }
          toast(`✅ Dispute for Order #${ordId} resolved! Escrow restored.`, 'success');
          show('order-lookup');
        });
      });
    };

    panel.innerHTML = `
      <div class="card__head flex justify-between items-center wrap gap-2" style="background:#f0fdf4">
        <div>
          <h2>🔍 Order Operations &amp; Dispatch Manifest (${orderList.length})</h2>
          <p class="small muted">Call farmers to verify readiness, send dispatch notice emails to buyers, and release 3-day escrow payouts upon delivery.</p>
        </div>
      </div>
      <div class="card__body">
        <div class="field mb-4">
          <label for="ticketSearchInput" style="font-weight:700;color:#0f5132">🔎 Quick Search Orders &amp; Contacts:</label>
          <input class="input" id="ticketSearchInput" type="search" placeholder="Type Order # (e.g. 59001), Buyer Name (e.g. Ryan), Phone (0740793959), Farmer Name, or County…" style="font-size:15px;padding:12px 16px;border:2px solid #0f5132">
        </div>
        <div id="ticketCardsZone"></div>
      </div>
    `;

    const searchInp = qs('#ticketSearchInput');
    searchInp?.addEventListener('input', (e) => {
      renderTicketCards(e.target.value);
    });

    renderTicketCards();

    // Background sync with Supabase Cloud
    getSupabase().then(sb => {
      if (sb) {
        sb.from('orders').select('*').order('created_at', { ascending: false }).then(({ data }) => {
          if (data && data.length > 0) {
            orderList = data;
            renderTicketCards(searchInp?.value || '');
          }
        });
      }
    }).catch(() => {});

    return;
  }

  /* ------------------------------------------- TAB: SMART TRANSPORT & RIDER DISPATCH */
  if (tab === 'delivery-dispatch') {
    let orderList = store.getOrders() || [];
    let registeredRiders = [
      { full_name: 'Kevin Kipchirchir', phone: '+254740793959', county: 'Uasin Gishu', vehicle: 'Boda-boda (Motorcycle)', payload_capacity_kg: 30, availability_status: 'available' },
      { full_name: 'Kiprono Lagat Transport', phone: '+254712345006', county: 'Uasin Gishu', vehicle: 'Pickup Truck / Van (1 Ton)', payload_capacity_kg: 1000, availability_status: 'available' },
      { full_name: 'Eldoret Heavy Agri Haulers', phone: '+254740793959', county: 'Uasin Gishu', vehicle: 'Lorry / Fuso (10+ Tonnes)', payload_capacity_kg: 15000, availability_status: 'available' },
      { full_name: 'Joseph Wanyama', phone: '+254722000111', county: 'Nairobi', vehicle: 'Boda-boda (Motorcycle)', payload_capacity_kg: 30, availability_status: 'available' },
      { full_name: 'Nairobi Agri Express', phone: '+254733999888', county: 'Nairobi', vehicle: 'Canter / 3-Ton Truck', payload_capacity_kg: 3500, availability_status: 'available' }
    ];

    const activeOrders = orderList.filter(o => (o.payment_status === 'Paid' || o.paymentStatus === 'Paid') && o.status !== 'Confirmed by Buyer');

    panel.innerHTML = `
      <div class="card__head flex justify-between items-center wrap gap-2" style="background:#f0fdf4">
        <div>
          <h2>🚚 Smart Transport &amp; Capacity Dispatch (${activeOrders.length})</h2>
          <p class="small muted">Smart capacity matching filters active transporters by <strong>pickup county</strong> and <strong>cargo weight payload</strong>.</p>
        </div>
      </div>
      <div class="card__body">
        ${activeOrders.length ? `
          <div class="grid gap-4">
            ${activeOrders.map(o => {
              const orderId = o.reference || o.id;
              const buyerName = o.buyerName || o.address?.name || 'Buyer';
              const buyerPhone = o.buyerPhone || o.address?.phone || '+254740793959';
              const farmerName = o.seller_name || o.seller || 'Ryan Lagat (Farmer)';
              const farmerPhone = o.seller_phone || o.sellerPhone || '+254740793959';
              const orderCounty = o.address?.county || 'Uasin Gishu';
              const items = o.items || [{ name: 'Produce Cargo', qty: 1, unit: 'bag', price: o.subtotal || o.total }];

              const totalWeightKg = estimateCargoWeight(items);
              const recVehicle = getRecommendedVehicle(totalWeightKg);

              const matchedRiders = registeredRiders.filter(r => {
                const countyMatch = (r.county || '').toLowerCase().includes(orderCounty.toLowerCase()) || orderCounty.toLowerCase().includes((r.county || '').toLowerCase());
                const capacity = Number(r.payload_capacity_kg || (r.vehicle?.includes('Lorry') ? 15000 : r.vehicle?.includes('Canter') ? 3500 : r.vehicle?.includes('Pickup') ? 1000 : 30));
                return countyMatch && capacity >= totalWeightKg;
              });

              return `
              <div class="card card--pad" style="border:1.5px solid #cbd5e1;background:#f8fafc">
                <div class="flex justify-between items-center wrap gap-2 mb-3">
                  <div>
                    <strong style="font-size:var(--fs-md);color:#0f5132">Order #${escapeHtml(orderId)}</strong> · 
                    <span class="badge badge--green">🟢 Active Order</span>
                    <span class="badge badge--light ml-2">⚖️ ~${totalWeightKg} kg (${recVehicle.label})</span>
                  </div>
                  <div class="price" style="color:var(--green-800);font-size:var(--fs-sm)">
                    Delivery Fare: <strong>${formatKES(o.delivery_fee || o.deliveryFee || 0)}</strong>
                  </div>
                </div>

                <div class="grid-3 gap-3 small mb-3">
                  <div style="background:#fff;padding:12px;border-radius:6px;border-left:3.5px solid var(--green-600)">
                    <strong>🧑‍🌾 Farmer:</strong> ${escapeHtml(farmerName)}<br>
                    📞 <a href="tel:${escapeHtml(farmerPhone)}" style="color:#166534;font-weight:700">${escapeHtml(farmerPhone)}</a><br>
                    <a class="btn btn--primary btn--sm mt-2" href="tel:${escapeHtml(farmerPhone)}" style="font-size:11px;background:#166534;color:#fff">📞 Call Farmer</a>
                  </div>
                  <div style="background:#fff;padding:12px;border-radius:6px;border-left:3.5px solid #2563eb">
                    <strong>🛒 Buyer:</strong> ${escapeHtml(buyerName)}<br>
                    📞 <a href="tel:${escapeHtml(buyerPhone)}" style="color:#1e40af;font-weight:700">${escapeHtml(buyerPhone)}</a><br>
                    <a class="btn btn--primary btn--sm mt-2" href="tel:${escapeHtml(buyerPhone)}" style="font-size:11px;background:#2563eb;color:#fff">📞 Call Buyer</a>
                  </div>
                  <div style="background:#fff;padding:12px;border-radius:6px;border-left:3.5px solid #d97706">
                    <strong>🚚 Suggested Carrier:</strong><br>
                    ${matchedRiders.length ? `
                      <span>${escapeHtml(matchedRiders[0].full_name)} (${escapeHtml(matchedRiders[0].vehicle)})</span><br>
                      <a class="btn btn--primary btn--sm mt-2" href="tel:${escapeHtml(matchedRiders[0].phone)}" style="font-size:11px;background:#d97706;color:#fff">📞 Call Rider (${escapeHtml(matchedRiders[0].phone)})</a>
                    ` : `
                      <span class="muted">Select from general fleet pool:</span><br>
                      <a class="btn btn--outline btn--sm mt-2" href="tel:+254740793959">📞 Call Central Fleet</a>
                    `}
                  </div>
                </div>
              </div>`;
            }).join('')}
          </div>
        ` : '<p class="muted" style="padding:28px;text-align:center">No active deliveries requiring sourcing right now.</p>'}
      </div>
    `;
    return;
  }

  /* ------------------------------------------- TAB: RIDER PAYOUTS */
  if (tab === 'rider-payouts') {
    const sb = await getSupabase();
    let riderPayouts = [];
    let completedJobs = [];

    if (sb) {
      // Get completed delivery jobs that need rider payouts
      const { data: jobs } = await sb.from('delivery_jobs')
        .select('*, orders!inner(id, reference, total, status, address)')
        .in('status', ['delivered', 'confirmed'])
        .order('delivered_at', { ascending: false })
        .limit(50);
      completedJobs = jobs || [];

      // Get existing payouts
      const { data: payouts } = await sb.from('payouts')
        .select('*')
        .eq('payout_type', 'rider')
        .order('created_at', { ascending: false })
        .limit(50);
      riderPayouts = payouts || [];
    }

    const paidJobIds = new Set(riderPayouts.filter(p => p.status === 'completed').map(p => p.order_id));
    const pendingJobs = completedJobs.filter(j => !paidJobIds.has(j.orders?.id));
    const pendingTotal = pendingJobs.reduce((s, j) => s + Number(j.rider_earns || 0), 0);
    const paidTotal = riderPayouts.filter(p => p.status === 'completed').reduce((s, p) => s + Number(p.amount || 0), 0);

    panel.innerHTML = `
      <div class="card__head flex justify-between items-center wrap gap-2" style="background:#f0fdf4">
        <div>
          <h2>🏍️ Rider Payout Management (${pendingJobs.length} pending)</h2>
          <p class="small muted">Record M-Pesa disbursements to riders after completed deliveries.</p>
        </div>
        <div>
          <span class="badge badge--warn" style="font-size:13px;padding:6px 12px">Pending: ${formatKES(pendingTotal)}</span>
          <span class="badge badge--green ml-2" style="font-size:13px;padding:6px 12px">Paid: ${formatKES(paidTotal)}</span>
        </div>
      </div>
      <div class="card__body">
        ${pendingJobs.length ? `
          <div class="alert alert--info mb-4" style="background:#fffbeb;border-color:#fde68a;color:#92400e">
            <span>ℹ️</span>
            <div><strong>Rider Payout Flow:</strong> After a rider delivers, send their earnings via M-Pesa, then click "Record Payout" to log it in Supabase.</div>
          </div>
          ${table(
            ['Order Ref', 'Route', 'Cargo', 'Delivery Fee', 'Rider Earns (90%)', 'Delivered At', 'Action'],
            pendingJobs.map(j => {
              const order = j.orders || {};
              return `<tr>
                <td><strong>${escapeHtml(order.reference || '')}</strong></td>
                <td><small>${escapeHtml(j.pickup_county || '')} → ${escapeHtml(j.dropoff_county || '')}</small></td>
                <td><small>~${j.weight_kg || '?'} kg · ${escapeHtml(j.vehicle_type || '')}</small></td>
                <td>${formatKES(j.fee_total || 0)}</td>
                <td><strong style="color:var(--green-800)">${formatKES(j.rider_earns || 0)}</strong></td>
                <td>${formatDate(j.delivered_at)}</td>
                <td>
                  <button class="btn btn--primary btn--sm" data-record-rider-payout
                    data-job-id="${j.id}" data-order-id="${order.id || ''}"
                    data-amount="${j.rider_earns || 0}" data-order-ref="${escapeHtml(order.reference || '')}">
                    💸 Record Payout
                  </button>
                </td>
              </tr>`;
            }).join('')
          )}
        ` : `<div style="padding:40px;text-align:center">
          <div style="font-size:3rem">🏍️</div>
          <h3 class="mt-2">No pending rider payouts</h3>
          <p class="muted small">When riders complete deliveries, they'll appear here.</p>
        </div>`}

        ${riderPayouts.filter(p => p.status === 'completed').length ? `
          <h3 style="margin-top:32px;margin-bottom:12px;color:var(--green-800)">✅ Recorded Rider Payouts</h3>
          ${table(
            ['Order Ref', 'Amount', 'M-Pesa Phone', 'Receipt', 'Recorded By', 'Date'],
            riderPayouts.filter(p => p.status === 'completed').map(p => `
              <tr>
                <td>${escapeHtml(p.order_id?.slice(0,8) || '')}</td>
                <td><strong style="color:var(--green-800)">${formatKES(p.amount)}</strong></td>
                <td>${escapeHtml(p.mpesa_phone || '')}</td>
                <td>${escapeHtml(p.mpesa_receipt || 'Pending')}</td>
                <td>${escapeHtml(p.processed_by || 'Admin')}</td>
                <td>${formatDate(p.processed_at || p.created_at)}</td>
              </tr>
            `).join('')
          )}
        ` : ''}
      </div>
    `;

    // Wire record payout buttons
    panel.querySelectorAll('[data-record-rider-payout]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const jobId = btn.dataset.jobId;
        const orderId = btn.dataset.orderId;
        const amount = Number(btn.dataset.amount);
        const orderRef = btn.dataset.orderRef;

        // Ask for M-Pesa details
        const phone = prompt(`Enter rider's M-Pesa phone number for ${formatKES(amount)} payout:`);
        if (!phone) return;

        const receipt = prompt('Enter M-Pesa transaction code (from your confirmation SMS):');
        if (!receipt) return;

        const yes = await confirmDialog({
          title: 'Confirm Rider Payout',
          message: `Record ${formatKES(amount)} payout to ${phone} for Order #${orderRef}? Receipt: ${receipt}`,
          confirmLabel: 'Yes, Record Payout'
        });
        if (!yes) return;

        try {
          const sb = await getSupabase();
          if (sb) {
            await sb.from('payouts').insert({
              order_id: orderId || null,
              user_id: null, // rider id not stored in delivery_jobs.rider_id in this context
              payout_type: 'rider',
              amount,
              mpesa_phone: phone,
              mpesa_receipt: receipt,
              status: 'completed',
              notes: `Rider payout for Order #${orderRef}`,
              processed_by: adminUser.fullName || 'Admin',
              processed_at: new Date().toISOString()
            });
          }
          toast(`✅ Rider payout of ${formatKES(amount)} recorded! Receipt: ${receipt}`, 'success');
          show('rider-payouts');
        } catch (e) {
          console.error('[rider-payout]', e);
          toast('Could not record payout. Try again.', 'error');
        }
      });
    });
    return;
  }

  /* ------------------------------------------- TAB: LOGISTICS & TRANSPORT RATES */
  if (tab === 'transport-rates') {
    const rates = getActiveDeliveryRates();

    panel.innerHTML = `
      <div class="card__head flex justify-between items-center wrap gap-2" style="background:#f0fdf4">
        <div>
          <h2>⚙️ Configurable Transport Rates &amp; Vehicle Pricing</h2>
          <p class="small muted">Update base vehicle fees, per-kilometre rates, per-kilogram rates, and payload thresholds for all delivery methods.</p>
        </div>
      </div>
      <div class="card__body">
        <form id="ratesConfigForm">
          <div class="grid-2 gap-4 mb-4">
            <!-- 1. BODA-BODA -->
            <div class="card card--pad" style="border:1.5px solid #cbd5e1;background:#fff">
              <div class="flex items-center gap-2 mb-3">
                <span style="font-size:1.8rem">🏍️</span>
                <div>
                  <strong>${escapeHtml(rates.boda.name)}</strong>
                  <div class="small muted">${escapeHtml(rates.boda.desc)}</div>
                </div>
              </div>
              <div class="grid-2 gap-2 small">
                <div class="field">
                  <label>Base Fee (KES):</label>
                  <input class="input input--sm" id="boda_base" type="number" value="${rates.boda.baseFee}" required>
                </div>
                <div class="field">
                  <label>Per-Km Rate (KES/km):</label>
                  <input class="input input--sm" id="boda_km" type="number" value="${rates.boda.perKmRate}" required>
                </div>
                <div class="field">
                  <label>Per-Kg Rate (KES/kg):</label>
                  <input class="input input--sm" id="boda_kg" type="number" step="0.1" value="${rates.boda.perKgRate}" required>
                </div>
                <div class="field">
                  <label>Max Payload (kg):</label>
                  <input class="input input--sm" id="boda_max" type="number" value="${rates.boda.maxPayloadKg}" required>
                </div>
              </div>
            </div>

            <!-- 2. CAR / PICKUP -->
            <div class="card card--pad" style="border:1.5px solid #cbd5e1;background:#fff">
              <div class="flex items-center gap-2 mb-3">
                <span style="font-size:1.8rem">🚚</span>
                <div>
                  <strong>${escapeHtml(rates.car.name)}</strong>
                  <div class="small muted">${escapeHtml(rates.car.desc)}</div>
                </div>
              </div>
              <div class="grid-2 gap-2 small">
                <div class="field">
                  <label>Base Fee (KES):</label>
                  <input class="input input--sm" id="car_base" type="number" value="${rates.car.baseFee}" required>
                </div>
                <div class="field">
                  <label>Per-Km Rate (KES/km):</label>
                  <input class="input input--sm" id="car_km" type="number" value="${rates.car.perKmRate}" required>
                </div>
                <div class="field">
                  <label>Per-Kg Rate (KES/kg):</label>
                  <input class="input input--sm" id="car_kg" type="number" step="0.1" value="${rates.car.perKgRate}" required>
                </div>
                <div class="field">
                  <label>Max Payload (kg):</label>
                  <input class="input input--sm" id="car_max" type="number" value="${rates.car.maxPayloadKg}" required>
                </div>
              </div>
            </div>

            <!-- 3. CANTER -->
            <div class="card card--pad" style="border:1.5px solid #cbd5e1;background:#fff">
              <div class="flex items-center gap-2 mb-3">
                <span style="font-size:1.8rem">🚛</span>
                <div>
                  <strong>${escapeHtml(rates.canter.name)}</strong>
                  <div class="small muted">${escapeHtml(rates.canter.desc)}</div>
                </div>
              </div>
              <div class="grid-2 gap-2 small">
                <div class="field">
                  <label>Base Fee (KES):</label>
                  <input class="input input--sm" id="canter_base" type="number" value="${rates.canter.baseFee}" required>
                </div>
                <div class="field">
                  <label>Per-Km Rate (KES/km):</label>
                  <input class="input input--sm" id="canter_km" type="number" value="${rates.canter.perKmRate}" required>
                </div>
                <div class="field">
                  <label>Per-Kg Rate (KES/kg):</label>
                  <input class="input input--sm" id="canter_kg" type="number" step="0.1" value="${rates.canter.perKgRate}" required>
                </div>
                <div class="field">
                  <label>Max Payload (kg):</label>
                  <input class="input input--sm" id="canter_max" type="number" value="${rates.canter.maxPayloadKg}" required>
                </div>
              </div>
            </div>

            <!-- 4. HEAVY LORRY / TRANSIT -->
            <div class="card card--pad" style="border:1.5px solid #cbd5e1;background:#fff">
              <div class="flex items-center gap-2 mb-3">
                <span style="font-size:1.8rem">🚛</span>
                <div>
                  <strong>${escapeHtml(rates.lorry.name)}</strong>
                  <div class="small muted">${escapeHtml(rates.lorry.desc)}</div>
                </div>
              </div>
              <div class="grid-2 gap-2 small">
                <div class="field">
                  <label>Base Fee (KES):</label>
                  <input class="input input--sm" id="lorry_base" type="number" value="${rates.lorry.baseFee}" required>
                </div>
                <div class="field">
                  <label>Per-Km Rate (KES/km):</label>
                  <input class="input input--sm" id="lorry_km" type="number" value="${rates.lorry.perKmRate}" required>
                </div>
                <div class="field">
                  <label>Per-Kg Rate (KES/kg):</label>
                  <input class="input input--sm" id="lorry_kg" type="number" step="0.1" value="${rates.lorry.perKgRate}" required>
                </div>
                <div class="field">
                  <label>Max Payload (kg):</label>
                  <input class="input input--sm" id="lorry_max" type="number" value="${rates.lorry.maxPayloadKg}" required>
                </div>
              </div>
            </div>
          </div>

          <div style="text-align:right">
            <button class="btn btn--primary btn--lg" type="submit" id="btnSaveRates" style="background:#0f5132;font-weight:700">
              💾 Save &amp; Apply Transport Rates
            </button>
          </div>
        </form>
      </div>
    `;

    qs('#ratesConfigForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const updatedRates = {
        boda: {
          ...rates.boda,
          baseFee: Number(qs('#boda_base')?.value) || 80,
          perKmRate: Number(qs('#boda_km')?.value) || 25,
          perKgRate: Number(qs('#boda_kg')?.value) || 2.0,
          maxPayloadKg: Number(qs('#boda_max')?.value) || 30
        },
        car: {
          ...rates.car,
          baseFee: Number(qs('#car_base')?.value) || 250,
          perKmRate: Number(qs('#car_km')?.value) || 40,
          perKgRate: Number(qs('#car_kg')?.value) || 1.5,
          maxPayloadKg: Number(qs('#car_max')?.value) || 1000
        },
        canter: {
          ...rates.canter,
          baseFee: Number(qs('#canter_base')?.value) || 800,
          perKmRate: Number(qs('#canter_km')?.value) || 75,
          perKgRate: Number(qs('#canter_kg')?.value) || 1.0,
          maxPayloadKg: Number(qs('#canter_max')?.value) || 3500
        },
        lorry: {
          ...rates.lorry,
          baseFee: Number(qs('#lorry_base')?.value) || 1800,
          perKmRate: Number(qs('#lorry_km')?.value) || 120,
          perKgRate: Number(qs('#lorry_kg')?.value) || 0.6,
          maxPayloadKg: Number(qs('#lorry_max')?.value) || 20000
        }
      };

      saveActiveDeliveryRates(updatedRates);
      toast('✅ Transport rates & logistics formula updated successfully!', 'success');
      show('transport-rates');
    });

    return;
  }

  /* ------------------------------------------- TAB: PENDING FARMER PAYMENTS */
  if (tab === 'farmer-payouts') {
    let orderList = store.getOrders() || [];
    const pending = orderList.filter(o => (o.payment_status === 'Paid' || o.paymentStatus === 'Paid') && (o.payout_status !== 'paid' && o.payoutStatus !== 'paid'));

    const pendingTotal = pending.reduce((sum, o) => {
      const fin = calculateOrderFinancials({ subtotal: o.subtotal || o.total });
      return sum + (Number(o.farmer_net_payout || o.farmerNetPayout || fin.farmerNetPayout) || 0);
    }, 0);

    const pendingRows = pending.map(o => {
      const fin = calculateOrderFinancials({ subtotal: o.subtotal || o.total });
      const subtotal = Number(o.subtotal || fin.subtotal);
      const fee = Number(o.buyer_service_fee || o.buyerServiceFee || fin.buyerServiceFee);
      const comm = Number(o.farmer_commission || o.farmerCommission || fin.farmerCommission);
      const netPayout = Number(o.farmer_net_payout || o.farmerNetPayout || fin.farmerNetPayout);
      const totalPaid = Number(o.total || fin.total);
      const farmerName = o.seller_name || o.seller || o.sellerId || 'Verified Farmer';
      const farmerPhone = o.seller_phone || o.sellerPhone || '+254740793959';
      const orderId = o.reference || o.id;
      const itemsDesc = (o.items || []).map(i => `${i.name || i.name_snapshot} (${i.qty} ${i.unit || ''})`).join(', ') || 'Fresh Farm Produce';

      return `<tr>
        <td><strong>${escapeHtml(farmerName)}</strong><br><small class="muted">📞 ${escapeHtml(farmerPhone)}</small></td>
        <td><strong>${escapeHtml(orderId)}</strong></td>
        <td><small>${escapeHtml(itemsDesc)}</small></td>
        <td>${formatKES(subtotal)}</td>
        <td><span class="small" style="color:var(--ink-500)">+${formatKES(fee)}</span></td>
        <td><span class="small" style="color:var(--danger-600)">-${formatKES(comm)}</span></td>
        <td><strong>${formatKES(totalPaid)}</strong></td>
        <td><strong style="color:var(--green-800);font-size:1.05rem">${formatKES(netPayout)}</strong></td>
        <td>
          <button class="btn btn--primary btn--sm" data-action="mark-farmer-paid" data-order-id="${escapeHtml(orderId)}" data-farmer="${escapeHtml(farmerName)}" data-amount="${netPayout}">
            💸 Mark as Paid
          </button>
        </td>
      </tr>`;
    }).join('');

    panel.innerHTML = `
      <div class="card__head flex justify-between items-center wrap gap-2" style="background:#f0fdf4">
        <div>
          <h2>💸 Pending Farmer Disbursements (${pending.length})</h2>
          <p class="small muted">M-Pesa payments received into Till <strong>${MPESA.tillNumber}</strong> awaiting manual or bulk payout to farmers.</p>
        </div>
        <div class="price" style="color:var(--green-800);font-size:var(--fs-lg)">
          Total to Disburse: <strong>${formatKES(pendingTotal)}</strong>
        </div>
      </div>
      <div class="card__body">
        ${pending.length ? `
          <div class="alert alert--info mb-4" style="background:#fffbeb;border-color:#fde68a;color:#92400e">
            <span>ℹ️</span>
            <div><strong>Manual Payout Instructions:</strong> Open your M-Pesa for Business App on Till <strong>${MPESA.tillNumber}</strong> and send the exact <strong>Farmer Net Payout</strong> amount to the farmer's number. Once sent, click <strong>"Mark as Paid"</strong> to save the payout record.</div>
          </div>
          ${table(
            ['Farmer (Seller)', 'Order Ref', 'Produce Item(s)', 'Product Price', 'Service Fee', '5% Commission', 'Total Paid', 'Exact Farmer Net Payout', 'Action'],
            pendingRows
          )}
        ` : `
          <div style="padding:40px;text-align:center">
            <div style="font-size:3rem;margin-bottom:12px" aria-hidden="true">🎉</div>
            <h3>All Farmer Payouts are Cleared!</h3>
            <p class="muted small mt-1">There are no pending disbursements. When buyers place orders, they will appear here with exact net payout calculations.</p>
          </div>
        `}
      </div>
    `;

    panel.querySelectorAll('[data-action="mark-farmer-paid"]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const orderId = btn.dataset.orderId;
        const farmer = btn.dataset.farmer;
        const amount = Number(btn.dataset.amount);

        const yes = await confirmDialog({
          title: 'Confirm Farmer Payout',
          message: `Confirm that you have disbursed ${formatKES(amount)} to ${farmer} via M-Pesa? This will mark the order payout as completed.`,
          confirmLabel: 'Yes, Confirm Paid'
        });
        if (!yes) return;

        const now = new Date().toISOString();

        // Try server-side admin action first
        const result = await callAdminAction('mark-paid', orderId);

        store.updateOrder(orderId, {
          payoutStatus: 'paid',
          payout_status: 'paid',
          payoutAt: now,
          payout_at: now,
          payoutBy: adminUser.fullName || 'Admin',
          payout_by: adminUser.fullName || 'Admin'
        });

        if (!result.ok && result.fallback) {
          getSupabase().then(sb => {
            if (!sb) return;
            const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(orderId);
            if (isUuid) sb.from('orders').update({ payout_status: 'paid', payout_at: now, payout_by: adminUser.fullName || 'Admin' }).eq('id', orderId);
            else sb.from('orders').update({ payout_status: 'paid', payout_at: now, payout_by: adminUser.fullName || 'Admin' }).eq('reference', orderId);
          }).catch(() => {});
        }

        // Record in payouts table
        try {
          const sb = await getSupabase();
          if (sb) {
            const farmerPhone = store.getOrders().find(o => o.id === orderId || o.reference === orderId)?.sellerPhone || '+254740793959';
            await sb.from('payouts').insert({
              order_id: null,
              user_id: null,
              payout_type: 'farmer',
              amount,
              mpesa_phone: farmerPhone,
              mpesa_receipt: 'Manual M-Pesa',
              status: 'completed',
              notes: `Farmer payout for Order #${orderId}`,
              processed_by: adminUser.fullName || 'Admin',
              processed_at: new Date().toISOString()
            });
          }
        } catch (e) { console.warn('[payout-record]', e); }

        const paidOrder = store.getOrders().find(o => o.id === orderId || o.reference === orderId) || {};
        triggerFarmerPayoutEmail({ ...paidOrder, id: orderId, reference: orderId }, amount).catch(e => console.warn('[email-dispatch]', e));
        toast(`✅ Payout of ${formatKES(amount)} for ${orderId} marked as completed!`, 'success');
        show('farmer-payouts');
      });
    });
    return;
  }

  /* ------------------------------------------- TAB: PAYOUT HISTORY */
  if (tab === 'payout-history') {
    const sb = await getSupabase();
    let allPayouts = [];

    if (sb) {
      const { data } = await sb.from('payouts').select('*').order('created_at', { ascending: false }).limit(100);
      allPayouts = data || [];
    }

    // Also include order-based payouts from local store
    let orderList = store.getOrders() || [];
    const completedOrders = orderList.filter(o => o.payout_status === 'paid' || o.payoutStatus === 'paid');

    const totalFromPayouts = allPayouts.filter(p => p.status === 'completed').reduce((s, p) => s + Number(p.amount || 0), 0);
    const totalFromOrders = completedOrders.reduce((s, o) => s + (Number(o.farmer_net_payout || o.farmerNetPayout || o.subtotal) || 0), 0);

    const payoutRows = allPayouts.filter(p => p.status === 'completed').map(p => `
      <tr>
        <td><span class="badge badge--${p.payout_type === 'farmer' ? 'green' : 'info'}" style="text-transform:capitalize">${p.payout_type === 'farmer' ? '🧑‍🌾 Farmer' : '🏍️ Rider'}</span></td>
        <td><strong>${formatKES(p.amount)}</strong></td>
        <td>${escapeHtml(p.mpesa_phone || '')}</td>
        <td>${escapeHtml(p.mpesa_receipt || 'Pending')}</td>
        <td>${escapeHtml(p.processed_by || 'Admin')}</td>
        <td>${formatDate(p.processed_at || p.created_at)}</td>
        <td><span class="badge badge--green">✅ Paid</span></td>
      </tr>
    `).join('');

    panel.innerHTML = `
      <div class="card__head flex justify-between items-center wrap gap-2">
        <div>
          <h2>📜 Complete Payout Ledger (${allPayouts.filter(p => p.status === 'completed').length})</h2>
          <span class="badge badge--green">All Farmer & Rider Disbursements</span>
        </div>
        <div class="price" style="color:var(--green-800)">Total Disbursed: <strong>${formatKES(totalFromPayouts)}</strong></div>
      </div>
      <div class="card__body">
        ${payoutRows ? table(
          ['Type', 'Amount', 'M-Pesa Phone', 'Receipt', 'Processed By', 'Date', 'Status'],
          payoutRows
        ) : '<p class="muted" style="padding:28px;text-align:center">No payouts recorded yet. Use the Farmer Payments or Rider Payouts tabs to record disbursements.</p>'}
      </div>
    `;
    return;
  }

  /* ------------------------------------------- TAB: USERS */
  if (tab === 'users') {
    let usersList = store.getUsers() || [];

    // Fetch real users from Supabase
    try {
      const sb = await getSupabase();
      if (sb) {
        const { data } = await sb.from('profiles').select('*').order('created_at', { ascending: false });
        if (data && data.length > 0) usersList = data;
      }
    } catch (_) {}

    const userRows = usersList.map((u) => `<tr>
      <td><strong>${escapeHtml(u.full_name || u.fullName || u.email?.split('@')[0] || 'User')}</strong></td>
      <td>${escapeHtml(u.email || '')}</td>
      <td><span class="badge badge--light" style="text-transform:capitalize">${escapeHtml(u.account_type || u.accountType || 'buyer')}</span></td>
      <td>${escapeHtml(u.phone || '')}</td>
      <td>📍 ${escapeHtml(u.county || 'Kenya')}</td>
      <td>${u.verified ? '<span class="badge badge--green">Verified</span>' : '<span class="badge badge--warn">Active</span>'}</td>
      <td>${formatDate(u.created_at || new Date())}</td>
    </tr>`).join('');

    panel.innerHTML = `
      <div class="card__head">
        <h2>Registered Users in Database</h2>
        <span class="badge badge--green">${usersList.length} Live Accounts</span>
      </div>
      ${usersList.length ? table(['Name', 'Email', 'Account Type', 'Phone', 'County', 'Verified', 'Joined'], userRows) : `
        <div style="padding:28px;text-align:center">
          <p class="muted">No user profile records found.</p>
        </div>`}`;
    return;
  }

  /* ------------------------------------------- TAB: PRODUCTS */
  if (tab === 'products') {
    let prods = store.getProducts() || [];
    try {
      const sb = await getSupabase();
      if (sb) {
        const { data } = await sb.from('products').select('*, seller:profiles!products_seller_id_fkey(full_name)').order('created_at', { ascending: false });
        if (data && data.length > 0) prods = data.map(p => ({ id: p.id, name: p.name, seller: p.seller?.full_name || 'Farmer', category_id: p.category_id, price: Number(p.price), quantity: Number(p.quantity), unit: p.unit, county: p.county }));
      }
    } catch (_) {}
    const prodRows = prods.map((p) => `<tr>
      <td><strong>${escapeHtml(p.name)}</strong></td>
      <td>${escapeHtml(p.seller || 'Farmer')}</td><td>${escapeHtml(p.category_id || p.category || '')}</td>
      <td>${formatKES(p.price)}</td>
      <td><strong style="color:var(--green-800)">${formatKES(Math.round(p.price * 0.95))}</strong></td>
      <td>${formatNumber(p.quantity)} ${escapeHtml(p.unit || '')}</td><td>${escapeHtml(p.county || '')}</td>
    </tr>`).join('');
    panel.innerHTML = `<div class="card__head"><h2>Live Products</h2><span class="small muted">${prods.length} listings</span></div>
      ${prods.length ? table(['Product', 'Seller', 'Category', 'Selling Price', 'Farmer Payout (95%)', 'Stock', 'County'], prodRows) : `<p class="muted" style="padding:24px;text-align:center">No products published yet.</p>`}`;
    return;
  }
  }

  /* ------------------------------------------- TAB: ORDERS */
  if (tab === 'orders') {
    let ords = store.getOrders() || [];
    try {
      const sb = await getSupabase();
      if (sb) {
        const { data } = await sb.from('orders').select('*').order('created_at', { ascending: false });
        if (data && data.length > 0) ords = data;
      }
    } catch (_) {}
    const orderRows = ords.map((o) => {
      const fin = calculateOrderFinancials({ subtotal: o.subtotal || o.total });
      return `<tr>
        <td><strong>${escapeHtml(o.reference || o.id)}</strong></td><td>${formatDate(o.created_at || o.date)}</td>
        <td>${formatKES(o.subtotal || fin.subtotal)}</td>
        <td>${formatKES(o.buyer_service_fee || o.buyerServiceFee || fin.buyerServiceFee)}</td>
        <td>${formatKES(o.delivery_fee || o.deliveryFee || 0)}</td>
        <td><strong style="color:#0f5132">${formatKES(o.total || fin.total)}</strong></td>
        <td><strong style="color:var(--green-800)">${formatKES(o.farmer_net_payout || o.farmerNetPayout || fin.farmerNetPayout)}</strong></td>
        <td><span class="badge ${o.payout_status === 'paid' ? 'badge--green' : 'badge--warn'}">${o.payout_status === 'paid' ? '✅ Paid' : '⏳ Pending'}</span></td>
        <td><a class="btn btn--outline btn--sm" href="order-details.html?id=${encodeURIComponent(o.reference || o.id)}">Open</a></td>
      </tr>`;
    }).join('');
    panel.innerHTML = `<div class="card__head"><h2>All Orders in Database</h2><span class="small muted">${ords.length} orders</span></div>
      ${ords.length ? table(['Reference', 'Date', 'Subtotal', 'Service Fee', 'Delivery', 'Total', 'Farmer Payout', 'Payout Status', 'Action'], orderRows) : `<p class="muted" style="padding:24px;text-align:center">No orders recorded yet.</p>`}`;
    return;
  }
  }

  /* ------------------------------------------- TAB: CATEGORIES */
  if (tab === 'categories') {
    panel.innerHTML = `<div class="card__head"><h2>Marketplace Categories</h2><span class="small muted">${CATEGORIES.length} categories</span></div>
      <div class="card__body"><div class="chips">
        ${CATEGORIES.map((c) => `<span class="chip">${c.icon} ${c.name}</span>`).join('')}</div></div>`;
    return;
  }

  /* ------------------------------------------- TAB: ADVISORY */
  if (tab === 'advisory') {
    panel.innerHTML = `
      <div class="card__head"><h2>Advisory Content</h2><span class="small muted">${ADVISORY_CATEGORIES.length} Agronomy Guides</span></div>
      <div class="card__body">
        <p class="muted small mb-3">Published crop and livestock production guides.</p>
        <a class="btn btn--primary btn--sm" href="advisory.html">Open Public Agronomy Hub →</a>
      </div>`;
    return;
  }
}

init();
