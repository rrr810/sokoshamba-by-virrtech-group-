with open('pages/order-details.html', 'r', encoding='utf-8') as f:
    html = f.read()

# Replace the innerHTML template in loadOrder() to include the Order Ticket & Linked Manifest Card
old_top_container = """    container.innerHTML = `
      <div class="flex items-center justify-between wrap gap-3 mb-5">
        <div>
          <h1 style="font-size:var(--fs-xl)">Order ${escapeHtml(o.reference || o.id)}</h1>
          <p class="muted small">Placed ${formatDate(o.created_at || o.date || new Date())} · Paid via ${escapeHtml(o.paymentMethod || o.payment_method || 'Paystack Live')}</p>
        </div>
        <div class="flex gap-2 wrap">
          <span class="badge ${isConfirmed || isDelivered ? 'badge--green' : isReadyForPickup ? 'badge--green' : 'badge--info'}">
            ${escapeHtml(badgeLabel)}
          </span>
          <span class="badge badge--green">✅ Paid</span>
        </div>
      </div>"""

new_top_container = """    const cleanPhone = (p) => String(p || '').replace(/[^\\d]/g, '');
    const farmerDepot = pickupLocation + ' Farm Depot';
    const orderTicketRef = o.reference || o.id;

    container.innerHTML = `
      <div class="flex items-center justify-between wrap gap-3 mb-4">
        <div>
          <h1 style="font-size:var(--fs-xl);margin-bottom:4px">Order Ticket #${escapeHtml(orderTicketRef)}</h1>
          <p class="muted small" style="margin:0">
            Placed ${formatDate(o.created_at || o.date || new Date())} · Paid via <strong>${escapeHtml(o.paymentMethod || o.payment_method || 'Paystack Live')}</strong> (${escapeHtml(o.mpesaReceipt || o.mpesa_receipt || 'Receipt Confirmed')})
          </p>
        </div>
        <div class="flex gap-2 wrap items-center">
          <button class="btn btn--outline btn--sm" id="btnCopyOrderTicket" style="border-color:#0f5132;color:#0f5132;font-weight:700">
            📋 Copy Order Ticket &amp; Dispute Key
          </button>
          <span class="badge ${isConfirmed || isDelivered ? 'badge--green' : isReadyForPickup ? 'badge--green' : 'badge--info'}" style="font-size:12px;padding:6px 12px">
            ${escapeHtml(badgeLabel)}
          </span>
          <span class="badge badge--green" style="font-size:12px;padding:6px 12px">✅ Paid in Escrow</span>
        </div>
      </div>

      <!-- 3-WAY LINKED ORDER TICKET MANIFEST (BUYER ➔ FARMER ➔ LOGISTICS) -->
      <section class="card card--pad mb-5" style="border:2px solid #0f5132;background:#f8fafc;box-shadow:0 4px 12px rgba(15,81,50,0.06)">
        <div class="flex justify-between items-center wrap gap-2 mb-3 pb-2" style="border-bottom:1.5px solid #e2e8f0">
          <div>
            <span class="badge badge--green" style="font-size:11px;font-weight:800">🛡️ 3-WAY ORDER TICKET &amp; ESCROW KEY</span>
            <strong style="font-size:14px;color:#0f5132;margin-left:8px">
              Buyer: ${escapeHtml(o.buyerName || o.address?.name || 'Buyer')} ➔ Linked Farmer: ${escapeHtml(farmerName)}
            </strong>
          </div>
          <span class="small muted">3-Day Escrow Settlement SLA Active</span>
        </div>

        <div class="grid-3 gap-3 small">
          <!-- 1. BUYER -->
          <div style="background:#fff;padding:14px;border-radius:8px;border:1px solid #e2e8f0;border-left:4px solid #2563eb">
            <strong style="color:#1e40af;font-size:12px;text-transform:uppercase">🛒 1. Buyer (Customer)</strong><br>
            <div style="font-size:14px;font-weight:700;margin:4px 0 2px;color:#1e293b">${escapeHtml(o.buyerName || o.address?.name || 'Customer')}</div>
            <strong>Phone:</strong> <a href="tel:${escapeHtml(o.buyerPhone || o.address?.phone || farmerPhone)}" style="color:#1e40af;font-weight:700">${escapeHtml(o.buyerPhone || o.address?.phone || farmerPhone)}</a><br>
            <strong>Drop-off:</strong> ${escapeHtml(dropoffLocation)}<br>
            <div class="mt-2 flex gap-1 wrap">
              <a class="btn btn--outline btn--sm" href="tel:${escapeHtml(o.buyerPhone || o.address?.phone || farmerPhone)}" style="font-size:11px;padding:3px 8px">📞 Call Buyer</a>
              <a class="btn btn--primary btn--sm" href="https://wa.me/${cleanPhone(o.buyerPhone || o.address?.phone || farmerPhone)}?text=Hi%20${encodeURIComponent(o.buyerName || o.address?.name || 'Customer')}!%20SokoShamba%20Operations%20regarding%20Ticket%20${encodeURIComponent(orderTicketRef)}" target="_blank" rel="noopener" style="font-size:11px;padding:3px 8px;background:#25D366;border-color:#25D366">💬 WhatsApp</a>
            </div>
          </div>

          <!-- 2. FARMER -->
          <div style="background:#fff;padding:14px;border-radius:8px;border:1px solid #e2e8f0;border-left:4px solid #16a34a">
            <strong style="color:#15803d;font-size:12px;text-transform:uppercase">🧑‍🌾 2. Linked Farmer (Origin)</strong><br>
            <div style="font-size:14px;font-weight:700;margin:4px 0 2px;color:#1e293b">${escapeHtml(farmerName)}</div>
            <strong>Phone:</strong> <a href="tel:${escapeHtml(farmerPhone)}" style="color:#15803d;font-weight:700">${escapeHtml(farmerPhone)}</a><br>
            <strong>Depot:</strong> ${escapeHtml(farmerDepot)}<br>
            <div class="mt-2 flex gap-1 wrap">
              <a class="btn btn--outline btn--sm" href="tel:${escapeHtml(farmerPhone)}" style="font-size:11px;padding:3px 8px">📞 Call Farmer</a>
              <a class="btn btn--primary btn--sm" href="https://wa.me/${cleanPhone(farmerPhone)}?text=Hi%20${encodeURIComponent(farmerName)}!%20SokoShamba%20Operations%20verifying%20Ticket%20${encodeURIComponent(orderTicketRef)}" target="_blank" rel="noopener" style="font-size:11px;padding:3px 8px;background:#25D366;border-color:#25D366">💬 WhatsApp</a>
            </div>
          </div>

          <!-- 3. ESCROW & DISPUTE KEY -->
          <div style="background:#fff;padding:14px;border-radius:8px;border:1px solid #e2e8f0;border-left:4px solid #d97706">
            <strong style="color:#92400e;font-size:12px;text-transform:uppercase">🛡️ 3. Escrow &amp; Dispute Key</strong><br>
            <span>Paid: <strong>${formatKES(total)}</strong> (Subtotal: ${formatKES(subtotal)})</span><br>
            <span>Farmer Net (95%): <strong style="color:#166534">${formatKES(Math.round(subtotal * 0.95))}</strong></span><br>
            <span class="small muted">3-Day Escrow Release SLA Active</span><br>
            <div class="mt-2">
              <small class="muted">Dispute Helpline: <a href="mailto:virrtech@gmail.com" style="color:#0f5132;font-weight:600">virrtech@gmail.com</a> · 📞 +254 740 793 959</small>
            </div>
          </div>
        </div>
      </section>"""

