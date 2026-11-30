/**
 * checkout.js — Multi-step Kenyan AgriTech Checkout (SokoShamba by VirrTech)
 * Step 1: Delivery Destination, Recipient Details & Dynamic Vehicle Sourcing
 * Step 2: Paystack Live Payment & Order Dispatch
 */
import { cart } from '../cart.js';
import { store } from '../state.js';
import { COUNTIES, PAYSTACK, APP, MPESA } from '../config.js';
import { rules, validateForm, liveValidate, normalizePhone } from '../validation.js';
import { calculateDelivery, calculateOrderFinancials, estimateCargoWeight, getRecommendedVehicle, formatKES } from '../pricing.js';
import { triggerOrderPlacementEmails } from '../email.js';
import { getSupabase } from '../supabase-client.js';
import { qs, escapeHtml, toast, setButtonLoading, refreshHeaderBadges } from '../ui.js';
import { read, write, KEYS } from '../storage.js';

/* ------------------------------------------------------------- State */
const STEPS = [
  { id: 1, label: 'Delivery & Transport', icon: '📦' },
  { id: 2, label: 'Payment', icon: '💳' },
  { id: 3, label: 'Order Status', icon: '📋' }
];

let step = 1;
let delivery = read(KEYS.settings, {}).lastDelivery || null;
let deliveryOpts = { vehicle: null, distanceKm: 15, weightKg: 10 };

const stepEl = qs('#checkoutStep');

/* ----------------------------------------------------------- Distance Matrix */
function estimateDistance(fromCounty, toCounty) {
  if (!fromCounty || !toCounty) return 15;
  const f = fromCounty.toLowerCase().trim();
  const t = toCounty.toLowerCase().trim();

  if (f === t) return 8;

  const corridors = {
    'uasin gishu-nairobi': 315, 'nairobi-uasin gishu': 315,
    'uasin gishu-nakuru': 155, 'nakuru-uasin gishu': 155,
    'uasin gishu-kisumu': 110, 'kisumu-uasin gishu': 110,
    'nyandarua-nairobi': 140, 'nairobi-nyandarua': 140,
    'kiambu-nairobi': 25, 'nairobi-kiambu': 25,
    'machakos-nairobi': 65, 'nairobi-machakos': 65,
    'trans nzoia-uasin gishu': 70, 'uasin gishu-trans nzoia': 70,
    'nakuru-nairobi': 160, 'nairobi-nakuru': 160,
    'meru-nairobi': 225, 'nairobi-meru': 225,
    'mombasa-nairobi': 485, 'nairobi-mombasa': 485,
    'uasin gishu-mombasa': 800, 'mombasa-uasin gishu': 800,
    'nakuru-mombasa': 650, 'mombasa-nakuru': 650,
    'kisumu-mombasa': 900, 'mombasa-kisumu': 900,
  };

  const key = `${f}-${t}`;
  return corridors[key] || 45;
}

/**
 * Smart delivery validation — prevents impractical long-distance delivery for small orders.
 * Returns { valid, warning, message }.
 */
function validateDelivery(distanceKm, weightKg, orderValue) {
  // Too far for boda
  if (distanceKm > 50 && weightKg <= 30) {
    return { valid: false, warning: true, message: `${distanceKm}km is too far for a boda delivery (${weightKg}kg). This order needs a car or pickup truck. SokoShamba will source appropriate transport.` };
  }
  // Very long distance with tiny order — uneconomical
  if (distanceKm > 300 && orderValue < 2000) {
    return { valid: false, warning: true, message: `Delivery from ${distanceKm}km away for a KES ${orderValue.toLocaleString()} order may not be economical. Consider sourcing locally or adding more items to your cart.` };
  }
  // Extreme distance
  if (distanceKm > 600) {
    return { valid: false, warning: true, message: `${distanceKm}km delivery is outside SokoShamba's standard range. Please contact us for a custom quote.` };
  }
  // Long distance warning (still allowed)
  if (distanceKm > 200) {
    return { valid: true, warning: true, message: `Long-distance delivery (${distanceKm}km). SokoShamba will source dedicated transport. Delivery may take 1-2 days.` };
  }
  return { valid: true, warning: false, message: '' };
}

