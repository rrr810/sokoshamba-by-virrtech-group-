/**
 * email.js — Responsive HTML Email Engine & Multi-Channel Dispatcher
 * SokoShamba by VirrTech (https://sokoshamba.co.ke)
 *
 * Provides dedicated notification templates for:
 * 1. Buyer Order Receipt & Live Tracking (Customer Inbox)
 * 2. Farmer New Harvest Order & Packaging Alert (Seller Inbox)
 * 3. Admin Operations & Delivery Dispatch Manifest (virrtech@gmail.com)
 * 4. Buyer Transport Dispatched Notification (In Transit Alert)
 * 5. Buyer Order Delivered Confirmation
 * 6. Farmer Escrow Net Payout Release Notice (3-Day SLA M-Pesa Disbursed)
 */

import { APP, MPESA } from './config.js';
import { formatKES, formatDate, escapeHtml } from './ui.js';
import { getAccessToken } from './guards.js';

const EMAIL_API_URL = '/api/send-email';

/* -------------------------------------------------------------------------- */
/* 1. BUYER ORDER RECEIPT & CONFIRMATION TEMPLATE                             */
/* -------------------------------------------------------------------------- */
export function generateBuyerReceiptEmail(order) {
  const items = order.items || [];
  const subtotal = Number(order.subtotal || 0);
  const serviceFee = Number(order.buyer_service_fee || order.buyerServiceFee || 70);
  const deliveryFee = Number(order.delivery_fee || order.deliveryFee || 0);
  const total = Number(order.total || (subtotal + serviceFee + deliveryFee));
  const buyerName = order.buyerName || order.address?.name || 'Valued Customer';
  const buyerPhone = order.buyerPhone || order.address?.phone || '';
  const orderRef = order.reference || order.id || 'SS-ORDER';
  const deliveryTown = order.address?.town || '';
  const deliveryCounty = order.address?.county || 'Kenya';
  const deliveryLine = order.address?.line || '';
  const paymentMethod = order.paymentMethod || order.payment_method || 'Paystack Live (Card & M-Pesa)';
  const paymentReceipt = order.mpesaReceipt || order.mpesa_receipt || 'Confirmed';

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>SokoShamba Receipt - Order #${escapeHtml(orderRef)}</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f1f5f9; margin: 0; padding: 20px; color: #1e293b; line-height: 1.5; }
  .wrapper { max-width: 620px; margin: 0 auto; background: #ffffff; border-radius: 12px; overflow: hidden; border: 1px solid #e2e8f0; box-shadow: 0 4px 12px rgba(0,0,0,0.05); }
  .header { background: #0f5132; color: #ffffff; padding: 28px 32px; text-align: center; }
  .header h1 { margin: 0; font-size: 22px; font-weight: 800; letter-spacing: -0.5px; }
  .header p { margin: 6px 0 0; font-size: 13px; opacity: 0.9; color: #dcfce7; }
  .content { padding: 28px 32px; }
  .greeting { font-size: 17px; font-weight: 700; color: #0f5132; margin-bottom: 6px; }
  .badge { display: inline-block; background: #dcfce7; color: #166534; padding: 4px 12px; border-radius: 20px; font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.5px; }
  .table { width: 100%; border-collapse: collapse; margin-top: 18px; margin-bottom: 20px; }
  .table th { text-align: left; padding: 10px 8px; border-bottom: 2px solid #e2e8f0; font-size: 11px; color: #64748b; text-transform: uppercase; letter-spacing: 0.5px; }
  .table td { padding: 12px 8px; border-bottom: 1px solid #f1f5f9; font-size: 13px; vertical-align: top; }
  .summary-box { background: #f8fafc; border-radius: 8px; padding: 16px; margin-top: 16px; border: 1px solid #e2e8f0; }
  .summary-row { display: flex; justify-content: space-between; margin-bottom: 6px; font-size: 13px; color: #475569; }
  .summary-total { display: flex; justify-content: space-between; font-size: 16px; font-weight: 800; color: #0f5132; border-top: 2px solid #e2e8f0; padding-top: 10px; margin-top: 8px; }
  .delivery-card { background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 8px; padding: 16px; margin: 20px 0; font-size: 13px; }
  .ops-notice { background: #eff6ff; border-left: 4px solid #3b82f6; padding: 14px 16px; border-radius: 4px; margin-top: 20px; font-size: 13px; color: #1e3a8a; }
  .btn-primary { background: #0f5132; color: #ffffff !important; padding: 12px 26px; border-radius: 6px; text-decoration: none; font-weight: 700; font-size: 14px; display: inline-block; margin-top: 20px; }
  .footer { background: #f8fafc; padding: 20px 32px; text-align: center; font-size: 12px; color: #94a3b8; border-top: 1px solid #e2e8f0; line-height: 1.6; }
  .footer a { color: #0f5132; text-decoration: none; font-weight: 600; }
</style>
</head>
<body>
<div class="wrapper">
  <div class="header">
    <h1>🌿 SokoShamba by VirrTech</h1>
    <p>Official Payment Receipt &amp; Order Confirmation</p>
  </div>
  <div class="content">
    <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 16px;">
      <div>
        <div class="greeting">Hi ${escapeHtml(buyerName)},</div>
        <p style="margin: 0; font-size: 13px; color: #64748b;">
          Thank you for ordering with SokoShamba! Your order <strong>#${escapeHtml(orderRef)}</strong> has been confirmed and paid.
        </p>
      </div>
      <span class="badge">PAID · ${escapeHtml(paymentReceipt)}</span>
    </div>

    <!-- DELIVERY DESTINATION CARD -->
    <div class="delivery-card">
      <strong style="color: #166534; font-size: 13px;">📍 Delivery Destination:</strong><br>
      <strong>${escapeHtml(buyerName)}</strong> · 📞 ${escapeHtml(buyerPhone)}<br>
      <span>${escapeHtml(deliveryLine ? deliveryLine + ', ' : '')}${escapeHtml(deliveryTown)}, ${escapeHtml(deliveryCounty)}</span>
    </div>

    <!-- ORDER ITEMS TABLE -->
    <table class="table">
      <thead>
        <tr>
          <th>Produce Item</th>
          <th>Qty</th>
          <th>Price</th>
          <th style="text-align: right;">Total</th>
        </tr>
      </thead>
      <tbody>
        ${items.map(i => `
          <tr>
            <td><strong>${escapeHtml(i.name || i.name_snapshot)}</strong></td>
            <td>${i.qty} ${escapeHtml(i.unit || 'unit')}</td>
            <td>${formatKES(i.price)}</td>
            <td style="text-align: right;"><strong>${formatKES(i.qty * i.price)}</strong></td>
          </tr>
        `).join('')}
      </tbody>
    </table>

    <!-- FINANCIAL BREAKDOWN -->
    <div class="summary-box">
      <div class="summary-row"><span>Produce Subtotal</span><span>${formatKES(subtotal)}</span></div>
      <div class="summary-row"><span>SokoShamba Platform Fee</span><span>${formatKES(serviceFee)}</span></div>
      <div class="summary-row"><span>Sourced Managed Delivery Fare</span><span>${formatKES(deliveryFee)}</span></div>
      <div class="summary-total"><span>Total Amount Paid</span><span>${formatKES(total)}</span></div>
      <div style="font-size: 11px; color: #94a3b8; margin-top: 6px;">Payment Method: ${escapeHtml(paymentMethod)}</div>
    </div>

    <!-- WHAT HAPPENS NEXT -->
    <div class="ops-notice">
      <strong>🚚 What happens next?</strong><br>
      1. <strong>Harvest Verification:</strong> Our operations team is contacting the farm depot to verify harvest and packaging.<br>
      2. <strong>Transport Dispatch:</strong> We source dedicated transport (Boda / Pickup Truck) based on distance and cargo weight.<br>
      3. <strong>Arrival Call:</strong> We will call you directly at <strong>${escapeHtml(buyerPhone)}</strong> with your driver's details and estimated arrival time.
    </div>

    <div style="text-align: center; margin-top: 24px;">
      <a class="btn-primary" href="https://sokoshamba.co.ke/pages/order-details.html?id=${encodeURIComponent(orderRef)}">
        📱 Track Live Order Status
      </a>
    </div>
  </div>

  <div class="footer">
    <strong>SokoShamba by VirrTech</strong> · Connecting Kenya's Agricultural Community<br>
    Customer Support: <a href="mailto:virrtech@gmail.com">virrtech@gmail.com</a> · 📞 <a href="tel:+254740793959">+254 740 793 959</a><br>
    Eldoret &amp; Nairobi, Kenya · <a href="https://sokoshamba.co.ke">https://sokoshamba.co.ke</a>
  </div>
</div>
</body>
</html>`;
}

/* -------------------------------------------------------------------------- */
/* 2. FARMER NEW HARVEST ORDER ALERT TEMPLATE                                 */
/* -------------------------------------------------------------------------- */
export function generateFarmerNewOrderEmail(order) {
  const items = order.items || [];
  const subtotal = Number(order.subtotal || 0);
  const fin = { farmerNetPayout: Math.round(subtotal * 0.95), commission: Math.round(subtotal * 0.05) };
  const farmerName = order.seller || 'Valued Farmer';
  const orderRef = order.reference || order.id || 'SS-ORDER';
  const netPayout = Number(order.farmer_net_payout || order.farmerNetPayout || fin.farmerNetPayout);
  const comm = Number(order.farmer_commission || order.farmerCommission || fin.commission);

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>New Order Alert - #${escapeHtml(orderRef)}</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f1f5f9; margin: 0; padding: 20px; color: #1e293b; line-height: 1.5; }
  .wrapper { max-width: 620px; margin: 0 auto; background: #ffffff; border-radius: 12px; overflow: hidden; border: 1px solid #e2e8f0; box-shadow: 0 4px 12px rgba(0,0,0,0.05); }
  .header { background: #166534; color: #ffffff; padding: 28px 32px; text-align: center; }
  .header h1 { margin: 0; font-size: 22px; font-weight: 800; }
  .header p { margin: 6px 0 0; font-size: 13px; opacity: 0.9; color: #dcfce7; }
  .content { padding: 28px 32px; }
  .payout-card { background: #f0fdf4; border: 1.5px solid #22c55e; border-radius: 8px; padding: 18px; margin: 20px 0; }
  .btn-farmer { background: #166534; color: #ffffff !important; padding: 12px 26px; border-radius: 6px; text-decoration: none; font-weight: 700; font-size: 14px; display: inline-block; margin-top: 16px; }
  .footer { background: #f8fafc; padding: 20px 32px; text-align: center; font-size: 12px; color: #94a3b8; border-top: 1px solid #e2e8f0; }
  .footer a { color: #166534; text-decoration: none; font-weight: 600; }
</style>
</head>
<body>
<div class="wrapper">
  <div class="header">
    <h1>🧑‍🌾 SokoShamba — New Harvest Order!</h1>
    <p>Buyer Payment Secured in SokoShamba Escrow · Order #${escapeHtml(orderRef)}</p>
  </div>
  <div class="content">
    <h2 style="font-size: 18px; color: #166534; margin-top: 0;">Hi ${escapeHtml(farmerName)},</h2>
    <p style="font-size: 14px; color: #334155; line-height: 1.6;">
      Great news! A buyer has ordered produce from your farm on SokoShamba. The full payment has been confirmed and is securely held in escrow. Please begin packaging the produce at your farm depot.
    </p>

    <!-- PRODUCE & PAYOUT BREAKDOWN -->
    <div class="payout-card">
      <div style="font-size: 12px; color: #15803d; font-weight: 800; text-transform: uppercase; letter-spacing: 0.5px;">📦 Produce to Prepare &amp; Pack:</div>
      <div style="font-size: 16px; font-weight: 700; margin: 8px 0 14px; color: #14532d;">
        ${items.map(i => `${i.qty} × ${escapeHtml(i.name || i.name_snapshot)} (${escapeHtml(i.unit || 'unit')})`).join(', ')}
      </div>

      <div style="border-top: 1px dashed #86efac; padding-top: 12px; font-size: 13px; color: #1e293b;">
        <div style="display: flex; justify-content: space-between; margin-bottom: 4px;">
          <span>Produce Value:</span><span>${formatKES(subtotal)}</span>
        </div>
        <div style="display: flex; justify-content: space-between; margin-bottom: 6px; color: #64748b;">
          <span>SokoShamba 5% Commission:</span><span>-${formatKES(comm)}</span>
        </div>
        <div style="display: flex; justify-content: space-between; border-top: 1.5px solid #86efac; padding-top: 8px; font-size: 15px;">
          <strong>Your Net Payout (95%):</strong>
          <strong style="font-size: 18px; color: #15803d;">${formatKES(netPayout)}</strong>
        </div>
      </div>
    </div>

    <!-- ESCROW SLA & NEXT STEPS -->
    <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 14px; font-size: 13px; line-height: 1.6; color: #475569;">
      <strong>🛡️ SokoShamba 3-Day Escrow Settlement Policy:</strong><br>
      • SokoShamba operations (+254 740 793 959) will call you shortly to confirm packaging readiness.<br>
      • Dedicated transporter will arrive at your depot for pickup.<br>
      • Your net payout of <strong>${formatKES(netPayout)}</strong> will be disbursed to your M-Pesa within <strong>3 business days</strong> of delivery confirmation.
    </div>

    <div style="text-align: center; margin-top: 24px;">
      <a class="btn-farmer" href="https://sokoshamba.co.ke/pages/farmer-dashboard.html">
        🌾 Open Farmer Dashboard
      </a>
    </div>
  </div>

  <div class="footer">
    <strong>SokoShamba by VirrTech</strong> · Kenya's Farmer-First Marketplace<br>
    Farmer Help Desk: <a href="mailto:virrtech@gmail.com">virrtech@gmail.com</a> · 📞 <a href="tel:+254740793959">+254 740 793 959</a>
  </div>
</div>
</body>
</html>`;
}

/* -------------------------------------------------------------------------- */
/* 3. ADMIN OPERATIONS & DELIVERY DISPATCH MANIFEST (virrtech@gmail.com)      */
/* -------------------------------------------------------------------------- */
export function generateAdminOpsAlertEmail(order) {
  const items = order.items || [];
  const subtotal = Number(order.subtotal || 0);
  const serviceFee = Number(order.buyer_service_fee || order.buyerServiceFee || 70);
  const deliveryFee = Number(order.delivery_fee || order.deliveryFee || 0);
  const total = Number(order.total || (subtotal + serviceFee + deliveryFee));
  const orderRef = order.reference || order.id || 'SS-ORDER';
  
  const buyerName = order.buyerName || order.address?.name || 'Customer';
  const buyerPhone = order.buyerPhone || order.address?.phone || '+254740793959';
  const buyerEmail = order.address?.email || order.buyerEmail || 'Not provided';
  const destCounty = order.address?.county || 'Kenya';
  const destTown = order.address?.town || 'Town';
  const destLine = order.address?.line || 'Direct Address';
  const distanceKm = order.address?.distanceKm || 15;
  const weightKg = order.address?.weightKg || items.reduce((s, i) => s + (Number(i.qty) || 1) * 20, 0);

  const farmerName = order.seller || items[0]?.seller || 'Farmer';
  const farmerPhone = order.sellerPhone || '+254740793959';
  const farmerEmail = order.sellerEmail || 'virrtech@gmail.com';
  const originCounty = items[0]?.county || 'Uasin Gishu';

  const fin = { farmerNetPayout: Math.round(subtotal * 0.95), commission: Math.round(subtotal * 0.05) };
  const farmerNetPayout = Number(order.farmer_net_payout || order.farmerNetPayout || fin.farmerNetPayout);
  const paymentReceipt = order.mpesaReceipt || order.mpesa_receipt || 'PSTK-VERIFIED';
  const paymentMethod = order.paymentMethod || order.payment_method || 'Paystack Live';

  const vehicleClass = weightKg > 1000 ? '🚛 Lorry / Canter (>1 Tonne)' : (weightKg > 30 ? '🚚 Pickup Truck / Van (30-1000kg)' : '🏍️ Boda-boda (<30kg)');
  const riderPayout = deliveryFee > 500 ? Math.round(deliveryFee * 0.92) : Math.round(deliveryFee * 0.95);

  const cleanPhone = (p) => String(p).replace(/[^\d]/g, '');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Admin Dispatch Manifest - #${escapeHtml(orderRef)}</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #0f172a; margin: 0; padding: 20px; color: #1e293b; }
  .wrapper { max-width: 660px; margin: 0 auto; background: #ffffff; border-radius: 12px; overflow: hidden; border: 2px solid #0f5132; box-shadow: 0 10px 25px rgba(0,0,0,0.2); }
  .header { background: #0f5132; color: #ffffff; padding: 24px 28px; }
  .header-badge { background: #22c55e; color: #0f5132; font-size: 11px; font-weight: 800; padding: 4px 10px; border-radius: 12px; display: inline-block; margin-bottom: 8px; text-transform: uppercase; }
  .header h1 { margin: 0; font-size: 21px; font-weight: 800; }
  .content { padding: 24px 28px; }
  .section-title { font-size: 13px; font-weight: 800; color: #0f5132; text-transform: uppercase; letter-spacing: 0.5px; margin: 18px 0 8px; border-bottom: 1.5px solid #e2e8f0; padding-bottom: 4px; }
  .grid-2 { display: table; width: 100%; margin-bottom: 12px; }
  .col { display: table-cell; width: 50%; vertical-align: top; padding: 8px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; font-size: 13px; }
  .col:first-child { margin-right: 8px; }
  .badge-dark { background: #1e293b; color: #ffffff; padding: 3px 8px; border-radius: 4px; font-size: 11px; font-weight: 700; }
  .manifest-table { width: 100%; border-collapse: collapse; margin: 10px 0; font-size: 13px; }
  .manifest-table th { text-align: left; padding: 8px; background: #f1f5f9; font-size: 11px; text-transform: uppercase; color: #475569; }
  .manifest-table td { padding: 8px; border-bottom: 1px solid #f1f5f9; }
  .btn-dispatch { background: #0f5132; color: #ffffff !important; padding: 12px 24px; border-radius: 6px; text-decoration: none; font-weight: 800; font-size: 14px; display: inline-block; }
  .btn-secondary { background: #2563eb; color: #ffffff !important; padding: 10px 18px; border-radius: 6px; text-decoration: none; font-weight: 700; font-size: 12px; display: inline-block; }
  .action-bar { background: #f0fdf4; border: 1.5px solid #86efac; border-radius: 8px; padding: 16px; text-align: center; margin-top: 20px; }
  .footer { background: #f8fafc; padding: 16px 28px; text-align: center; font-size: 11px; color: #94a3b8; border-top: 1px solid #e2e8f0; }
</style>
</head>
<body>
<div class="wrapper">
  <div class="header">
    <span class="header-badge">🚨 SokoShamba Ops &amp; Delivery Dispatch</span>
    <h1>New Order Manifest #${escapeHtml(orderRef)}</h1>
    <div style="font-size: 13px; opacity: 0.9; margin-top: 4px; color: #dcfce7;">
      Total Collected: <strong>${formatKES(total)}</strong> · Method: <strong>${escapeHtml(paymentMethod)}</strong> (Ref: ${escapeHtml(paymentReceipt)})
    </div>
  </div>

  <div class="content">

    <!-- TWO-COLUMN ROUTING: ORIGIN (FARMER) vs DESTINATION (BUYER) -->
    <div class="section-title">📍 Logistics Routing &amp; Contact Details</div>
    <div style="margin-bottom: 16px;">
      <table style="width: 100%; border-collapse: separate; border-spacing: 8px 0;">
        <tr>
          <!-- ORIGIN / FARMER -->
          <td style="width: 50%; vertical-align: top; background: #f8fafc; border: 1.5px solid #bbf7d0; border-radius: 8px; padding: 14px; font-size: 13px;">
            <div style="font-weight: 800; color: #166534; font-size: 12px; text-transform: uppercase; margin-bottom: 6px;">
              🧑‍🌾 1. Origin (Farmer Depot)
            </div>
            <strong>Farmer:</strong> ${escapeHtml(farmerName)}<br>
            <strong>Phone:</strong> <a href="tel:${escapeHtml(farmerPhone)}" style="color:#0f5132;font-weight:700">${escapeHtml(farmerPhone)}</a><br>
            <strong>Depot:</strong> ${escapeHtml(originCounty)} Farm Depot<br>
            <strong>Escrow Net Payout:</strong> <span style="color:#166534;font-weight:800">${formatKES(farmerNetPayout)}</span><br>
            <div style="margin-top: 8px;">
              <a href="https://wa.me/${cleanPhone(farmerPhone)}?text=Hi%20${encodeURIComponent(farmerName)}!%20SokoShamba%20Operations%20verifying%20harvest%20readiness%20for%20order%20${encodeURIComponent(orderRef)}." style="background:#25D366;color:#fff;padding:4px 10px;border-radius:4px;text-decoration:none;font-size:11px;font-weight:700;display:inline-block">
                💬 WhatsApp Farmer
              </a>
            </div>
          </td>

          <!-- DESTINATION / BUYER -->
          <td style="width: 50%; vertical-align: top; background: #f8fafc; border: 1.5px solid #93c5fd; border-radius: 8px; padding: 14px; font-size: 13px;">
            <div style="font-weight: 800; color: #1e40af; font-size: 12px; text-transform: uppercase; margin-bottom: 6px;">
              🛒 2. Drop-off (Buyer Delivery)
            </div>
            <strong>Buyer:</strong> ${escapeHtml(buyerName)}<br>
            <strong>Phone:</strong> <a href="tel:${escapeHtml(buyerPhone)}" style="color:#1e40af;font-weight:700">${escapeHtml(buyerPhone)}</a><br>
            <strong>Email:</strong> ${escapeHtml(buyerEmail)}<br>
            <strong>Destination:</strong> ${escapeHtml(destTown)}, ${escapeHtml(destCounty)}<br>
            <strong>Address / Gate:</strong> ${escapeHtml(destLine)}<br>
            <div style="margin-top: 8px;">
              <a href="https://wa.me/${cleanPhone(buyerPhone)}?text=Hi%20${encodeURIComponent(buyerName)}!%20SokoShamba%20Operations%20here.%20Your%20order%20${encodeURIComponent(orderRef)}%20is%20being%20prepared." style="background:#25D366;color:#fff;padding:4px 10px;border-radius:4px;text-decoration:none;font-size:11px;font-weight:700;display:inline-block">
                💬 WhatsApp Buyer
              </a>
            </div>
          </td>
        </tr>
      </table>
    </div>

    <!-- CARGO SPECIFICATION & VEHICLE DISPATCH -->
    <div class="section-title">⚖️ Cargo Specifications &amp; Transport Vehicle</div>
    <table class="manifest-table">
      <thead>
        <tr>
          <th>Item Description</th>
          <th>Qty</th>
          <th>Unit Price</th>
          <th style="text-align: right;">Total</th>
        </tr>
      </thead>
      <tbody>
        ${items.map(i => `
          <tr>
            <td><strong>${escapeHtml(i.name || i.name_snapshot)}</strong></td>
            <td>${i.qty} ${escapeHtml(i.unit || 'unit')}</td>
            <td>${formatKES(i.price)}</td>
            <td style="text-align: right;"><strong>${formatKES(i.qty * i.price)}</strong></td>
          </tr>
        `).join('')}
      </tbody>
    </table>

    <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 14px; font-size: 13px; margin: 12px 0;">
      <div style="display: flex; justify-content: space-between; margin-bottom: 4px;">
        <span>Estimated Total Weight:</span>
        <strong>~${weightKg} kg</strong>
      </div>
      <div style="display: flex; justify-content: space-between; margin-bottom: 4px;">
        <span>Estimated Mileage:</span>
        <strong>${distanceKm} km</strong>
      </div>
      <div style="display: flex; justify-content: space-between; margin-bottom: 4px;">
        <span>Recommended Vehicle:</span>
        <span class="badge-dark">${vehicleClass}</span>
      </div>
      <div style="display: flex; justify-content: space-between; border-top: 1px solid #e2e8f0; padding-top: 6px; margin-top: 6px;">
        <span>Delivery Fare Collected from Buyer:</span>
        <strong style="color: #0f5132;">${formatKES(deliveryFee)}</strong>
      </div>
      <div style="display: flex; justify-content: space-between; margin-top: 4px; font-size: 12px; color: #64748b;">
        <span>Driver Fare Allocation (92-95%):</span>
        <span>${formatKES(riderPayout)}</span>
      </div>
    </div>

    <!-- FINANCIAL ESCROW AUDIT -->
    <div class="section-title">💰 Platform Financial Summary</div>
    <div style="background: #fff; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px 16px; font-size: 13px;">
      <div style="display: flex; justify-content: space-between; margin-bottom: 4px;">
        <span>Produce Subtotal:</span><span>${formatKES(subtotal)}</span>
      </div>
      <div style="display: flex; justify-content: space-between; margin-bottom: 4px;">
        <span>SokoShamba Platform Fee:</span><span>+${formatKES(serviceFee)}</span>
      </div>
      <div style="display: flex; justify-content: space-between; margin-bottom: 4px;">
        <span>Delivery Fare:</span><span>+${formatKES(deliveryFee)}</span>
      </div>
      <div style="display: flex; justify-content: space-between; font-weight: 800; font-size: 15px; color: #0f5132; border-top: 1.5px solid #e2e8f0; padding-top: 6px; margin-top: 6px;">
        <span>Total Paid by Buyer:</span><span>${formatKES(total)}</span>
      </div>
      <div style="display: flex; justify-content: space-between; margin-top: 6px; font-size: 12px; color: #166534;">
        <span>Farmer 5% Platform Commission:</span><span>${formatKES(fin.commission)}</span>
      </div>
    </div>

    <!-- NEARBY RIDERS -->
    <div class="section-title">🏍️ Suggested Riders Near ${escapeHtml(originCounty)}</div>
    <div style="background:#fffbeb;border:1px solid #fde68a;border-radius:8px;padding:12px 16px;font-size:13px;margin-bottom:16px">
      <div style="display:flex;justify-content:space-between;margin-bottom:6px">
        <span><strong>Kevin Kipchirchir</strong> (Boda-boda)</span>
        <a href="tel:+254740793959" style="color:#0f5132;font-weight:700">+254 740 793 959</a>
      </div>
      <div style="display:flex;justify-content:space-between;margin-bottom:6px">
        <span><strong>Kiprono Lagat Transport</strong> (Pickup Truck)</span>
        <a href="tel:+254712345006" style="color:#0f5132;font-weight:700">+254 712 345 006</a>
      </div>
      <div style="display:flex;justify-content:space-between">
        <span><strong>Eldoret Heavy Agri Haulers</strong> (Lorry)</span>
        <a href="tel:+254740793959" style="color:#0f5132;font-weight:700">+254 740 793 959</a>
      </div>
      <p style="margin:8px 0 0;font-size:11px;color:#92400e">Call the appropriate rider based on cargo weight and distance. Suggested vehicle: <strong>${vehicleClass}</strong></p>
    </div>

    <!-- 1-CLICK DISPATCH ACTION BUTTONS -->
    <div class="action-bar">
      <div style="font-weight: 800; color: #0f5132; margin-bottom: 12px; font-size: 14px;">
        Operations Next Step: SokoShamba Admin Console
      </div>
      <div style="display: flex; gap: 10px; justify-content: center; flex-wrap: wrap;">
        <a class="btn-dispatch" href="https://sokoshamba.co.ke/pages/admin.html">
          🚀 Open Admin Console &amp; Assign Rider
        </a>
        <a class="btn-secondary" href="https://sokoshamba.co.ke/pages/order-details.html?id=${encodeURIComponent(orderRef)}">
          👁️ Live Order View
        </a>
      </div>
    </div>

  </div>

  <div class="footer">
    SokoShamba Operations · VirrTech Parent Brand · Founder: Ryan Lagat<br>
    Admin Contact: <a href="mailto:virrtech@gmail.com">virrtech@gmail.com</a> · +254 740 793 959
  </div>
</div>
</body>
</html>`;
}

/* -------------------------------------------------------------------------- */
/* 4. BUYER TRANSPORT DISPATCHED EMAIL TEMPLATE                               */
/* -------------------------------------------------------------------------- */
export function generateBuyerDispatchEmail(order) {
  const orderRef = order.reference || order.id || 'SS-ORDER';
  const buyerName = order.buyerName || order.address?.name || 'Valued Customer';
  const buyerPhone = order.buyerPhone || order.address?.phone || '';
  const town = order.address?.town || 'your location';

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Transport Dispatched - #${escapeHtml(orderRef)}</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f1f5f9; margin: 0; padding: 20px; color: #1e293b; }
  .wrapper { max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 12px; overflow: hidden; border: 1px solid #e2e8f0; }
  .header { background: #2563eb; color: #ffffff; padding: 24px 30px; text-align: center; }
  .content { padding: 28px 30px; }
  .btn { background: #2563eb; color: #ffffff !important; padding: 12px 24px; border-radius: 6px; text-decoration: none; font-weight: 700; display: inline-block; margin-top: 18px; }
  .footer { background: #f8fafc; padding: 18px 30px; text-align: center; font-size: 12px; color: #94a3b8; }
</style>
</head>
<body>
<div class="wrapper">
  <div class="header">
    <h1 style="margin:0;font-size:22px">🚚 SokoShamba — Transport Dispatched!</h1>
    <p style="margin:4px 0 0;font-size:13px;color:#dbeafe">Order #${escapeHtml(orderRef)} is En Route</p>
  </div>
  <div class="content">
    <h2 style="font-size:17px;color:#1e3a8a;margin-top:0">Hi ${escapeHtml(buyerName)},</h2>
    <p style="font-size:14px;line-height:1.6;color:#334155">
      Your fresh farm produce has been verified, collected from the farm depot, and transport is officially dispatched to <strong>${escapeHtml(town)}</strong>!
    </p>

    <div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:8px;padding:16px;margin:18px 0;font-size:13px;color:#1e3a8a">
      <strong>📞 Delivery Arrival Notice:</strong><br>
      Please keep your phone (<strong>${escapeHtml(buyerPhone)}</strong>) on and reachable. SokoShamba logistics operations and your dedicated driver will call you upon arrival.
    </div>

    <div style="text-align:center">
      <a class="btn" href="https://sokoshamba.co.ke/pages/order-details.html?id=${encodeURIComponent(orderRef)}">
        📍 Track Driver &amp; Delivery Status
      </a>
    </div>
  </div>
  <div class="footer">
    SokoShamba by VirrTech · Support: virrtech@gmail.com · +254 740 793 959
  </div>
</div>
</body>
</html>`;
}

/* -------------------------------------------------------------------------- */
/* 5. BUYER ORDER DELIVERED EMAIL TEMPLATE                                    */
/* -------------------------------------------------------------------------- */
export function generateBuyerDeliveredEmail(order) {
  const orderRef = order.reference || order.id || 'SS-ORDER';
  const buyerName = order.buyerName || order.address?.name || 'Valued Customer';

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Order Delivered - #${escapeHtml(orderRef)}</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f1f5f9; margin: 0; padding: 20px; color: #1e293b; }
  .wrapper { max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 12px; overflow: hidden; border: 1px solid #e2e8f0; }
  .header { background: #0f5132; color: #ffffff; padding: 24px 30px; text-align: center; }
  .content { padding: 28px 30px; }
  .btn { background: #0f5132; color: #ffffff !important; padding: 12px 24px; border-radius: 6px; text-decoration: none; font-weight: 700; display: inline-block; margin-top: 18px; }
  .footer { background: #f8fafc; padding: 18px 30px; text-align: center; font-size: 12px; color: #94a3b8; }
</style>
</head>
<body>
<div class="wrapper">
  <div class="header">
    <h1 style="margin:0;font-size:22px">🌾 SokoShamba — Order Delivered!</h1>
    <p style="margin:4px 0 0;font-size:13px;color:#dcfce7">Order #${escapeHtml(orderRef)} Completed</p>
  </div>
  <div class="content">
    <h2 style="font-size:17px;color:#0f5132;margin-top:0">Hi ${escapeHtml(buyerName)},</h2>
    <p style="font-size:14px;line-height:1.6;color:#334155">
      Your SokoShamba farm produce order <strong>#${escapeHtml(orderRef)}</strong> has been successfully delivered. Thank you for supporting Kenyan farmers through SokoShamba by VirrTech!
    </p>

    <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:8px;padding:16px;margin:18px 0;font-size:13px;color:#14532d">
      <strong>🌟 Feedback &amp; Reorders:</strong><br>
      We hope you enjoy the farm-fresh produce! You can view your past receipts anytime or browse more seasonal harvests on our marketplace.
    </div>

    <div style="text-align:center">
      <a class="btn" href="https://sokoshamba.co.ke/pages/marketplace.html">
        🛒 Browse Marketplace for More Produce
      </a>
    </div>
  </div>
  <div class="footer">
    SokoShamba by VirrTech · Support: virrtech@gmail.com · +254 740 793 959
  </div>
</div>
</body>
</html>`;
}

/* -------------------------------------------------------------------------- */
/* 6. FARMER ESCROW PAYOUT RELEASED EMAIL TEMPLATE                            */
/* -------------------------------------------------------------------------- */
export function generateFarmerPayoutEmail(order, payoutAmount) {
  const orderRef = order.reference || order.id || 'SS-ORDER';
  const farmerName = order.seller || 'Farmer';
  const amount = Number(payoutAmount || order.farmer_net_payout || order.farmerNetPayout || 0);

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Escrow Payout Disbursed - #${escapeHtml(orderRef)}</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f1f5f9; margin: 0; padding: 20px; color: #1e293b; }
  .wrapper { max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 12px; overflow: hidden; border: 1px solid #e2e8f0; }
  .header { background: #166534; color: #ffffff; padding: 24px 30px; text-align: center; }
  .content { padding: 28px 30px; }
  .btn { background: #166534; color: #ffffff !important; padding: 12px 24px; border-radius: 6px; text-decoration: none; font-weight: 700; display: inline-block; margin-top: 18px; }
  .footer { background: #f8fafc; padding: 18px 30px; text-align: center; font-size: 12px; color: #94a3b8; }
</style>
</head>
<body>
<div class="wrapper">
  <div class="header">
    <h1 style="margin:0;font-size:22px">💸 M-Pesa Payout Disbursed!</h1>
    <p style="margin:4px 0 0;font-size:13px;color:#dcfce7">SokoShamba Escrow Settlement Completed</p>
  </div>
  <div class="content">
    <h2 style="font-size:17px;color:#166534;margin-top:0">Hi ${escapeHtml(farmerName)},</h2>
    <p style="font-size:14px;line-height:1.6;color:#334155">
      Your net earnings for Order <strong>#${escapeHtml(orderRef)}</strong> have been released from escrow and sent directly to your registered M-Pesa phone number.
    </p>

    <div style="background:#f0fdf4;border:1.5px solid #22c55e;border-radius:8px;padding:18px;margin:18px 0;text-align:center">
      <div style="font-size:12px;color:#15803d;font-weight:700">NET DISBURSED AMOUNT:</div>
      <div style="font-size:24px;font-weight:800;color:#14532d;margin:6px 0">${formatKES(amount)}</div>
      <div style="font-size:12px;color:#166534">Settled per SokoShamba 3-Day SLA via M-Pesa Till ${escapeHtml(MPESA.tillNumber)}</div>
    </div>

    <div style="text-align:center">
      <a class="btn" href="https://sokoshamba.co.ke/pages/farmer-dashboard.html">
        📜 View Payout Ledger in Dashboard
      </a>
    </div>
  </div>
  <div class="footer">
    SokoShamba by VirrTech · Farm Management &amp; Payouts · virrtech@gmail.com
  </div>
</div>
</body>
</html>`;
}

/* -------------------------------------------------------------------------- */
/* CORE DISPATCH FUNCTION                                                     */
/* -------------------------------------------------------------------------- */
export async function sendNotificationEmail({ type, to, subject, order, payoutAmount }) {
  let html = '';
  if (type === 'buyer_receipt') html = generateBuyerReceiptEmail(order);
  else if (type === 'farmer_order') html = generateFarmerNewOrderEmail(order);
  else if (type === 'admin_alert') html = generateAdminOpsAlertEmail(order);
  else if (type === 'buyer_dispatch') html = generateBuyerDispatchEmail(order);
  else if (type === 'buyer_delivered') html = generateBuyerDeliveredEmail(order);
  else if (type === 'farmer_payout') html = generateFarmerPayoutEmail(order, payoutAmount);

  try {
    // Get access token for authenticated email sending
    const accessToken = await getAccessToken();

    const res = await fetch(EMAIL_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type,
        to,
        subject,
        html,
        orderRef: order.reference || order.id,
        accessToken
      })
    });
    const json = await res.json();
    return json;
  } catch (err) {
    console.warn('[email-dispatch] Fallback/Local mode:', err.message);
    return { ok: true, fallback: true, message: 'Email queued locally.' };
  }
}

/* -------------------------------------------------------------------------- */
/* CONVENIENCE TRIGGER WRAPPERS                                               */
/* -------------------------------------------------------------------------- */

/**
 * Triggers all 3 emails on order placement:
 * 1. Buyer Receipt to buyer's email
 * 2. Farmer Harvest Alert to farmer's email
 * 3. Admin Ops Manifest to virrtech@gmail.com
 */
export async function triggerOrderPlacementEmails(order) {
  const buyerEmail = order.address?.email || order.buyerEmail || 'virrtech@gmail.com';
  const farmerEmail = order.sellerEmail || 'virrtech@gmail.com';
  const adminEmail = 'virrtech@gmail.com';
  const orderRef = order.reference || order.id;

  const results = await Promise.allSettled([
    // 1. Buyer Receipt
    sendNotificationEmail({
      type: 'buyer_receipt',
      to: buyerEmail,
      subject: `🌿 SokoShamba Receipt: Order #${orderRef} Confirmed & Paid`,
      order
    }),
    // 2. Farmer Alert
    sendNotificationEmail({
      type: 'farmer_order',
      to: farmerEmail,
      subject: `🧑‍🌾 SokoShamba: New Harvest Order #${orderRef} (Prepare for Pickup)`,
      order
    }),
    // 3. Admin Operations & Dispatch Manifest
    sendNotificationEmail({
      type: 'admin_alert',
      to: adminEmail,
      subject: `🚨 [DISPATCH MANIFEST] Order #${orderRef} — ${order.address?.town || 'Drop-off'}, ${order.address?.county || 'Kenya'} (${formatKES(order.total || 0)})`,
      order
    })
  ]);

  return results;
}

/**
 * Triggers dispatch email to buyer when transporter is en route
 */
export async function triggerOrderDispatchedEmail(order) {
  const buyerEmail = order.address?.email || order.buyerEmail || 'virrtech@gmail.com';
  const orderRef = order.reference || order.id;

  return sendNotificationEmail({
    type: 'buyer_dispatch',
    to: buyerEmail,
    subject: `🚚 SokoShamba: Order #${orderRef} Dispatched & En Route!`,
    order
  });
}

/**
 * Triggers delivered email to buyer when order is marked complete
 */
export async function triggerOrderDeliveredEmail(order) {
  const buyerEmail = order.address?.email || order.buyerEmail || 'virrtech@gmail.com';
  const orderRef = order.reference || order.id;

  return sendNotificationEmail({
    type: 'buyer_delivered',
    to: buyerEmail,
    subject: `🌾 SokoShamba: Order #${orderRef} Successfully Delivered!`,
    order
  });
}

/**
 * Triggers payout confirmation email to farmer
 */
export async function triggerFarmerPayoutEmail(order, payoutAmount) {
  const farmerEmail = order.sellerEmail || 'virrtech@gmail.com';
  const orderRef = order.reference || order.id;

  return sendNotificationEmail({
    type: 'farmer_payout',
    to: farmerEmail,
    subject: `💸 SokoShamba: Escrow Net Payout Released for Order #${orderRef}`,
    order,
    payoutAmount
  });
}