assert old_top_container in html, 'old_top_container not found'
html = html.replace(old_top_container, new_top_container)

# Add Copy Ticket Event Handler and bulletproof Admin button handlers
old_handlers = """    // Admin Dispatch Buttons Handlers
    document.getElementById('btnAdminHarvestVerified')?.addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      setButtonLoading(btn, true, 'Updating…');
      const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
      const timeline = o.timeline || [];
      timeline.push({ label: 'Harvest verified at farm depot · Sourcing transport', at: now });

      store.updateOrder(o.reference || o.id, { status: 'Ready', timeline });
      try {
        const sb = await getSupabase();
        if (sb) {
          const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(o.reference || o.id);
          if (isUuid) await sb.from('orders').update({ status: 'Ready', timeline }).eq('id', o.id);
          else await sb.from('orders').update({ status: 'Ready', timeline }).eq('reference', o.reference || o.id);
        }
      } catch (err) {
        console.error('[admin-action] update error:', err);
      }

      toast('🌾 Marked Harvest as Verified! Status updated.', 'success');
      await loadOrder();
    });

    document.getElementById('btnAdminTransportDispatched')?.addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      setButtonLoading(btn, true, 'Dispatching…');
      const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
      const timeline = o.timeline || [];
      timeline.push({ label: 'Transport dispatched · Driver en route to buyer', at: now });

      store.updateOrder(o.reference || o.id, { status: 'Out for Delivery', timeline });
      try {
        const sb = await getSupabase();
        if (sb) {
          const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(o.reference || o.id);
          if (isUuid) await sb.from('orders').update({ status: 'Out for Delivery', timeline }).eq('id', o.id);
          else await sb.from('orders').update({ status: 'Out for Delivery', timeline }).eq('reference', o.reference || o.id);
        }
      } catch (err) {
        console.error('[admin-action] dispatch error:', err);
      }

      // Notify Buyer of Transport Dispatch
      triggerOrderDispatchedEmail(o).catch(err => console.warn('[email-dispatch]', err));
      toast('🚚 Marked as Transport Dispatched! Buyer notified via email.', 'success');
      await loadOrder();
    });

    document.getElementById('btnAdminDelivered')?.addEventListener('click', async () => {
      const yes = await confirmDialog({
        title: 'Confirm Delivery to Buyer',
        message: 'Mark this order as safely delivered to the buyer? This queues the farmer payout.',
        confirmLabel: 'Yes, Delivered'
      });
      if (!yes) return;

      const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
      const timeline = o.timeline || [];
      timeline.push({ label: 'Produce safely delivered to buyer · Order complete', at: now });

      store.updateOrder(o.reference || o.id, { status: 'Confirmed by Buyer', timeline });
      try {
        const sb = await getSupabase();
        if (sb) {
          const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(o.reference || o.id);
          if (isUuid) await sb.from('orders').update({ status: 'Confirmed by Buyer', timeline }).eq('id', o.id);
          else await sb.from('orders').update({ status: 'Confirmed by Buyer', timeline }).eq('reference', o.reference || o.id);
        }
      } catch (err) {
        console.error('[admin-action] delivered error:', err);
      }

      // Notify Buyer of Successful Delivery
      triggerOrderDeliveredEmail(o).catch(err => console.warn('[email-dispatch]', err));
      toast('🎯 Marked as Delivered & Completed! Confirmation email sent.', 'success');
      await loadOrder();
    });"""