function renderStepper() {
  const el = qs('#stepper');
  if (!el) return;
  el.innerHTML = STEPS.map((s, i) => {
    const isDone = s.id < step;
    const isActive = s.id === step;
    return `
      <div class="stepper__item ${isActive ? 'active' : ''} ${isDone ? 'done' : ''}">
        <span class="stepper__num">${isDone ? '✓' : s.id}</span>
        <span>${s.icon} ${s.label}</span>
      </div>
      ${i < STEPS.length - 1 ? '<span class="stepper__sep"></span>' : ''}
    `;
  }).join('');
}

function renderSummary() {
  const items = cart.items();
  const itemsEl = qs('#summaryItems');
  if (itemsEl) {
    itemsEl.innerHTML = items.length
      ? items.map((i) => `
          <div class="summary__row" style="margin-bottom:8px">
            <div style="display:flex;align-items:center;gap:8px">
              ${i.image ? `<img src="${i.image}" style="width:32px;height:32px;border-radius:4px;object-fit:cover" alt="">` : ''}
              <div>
                <strong style="font-size:var(--fs-sm)">${escapeHtml(i.name)}</strong>
                <div class="muted small">${i.qty} × ${formatKES(i.price)} / ${escapeHtml(i.unit || 'unit')}</div>
              </div>
            </div>
            <strong>${formatKES(i.price * i.qty)}</strong>
          </div>`).join('')
      : '<p class="small muted">No items in cart.</p>';
  }

  const subtotal = items.reduce((s, i) => s + (Number(i.price) * Number(i.qty)), 0);
  const dc = calculateDelivery(deliveryOpts);
  const fin = calculateOrderFinancials({ subtotal, delivery: items.length ? dc.totalFee : 0 });

  const setText = (sel, val) => { const n = qs(sel); if (n) n.textContent = val; };
  setText('#sumSubtotal', formatKES(fin.subtotal));
  setText('#sumServiceFee', formatKES(fin.buyerServiceFee));
  setText('#sumDelivery', items.length && fin.deliveryFee ? formatKES(fin.deliveryFee) : '—');
  setText('#sumTotal', formatKES(fin.total));
}

/* =================================== STEP 1: DELIVERY & VEHICLE SELECTION */
function deliveryStep() {
  const user = store.getUser();
  const d = delivery || {};
  const items = cart.items();
  
  // Group unique farm depot origins
  const uniqueOrigins = Array.from(new Set(items.map(i => i.county || 'Uasin Gishu')));
  const primaryOrigin = uniqueOrigins[0] || 'Uasin Gishu';
  const sellerTown = items[0]?.location || 'Eldoret';

  deliveryOpts.weightKg = estimateCargoWeight(items);
  deliveryOpts.distanceKm = estimateDistance(primaryOrigin, d.county || primaryOrigin);

  const initialEmail = d.email || user?.email || '';

  stepEl.innerHTML = `
  <form class="card card--pad" id="deliveryForm" novalidate style="box-shadow:var(--shadow-sm)">
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px">
      <h2 style="font-size:var(--fs-lg);margin:0">📍 Step 1: Delivery Destination &amp; Transport</h2>
      <span class="badge badge--green">Step 1 of 2</span>
    </div>

    <!-- ORIGIN & MULTI-FARMER NOTICE -->
    <div class="card card--pad mb-4" style="background:#f0fdf4;border:1.5px solid var(--green-600)">
      <div style="display:flex;align-items:flex-start;gap:12px">
        <span style="font-size:2.2rem">🚚</span>
        <div>
          <strong style="color:var(--green-950);font-size:var(--fs-md)">SokoShamba Managed Transport Service</strong>
          <p class="small muted mt-1" style="margin-bottom:0">
            ${uniqueOrigins.length > 1
              ? `Multi-Farm Cart: Sourcing from <strong>${uniqueOrigins.join(' & ')} Farm Depots</strong>. SokoShamba consolidates pickup and dispatches dedicated transport directly to your door.`
              : `Produce Origin: <strong>${escapeHtml(sellerTown)}, ${escapeHtml(primaryOrigin)} Farm Depot</strong>. SokoShamba operations coordinates harvest packaging and dedicated transport.`}
          </p>
        </div>
      </div>
    </div>

    <div class="grid-2">
      <div class="field">
        <label for="name">Recipient Full Name <span class="req">*</span></label>
        <input class="input" id="name" name="name" value="${escapeHtml(d.name || user?.fullName || '')}" autocomplete="name" placeholder="e.g. John Kamau" required>
      </div>
      <div class="field">
        <label for="phone">Recipient Phone Number (for Delivery Calls) <span class="req">*</span></label>
        <input class="input" id="phone" name="phone" type="tel" value="${escapeHtml(d.phone || user?.phone || '')}" autocomplete="tel" placeholder="0712345678" required>
      </div>
    </div>

    <div class="field">
      <label for="email">Recipient Email Address (for Order Receipt &amp; Live Tracking) <span class="req">*</span></label>
      <input class="input" id="email" name="email" type="email" value="${escapeHtml(initialEmail)}" autocomplete="email" placeholder="e.g. johnkamau@gmail.com" required>
      <p class="small muted" style="margin-top:4px;font-size:12px">Your official SokoShamba invoice, payment receipt, and transport dispatch updates will be emailed here.</p>
    </div>

    <div class="grid-2">
      <div class="field">
        <label for="county">Destination County <span class="req">*</span></label>
        <select class="select" id="county" name="county" required>
          <option value="">Select County</option>
          ${COUNTIES.map((c) => `<option ${d.county === c || (!d.county && c === primaryOrigin) ? 'selected' : ''}>${c}</option>`).join('')}
        </select>
      </div>
      <div class="field">
        <label for="town">Town / Landmark / Estate <span class="req">*</span></label>
        <input class="input" id="town" name="town" value="${escapeHtml(d.town || '')}" placeholder="e.g. Eldoret / Kapseret / Westlands" required>
      </div>
    </div>

    <div class="field">
      <label for="line">Exact Street Address / Landmark / Gate <span class="req">*</span></label>
      <input class="input" id="line" name="line" value="${escapeHtml(d.line || '')}" placeholder="e.g. Kapseret Road, Gate 4 opposite Shell Station" required>
    </div>

    <!-- DYNAMIC FORMULA & VEHICLE SOURCING PREVIEW -->
    <div id="feeEstimate" class="alert alert--info mt-4" style="background:#f8fafc;border-color:#cbd5e1"></div>

    <div class="form-actions" style="margin-top:24px;display:flex;justify-content:space-between;align-items:center">
      <a class="btn btn--outline" href="cart.html">← Back to Cart</a>
      <button class="btn btn--primary btn--lg" type="submit" id="btnGoToPayment">
        Proceed to Payment →
      </button>
    </div>
  </form>`;

  const form = qs('#deliveryForm');

  const updateFee = () => {
    const countyVal = qs('#county')?.value || primaryOrigin;
    deliveryOpts.distanceKm = estimateDistance(primaryOrigin, countyVal);
    deliveryOpts.weightKg = estimateCargoWeight(items);
    const dc = calculateDelivery(deliveryOpts);
    
    const feeBox = qs('#feeEstimate');
    if (feeBox) {
      const validation = validateDelivery(deliveryOpts.distanceKm, deliveryOpts.weightKg, items.reduce((s, i) => s + i.price * i.qty, 0));
      feeBox.innerHTML = `
        <span aria-hidden="true" style="font-size:1.8rem">${dc.icon}</span>
        <div style="flex:1">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:4px">
            <strong style="color:var(--green-950);font-size:15px">
              Calculated Delivery Fare: ${formatKES(dc.totalFee)}
            </strong>
            <span class="badge badge--green">${dc.methodName}</span>
          </div>
          <p class="small muted" style="margin:4px 0 2px">
            Formula: <strong>${escapeHtml(dc.formula)}</strong>
          </p>
          <span class="small" style="color:var(--green-800);font-weight:600">
            Total Cargo: ~${deliveryOpts.weightKg} kg · Sourced vehicle matched for safe transport.
          </span>
          ${validation.warning ? `<div class="alert alert--warn mt-2" style="font-size:12px;padding:8px 12px">${validation.message}</div>` : ''}
        </div>`;
    }
    renderSummary();
  };

  form.addEventListener('input', updateFee);
  form.addEventListener('change', updateFee);
  updateFee();

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = qs('#name')?.value.trim();
    const phone = qs('#phone')?.value.trim();
    const email = qs('#email')?.value.trim();
    const county = qs('#county')?.value.trim();
    const town = qs('#town')?.value.trim();
    const line = qs('#line')?.value.trim();

    if (!name || !phone || !email || !county || !town || !line) {
      toast('Please fill in all required delivery and contact details.', 'warn');
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      toast('Please enter a valid email address.', 'warn');
      return;
    }

    // Smart delivery validation
    const subtotalCheck = items.reduce((s, i) => s + (Number(i.price) * Number(i.qty)), 0);
    const validation = validateDelivery(deliveryOpts.distanceKm, deliveryOpts.weightKg, subtotalCheck);
    if (!validation.valid) {
      toast(validation.message, 'warn');
      return;
    }

    delivery = {
      name,
      phone: normalizePhone(phone),
      email: email.toLowerCase(),
      type: 'delivery',
      county,
      town,
      line,
      distanceKm: deliveryOpts.distanceKm,
      weightKg: deliveryOpts.weightKg
    };

    write(KEYS.settings, { ...read(KEYS.settings, {}), lastDelivery: delivery });
    step = 2;
    render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
}