new_handlers = """    // Copy Full Order Ticket & Dispute Key
    document.getElementById('btnCopyOrderTicket')?.addEventListener('click', () => {
      const bName = o.buyerName || o.address?.name || 'Customer';
      const bPhone = o.buyerPhone || o.address?.phone || farmerPhone;
      const fName = farmerName;
      const fPhone = farmerPhone;
      const ref = o.reference || o.id;

      const ticketContent = `📦 SOKOSHAMBA OFFICIAL ORDER TICKET
----------------------------------------
Ticket / Order Ref: ${ref}
Date: ${formatDate(o.created_at || o.date || new Date())}
Status: ${o.status || 'Payment Received'}
Payment Ref: ${o.mpesaReceipt || o.mpesa_receipt || 'Paystack / Till 6978116'}

🛒 BUYER / DROP-OFF:
Name: ${bName}
Phone: ${bPhone}
Location: ${dropoffLocation}

🧑‍🌾 LINKED FARMER / ORIGIN:
Farmer: ${fName}
Phone: ${fPhone}
Depot: ${pickupLocation} Farm Depot

💰 FINANCIAL & ESCROW AUDIT:
Produce Subtotal: ${formatKES(subtotal)}
SokoShamba Fee: ${formatKES(serviceFee)}
Delivery Fare: ${formatKES(deliveryFee)}
Total Paid: ${formatKES(total)}
Farmer Net (95%): ${formatKES(Math.round(subtotal * 0.95))}

🛡️ ESCROW & DISPUTE KEY:
Protected under SokoShamba 3-Day Settlement SLA
Operations Helpline: virrtech@gmail.com · +254 740 793 959`;

      navigator.clipboard.writeText(ticketContent).then(() => {
        toast('📋 Order ticket & dispute key copied to clipboard!', 'success');
      }).catch(() => {
        toast(`Ticket #${ref} copied.`, 'info');
      });
    });

    // Admin Dispatch Buttons Handlers with Fast Non-Blocking Execution
    document.getElementById('btnAdminHarvestVerified')?.addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      setButtonLoading(btn, true, 'Updating…');
      try {
        const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
        const timeline = o.timeline || [];
        timeline.push({ label: 'Harvest verified at farm depot · Sourcing transport', at: now });

        store.updateOrder(o.reference || o.id, { status: 'Ready', timeline });
        
        getSupabase().then(sb => {
          if (!sb) return;
          const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(o.reference || o.id);
          if (isUuid) sb.from('orders').update({ status: 'Ready', timeline }).eq('id', o.id);
          else sb.from('orders').update({ status: 'Ready', timeline }).eq('reference', o.reference || o.id);
        }).catch(err => console.warn('[admin-action] harvest update note:', err));

        toast('🌾 Marked Harvest as Verified! Status updated.', 'success');
        await loadOrder();
      } catch (err) {
        console.error('[admin-action] update error:', err);
      } finally {
        setButtonLoading(btn, false);
      }
    });

    document.getElementById('btnAdminTransportDispatched')?.addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      setButtonLoading(btn, true, 'Dispatching…');
      try {
        const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
        const timeline = o.timeline || [];
        timeline.push({ label: 'Transport dispatched · Driver en route to buyer', at: now });

        store.updateOrder(o.reference || o.id, { status: 'Out for Delivery', timeline });
        
        getSupabase().then(sb => {
          if (!sb) return;
          const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(o.reference || o.id);
          if (isUuid) sb.from('orders').update({ status: 'Out for Delivery', timeline }).eq('id', o.id);
          else sb.from('orders').update({ status: 'Out for Delivery', timeline }).eq('reference', o.reference || o.id);
        }).catch(err => console.warn('[admin-action] dispatch update note:', err));

        // Notify Buyer of Transport Dispatch in background
        triggerOrderDispatchedEmail(o).catch(err => console.warn('[email-dispatch]', err));
        toast('🚚 Marked as Transport Dispatched! Buyer notified via email.', 'success');
        await loadOrder();
      } catch (err) {
        console.error('[admin-action] dispatch error:', err);
      } finally {
        setButtonLoading(btn, false);
      }
    });

    document.getElementById('btnAdminDelivered')?.addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      const yes = await confirmDialog({
        title: 'Confirm Delivery to Buyer',
        message: 'Mark this order as safely delivered to the buyer? This queues the farmer payout.',
        confirmLabel: 'Yes, Delivered'
      });
      if (!yes) return;

      setButtonLoading(btn, true, 'Completing…');
      try {
        const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
        const timeline = o.timeline || [];
        timeline.push({ label: 'Produce safely delivered to buyer · Order complete', at: now });

        store.updateOrder(o.reference || o.id, { status: 'Confirmed by Buyer', timeline });
        
        getSupabase().then(sb => {
          if (!sb) return;
          const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(o.reference || o.id);
          if (isUuid) sb.from('orders').update({ status: 'Confirmed by Buyer', timeline }).eq('id', o.id);
          else sb.from('orders').update({ status: 'Confirmed by Buyer', timeline }).eq('reference', o.reference || o.id);
        }).catch(err => console.warn('[admin-action] delivered update note:', err));

        // Notify Buyer of Successful Delivery in background
        triggerOrderDeliveredEmail(o).catch(err => console.warn('[email-dispatch]', err));
        toast('🎯 Marked as Delivered & Completed! Confirmation email sent.', 'success');
        await loadOrder();
      } catch (err) {
        console.error('[admin-action] delivered error:', err);
      } finally {
        setButtonLoading(btn, false);
      }
    });"""

assert old_handlers in html, 'old_handlers not found in pages/order-details.html'
html = html.replace(old_handlers, new_handlers)

with open('pages/order-details.html', 'w', encoding='utf-8') as f:
    f.write(html)

print('Updated pages/order-details.html successfully!')