/* ==================================== STEP 2: UPFRONT PAYMENT & PLACE */
function paymentStep() {
  const items = cart.items();
  const subtotal = items.reduce((s, i) => s + (Number(i.price) * Number(i.qty)), 0);
  const dc = calculateDelivery(deliveryOpts);
  const fin = calculateOrderFinancials({ subtotal, delivery: dc.totalFee });
  const total = fin.total;
  const user = store.getUser();
  const defaultPhone = delivery?.phone || user?.phone || '0740793959';
  const buyerEmail = delivery?.email || user?.email || 'customer@sokoshamba.co.ke';

  stepEl.innerHTML = `
  <div class="card card--pad" id="payBox" style="box-shadow:var(--shadow-sm)">
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px">
      <h2 style="font-size:var(--fs-lg);margin:0">💳 Step 2: Pay &amp; Place Order</h2>
      <span class="badge badge--green">Step 2 of 2</span>
    </div>

    <!-- TRANSPARENT PRICING CARD -->
    <div class="alert alert--success mb-4" style="background:#f0fdf4;border:1.5px solid var(--green-600)">
      <span aria-hidden="true" style="font-size:1.8rem">🛡️</span>
      <div style="flex:1">
        <strong>Transparent Order Breakdown:</strong><br>
        <div style="display:flex;justify-content:space-between;font-size:13px;margin-top:6px">
          <span>Produce Subtotal:</span><strong>${formatKES(fin.subtotal)}</strong>
        </div>
        <div style="display:flex;justify-content:space-between;font-size:13px">
          <span>SokoShamba Service Fee:</span><strong>${formatKES(fin.buyerServiceFee)}</strong>
        </div>
        <div style="display:flex;justify-content:space-between;font-size:13px">
          <span>Calculated Delivery (${dc.distanceKm} km, ~${dc.weightKg} kg via ${dc.methodName}):</span><strong>${formatKES(fin.deliveryFee)}</strong>
        </div>
        <div style="display:flex;justify-content:space-between;font-size:16px;border-top:1.5px solid var(--green-600);padding-top:6px;margin-top:6px;color:#0f5132">
          <strong>Total to Pay:</strong><strong style="font-size:18px">${formatKES(total)}</strong>
        </div>
      </div>
    </div>

    <!-- DELIVERY & RECEIPT NOTIFICATION PREVIEW -->
    <div class="card card--pad mb-4" style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px">
      <div style="display:flex;justify-content:space-between;align-items:center">
        <div>
          <span class="small muted">Delivering To:</span><br>
          <strong>${escapeHtml(delivery?.name || 'Customer')}</strong> · 📞 ${escapeHtml(delivery?.phone || defaultPhone)}<br>
          <span class="small">📧 Receipt &amp; Updates sent to: <strong>${escapeHtml(buyerEmail)}</strong></span><br>
          <span class="small">${escapeHtml(delivery?.line || '')}, ${escapeHtml(delivery?.town || '')}, ${escapeHtml(delivery?.county || '')}</span>
        </div>
        <button class="btn btn--outline btn--sm" id="editDeliveryBtn" type="button">✏️ Edit</button>
      </div>
    </div>

    <form id="upfrontPayForm" novalidate>
      <div class="card card--pad mb-4" style="background:#f0fdf4;border:1.5px solid var(--green-600)">
        <div style="display:flex;align-items:center;gap:12px">
          <span style="font-size:2rem">💳</span>
          <div>
            <strong style="color:var(--green-950);font-size:var(--fs-md)">Paystack Live Payment Gateway</strong>
            <p class="small muted mt-1" style="margin-bottom:0">
              Instant M-Pesa STK PIN prompt sent directly to your phone, or secure Visa/Mastercard payment. 100% Escrow Protected.
            </p>
          </div>
        </div>
      </div>

      <div class="form-actions mt-5" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:gap:12px">
        <button class="btn btn--outline" type="button" id="backToDelivery">← Edit Delivery Details</button>
        <button class="btn btn--primary btn--lg" type="submit" id="payAndPlaceBtn" style="background:#0f5132;font-weight:700;font-size:1.1rem;padding:14px 24px">
          💳 Pay ${formatKES(total)} via Paystack Live
        </button>
      </div>
    </form>

    <div id="payProgressZone" class="mt-4" hidden></div>
  </div>`;

  qs('#editDeliveryBtn')?.addEventListener('click', () => { step = 1; render(); });
  qs('#backToDelivery')?.addEventListener('click', () => { step = 1; render(); });

  const form = qs('#upfrontPayForm');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const payBtn = qs('#payAndPlaceBtn');
    const orderRef = 'SS-' + Math.floor(100000 + Math.random() * 900000);
    const sellerCounty = items[0]?.county || 'Uasin Gishu';
    const sellerId = items[0]?.sellerId || null;
    const sellerName = items[0]?.seller || 'Farmer';
    const sellerPhone = items[0]?.sellerPhone || '+254740793959';
    const sellerEmail = items[0]?.sellerEmail || 'virrtech@gmail.com';

    const completeOrderSuccess = async (receiptCode, methodLabel) => {
      const orderTimeline = [
        { label: `Payment confirmed (${formatKES(fin.total)} via ${methodLabel} · Ref: ${receiptCode})`, at: 'Just now' },
        { label: 'SokoShamba operations coordinating harvest packaging & transport dispatch', at: 'Just now' }
      ];

      const orderObj = {
        id: orderRef,
        reference: orderRef,
        items,
        address: delivery,
        deliveryType: 'delivery',
        sellerId,
        seller: sellerName,
        sellerPhone,
        sellerEmail,
        buyerId: user?.id || null,
        buyerName: delivery?.name || user?.fullName || 'Buyer',
        buyerPhone: delivery?.phone || user?.phone || '0740793959',
        buyerEmail,
        
        // Exact Stored Financial Snapshot:
        subtotal: fin.subtotal,
        buyerServiceFee: fin.buyerServiceFee,
        deliveryFee: fin.deliveryFee,
        total: fin.total,
        farmerCommissionRate: fin.farmerCommissionRate,
        farmerCommission: fin.farmerCommission,
        farmerNetPayout: fin.farmerNetPayout,
        
        deliveryVehicle: dc.methodName,
        deliveryFormula: dc.formula,
        paymentMethod: methodLabel,
        paymentStatus: 'Paid',
        status: 'Payment Received',
        payoutStatus: 'pending',
        payoutAt: null,
        payoutBy: null,
        payoutNotes: '',
        mpesaReceipt: receiptCode,
        created_at: new Date().toISOString(),
        timeline: orderTimeline
      };

      store.addOrder(orderObj);

      let orderDbId = null;

      try {
        const sb = await getSupabase();
        let accessToken = null;
        if (sb) {
          const { data: { session } } = await sb.auth.getSession();
          accessToken = session?.access_token || null;
        }

        const vehicle = getRecommendedVehicle(deliveryOpts.weightKg);
        const riderPayout = Math.round(fin.deliveryFee * 0.90);

        const res = await fetch('/api/place-order', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {})
          },
          body: JSON.stringify({
            order: {
              reference: orderRef,
              sellerId,
              subtotal: fin.subtotal,
              serviceFee: fin.buyerServiceFee,
              deliveryFee: fin.deliveryFee,
              total: fin.total,
              farmerCommissionRate: fin.farmerCommissionRate,
              farmerCommission: fin.farmerCommission,
              farmerNetPayout: fin.farmerNetPayout,
              paymentMethod: methodLabel,
              mpesaReceipt: receiptCode,
              address: delivery,
              timeline: orderTimeline
            },
            items: items.map(i => ({
              productId: i.id || i.productId || null,
              name: i.name,
              price: i.price,
              qty: i.qty,
              unit: i.unit,
              image: i.image || null
            })),
            deliveryJob: {
              vehicleType: vehicle.name || 'Boda-boda',
              distanceKm: deliveryOpts.distanceKm,
              weightKg: deliveryOpts.weightKg,
              feeTotal: fin.deliveryFee,
              riderEarns: riderPayout,
              platformEarns: fin.deliveryFee - riderPayout,
              pickupCounty: sellerCounty,
              pickupLocation: (items[0]?.location || 'Eldoret') + ', ' + sellerCounty + ' Farm Depot',
              dropoffCounty: delivery?.county || 'Nairobi',
              dropoffLocation: (delivery?.town || '') + ', ' + (delivery?.line || '')
            }
          })
        });

        const out = await res.json().catch(() => ({}));
        if (!res.ok || !out.ok) {
          console.warn('[checkout] order persistence note:', out.error || res.status, out.detail || '');
        } else {
          orderDbId = out.orderId || null;
        }
      } catch (e) {
        console.warn('[checkout] Supabase insert note:', e);
      }

      cart.clear();
      refreshHeaderBadges();

      store.pushNotification({
        type: 'payment',
        title: `Payment Received for ${orderRef}`,
        body: `${formatKES(fin.total)} paid via ${methodLabel}. Ref: ${receiptCode}.`
      });

      // Trigger automatic multi-channel email receipts & ops alerts (Buyer, Farmer, Admin)
      triggerOrderPlacementEmails(orderObj).catch((e) => console.warn('[email-dispatch]', e));

      toast(`✅ Payment confirmed (${receiptCode})! Order placed.`, 'success');

      setTimeout(() => {
        window.location.href = `order-details.html?id=${encodeURIComponent(orderRef)}`;
      }, 1000);
    };

    // Paystack Live Card / Mobile Money (M-Pesa)
    if (window.PaystackPop) {
      setButtonLoading(payBtn, true, 'Opening Paystack Live…');
      
      const handler = window.PaystackPop.setup({
        key: PAYSTACK.publicKey,
        email: buyerEmail,
        amount: Math.round(fin.total * 100),
        currency: 'KES',
        channels: ['card', 'mobile_money', 'bank_transfer'],
        ref: orderRef,
        callback: function(response) {
          setButtonLoading(payBtn, false);
          completeOrderSuccess(response.reference || ('PSTK-' + Date.now()), 'Paystack Live (Card & M-Pesa)');
        },
        onClose: function() {
          setButtonLoading(payBtn, false);
          toast('Payment cancelled.', 'info');
        }
      });
      handler.openIframe();
    } else {
      toast('Paystack payment gateway is loading. Please check your connection.', 'warn');
    }
  });
}

/* ================================================== MAIN RENDER LOOP */
function render() {
  renderStepper();

  const items = cart.items();

  if (!items.length && step === 1) {
    stepEl.innerHTML = `
      <div class="card card--pad" style="text-align:center;padding:40px 20px;box-shadow:var(--shadow-sm)">
        <div style="font-size:3.5rem" aria-hidden="true">🛒</div>
        <h2 style="font-size:var(--fs-lg);margin-bottom:8px">Your cart is empty</h2>
        <p class="muted mb-4" style="max-width:440px;margin-inline:auto">Add fresh produce or farm inputs from the marketplace to check out and pay.</p>
        <div class="flex gap-3 justify-center wrap">
          <a class="btn btn--primary btn--lg" href="marketplace.html">Browse Marketplace</a>
          <button class="btn btn--outline btn--lg" id="addSampleProduceBtn" type="button" style="border-color:var(--green-600);color:var(--green-700)">🌾 Add Sample Produce (Test Checkout)</button>
        </div>
      </div>`;
    renderSummary();

    qs('#addSampleProduceBtn')?.addEventListener('click', () => {
      cart.add({
        productId: 'prod-demo-maize',
        name: 'Grade 1 Dry White Maize (90kg Bag)',
        price: 3200,
        unit: '90kg bag',
        image: 'https://images.unsplash.com/photo-1551754655-cd27e38d2076?w=600&auto=format&fit=crop&q=80',
        seller: 'Kaptumo Farmers Cooperative',
        county: 'Uasin Gishu'
      }, 1);
      toast('Added Grade 1 Dry White Maize to cart! 🌾', 'success');
      refreshHeaderBadges();
      render();
    });
    return;
  }

  renderSummary();
  if (step === 1) deliveryStep();
  else if (step === 2) paymentStep();
}

// Initial render
try {
  render();
} catch (err) {
  console.error('Checkout render error:', err);
  if (stepEl) {
    stepEl.innerHTML = `<div class="alert alert--error">Unable to load checkout: ${escapeHtml(err.message)}</div>`;
  }
}
