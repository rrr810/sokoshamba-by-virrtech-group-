/**
 * live-tracking.js — Glovo-style journey tracking for SokoShamba by VirrTech.
 *
 * Mounts a self-contained tracking card (inline SVG map, phase pills, ETA,
 * progress bar) that follows a delivery job in real time over Supabase Realtime,
 * with a polling fallback so it never goes stale.
 *
 *   mountLiveTracking(el, { sb, orderId, jobId, reference, apiBase, role })
 *
 * Privacy: reads only `order_track_feed` (masked view). No phone numbers,
 * no street address, no rider surname.
 */
import { coordsFor, haversineKm, estimateEta, formatEta } from './geo.js';

const PHASES = {
  to_pickup: { label: 'Heading to pickup', tone: '#b45309' },
  to_dropoff: { label: 'On the way to you', tone: '#15803d' },
  delivered: { label: 'Delivered', tone: '#166534' }
};

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
));

function project(from, to, at) {
  // Straight-line interpolation for drawing only — cheap and good enough for a county map.
  return {
    lat: from.lat + (to.lat - from.lat) * at,
    lng: from.lng + (to.lng - from.lng) * at
  };
}

function routeSvg({ origin, dest, current, phase, sameTown, pct, fromLabel, toLabel }) {
  const w = 640, h = 240, pad = 34;
  const tone = PHASES[phase]?.tone || '#15803d';

  if (!origin && !dest && !sameTown) {
    return `<div style="padding:26px;text-align:center;color:#64748b;font-size:13px">
      Route map opens once a transport partner is assigned.</div>`;
  }

  // Same-town trips have ~identical centroids, so a geographic plot is meaningless.
  // Draw a clean schematic: two stops and the rider's position along the journey.
  if (sameTown || !origin || !dest) {
    const o = { x: 96, y: 176 };
    const d = { x: 544, y: 78 };
    const cx = 320, cy = 92;
    const t = Math.max(0, Math.min(1, (pct == null ? 0 : pct) / 100));
    const pt = {
      x: (1 - t) * (1 - t) * o.x + 2 * (1 - t) * t * cx + t * t * d.x,
      y: (1 - t) * (1 - t) * o.y + 2 * (1 - t) * t * cy + t * t * d.y
    };
    return `
  <div style="position:relative;border-radius:14px;overflow:hidden;border:1px solid #dbe6df;background:
      radial-gradient(circle at 18% 24%, #eef7f0 0%, #ffffff 55%, #f4faf5 100%)">
    <svg viewBox="0 0 ${w} ${h}" width="100%" height="240" role="img" aria-label="Delivery progress"
         style="display:block">
      <defs>
        <pattern id="lt-grid2" width="26" height="26" patternUnits="userSpaceOnUse">
          <path d="M 26 0 L 0 0 0 26" fill="none" stroke="#e8efe9" stroke-width="1"/>
        </pattern>
      </defs>
      <rect width="${w}" height="${h}" fill="url(#lt-grid2)"/>
      <path d="M ${o.x} ${o.y} Q ${cx} ${cy} ${d.x} ${d.y}" fill="none" stroke="#bbf7d0" stroke-width="9" stroke-linecap="round"/>
      <path d="M ${o.x} ${o.y} Q ${cx} ${cy} ${d.x} ${d.y}" fill="none" stroke="#16a34a" stroke-width="3"
            stroke-linecap="round" stroke-dasharray="7 6">
        <animate attributeName="stroke-dashoffset" values="26;0" dur="1.4s" repeatCount="indefinite"/>
      </path>
      <path d="M ${o.x} ${o.y} Q ${cx} ${cy} ${pt.x} ${pt.y}" fill="none" stroke="#0d9488" stroke-width="4"
            stroke-linecap="round" opacity="0.85"/>
      <circle cx="${o.x}" cy="${o.y}" r="8" fill="#0f766e" stroke="#fff" stroke-width="2.5"/>
      <text x="${o.x}" y="${o.y + 26}" font-size="11.5" font-weight="700" fill="#0f766e" text-anchor="middle">${esc(fromLabel || 'Farm depot')}</text>
      <circle cx="${d.x}" cy="${d.y}" r="8" fill="#b91c1c" stroke="#fff" stroke-width="2.5"/>
      <text x="${d.x}" y="${d.y - 16}" font-size="11.5" font-weight="700" fill="#b91c1c" text-anchor="middle">${esc(toLabel || 'Your address')}</text>
      <g>
        <circle cx="${pt.x.toFixed(1)}" cy="${pt.y.toFixed(1)}" r="16" fill="${tone}" opacity="0.16">
          <animate attributeName="r" values="10;20;10" dur="2.4s" repeatCount="indefinite"/>
        </circle>
        <circle cx="${pt.x.toFixed(1)}" cy="${pt.y.toFixed(1)}" r="7.5" fill="${tone}" stroke="#fff" stroke-width="2.5"/>
      </g>
      <text x="${pt.x.toFixed(1)}" y="${(pt.y - 22).toFixed(1)}" font-size="11" font-weight="700" fill="#334155" text-anchor="middle">Rider</text>
    </svg>
    <div style="position:absolute;left:10px;top:10px;background:rgba(255,255,255,.94);border:1px solid #dbe6df;
                border-radius:10px;padding:6px 11px;font-size:11.5px;font-weight:700;color:#14532d">
      Same-town delivery
    </div>
  </div>`;
  }

  const toX = (c) => {
    const minLng = Math.min(origin.lng, dest.lng), maxLng = Math.max(origin.lng, dest.lng);
    const span = Math.max(maxLng - minLng, 0.35);
    return pad + ((c.lng - minLng) / span) * (w - pad * 2);
  };
  const toY = (c) => {
    const minLat = Math.min(origin.lat, dest.lat), maxLat = Math.max(origin.lat, dest.lat);
    const span = Math.max(maxLat - minLat, 0.28);
    return h - pad - ((c.lat - minLat) / span) * (h - pad * 2);
  };

  const o = { x: toX(origin), y: toY(origin) };
  const d = { x: toX(dest), y: toY(dest) };
  const c = current ? { x: toX(current), y: toY(current) } : null;

  const mx = (o.x + d.x) / 2 + (d.y - o.y) * 0.16;
  const my = (o.y + d.y) / 2 - (d.x - o.x) * 0.16;
  const path = `M ${o.x} ${o.y} Q ${mx} ${my} ${d.x} ${d.y}`;

  const dots = [];
  for (let i = 1; i < 12; i += 1) {
    const t = i / 12;
    const pt = {
      x: (1 - t) * (1 - t) * o.x + 2 * (1 - t) * t * mx + t * t * d.x,
      y: (1 - t) * (1 - t) * o.y + 2 * (1 - t) * t * my + t * t * d.y
    };
    dots.push(`<circle cx="${pt.x.toFixed(1)}" cy="${pt.y.toFixed(1)}" r="2.2" fill="#cbd5e1"/>`);
  }

  const riderMarker = c ? `
    <g>
      <circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="16" fill="${tone}" opacity="0.16">
        <animate attributeName="r" values="10;20;10" dur="2.4s" repeatCount="indefinite"/>
      </circle>
      <circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="7" fill="${tone}" stroke="#fff" stroke-width="2.5"/>
    </g>` : '';

  return `
  <div style="position:relative;border-radius:14px;overflow:hidden;border:1px solid #dbe6df;background:
      radial-gradient(circle at 18% 24%, #eef7f0 0%, #ffffff 55%, #f4faf5 100%)">
    <svg viewBox="0 0 ${w} ${h}" width="100%" height="240" role="img" aria-label="Delivery route map"
         style="display:block">
      <defs>
        <pattern id="lt-grid" width="26" height="26" patternUnits="userSpaceOnUse">
          <path d="M 26 0 L 0 0 0 26" fill="none" stroke="#e8efe9" stroke-width="1"/>
        </pattern>
      </defs>
      <rect width="${w}" height="${h}" fill="url(#lt-grid)"/>
      <path d="${path}" fill="none" stroke="#bbf7d0" stroke-width="9" stroke-linecap="round"/>
      <path d="${path}" fill="none" stroke="#16a34a" stroke-width="3" stroke-linecap="round" stroke-dasharray="7 6">
        <animate attributeName="stroke-dashoffset" values="26;0" dur="1.4s" repeatCount="indefinite"/>
      </path>
      ${dots.join('')}
      <circle cx="${o.x}" cy="${o.y}" r="7" fill="#0f766e" stroke="#fff" stroke-width="2.5"/>
      <circle cx="${d.x}" cy="${d.y}" r="7" fill="#b91c1c" stroke="#fff" stroke-width="2.5"/>
      ${riderMarker}
      <text x="${o.x}" y="${o.y - 14}" font-size="11" font-weight="700" fill="#0f766e"
            text-anchor="${o.x < w / 2 ? 'start' : 'end'}">${esc(origin.label || 'Pickup')}</text>
      <text x="${d.x}" y="${d.y + 22}" font-size="11" font-weight="700" fill="#b91c1c"
            text-anchor="${d.x < w / 2 ? 'start' : 'end'}">${esc(dest.label || 'Delivery')}</text>
    </svg>
    <div style="position:absolute;left:10px;top:10px;background:rgba(255,255,255,.94);border:1px solid #dbe6df;
                border-radius:10px;padding:6px 11px;font-size:11.5px;font-weight:700;color:#14532d">
      County-to-county delivery
    </div>
  </div>`;
}

function shell() {
  return `
  <div class="track-head">
    <div>
      <h3 style="margin:0;font-size:17px">Live Delivery Tracking</h3>
      <p id="ltSub" style="margin:2px 0 0;font-size:12.5px;color:#64748b">Connecting…</p>
    </div>
    <span id="ltPill" class="badge" style="background:#f1f5f9;color:#475569">Waiting</span>
  </div>
  <div id="ltMap" style="margin:14px 0"></div>
  <div class="grid grid-3" style="gap:10px">
    <div class="stat-tile" style="padding:12px"><div class="stat-tile__label">Distance left</div>
      <div class="stat-tile__value" id="ltLeft" style="font-size:20px">—</div></div>
    <div class="stat-tile" style="padding:12px"><div class="stat-tile__label">Arriving in</div>
      <div class="stat-tile__value" id="ltEta" style="font-size:20px">—</div></div>
    <div class="stat-tile" style="padding:12px"><div class="stat-tile__label">Transport</div>
      <div class="stat-tile__value" id="ltVehicle" style="font-size:20px">—</div></div>
  </div>
  <div style="margin-top:14px">
    <div style="display:flex;justify-content:space-between;font-size:11.5px;font-weight:700;color:#64748b;margin-bottom:6px">
      <span id="ltFrom">Pickup</span><span id="ltPct">0%</span><span id="ltTo">Delivery</span>
    </div>
    <div style="height:9px;border-radius:99px;background:#e8efe9;overflow:hidden">
      <div id="ltBar" style="height:100%;width:0%;border-radius:99px;background:linear-gradient(90deg,#16a34a,#0d9488);transition:width .7s ease"></div>
    </div>
  </div>
  <p id="ltNote" style="margin:12px 0 0;font-size:12px;color:#64748b"></p>`;
}

export function mountLiveTracking(el, opts = {}) {
  if (!el) return null;
  const { orderId, jobId, reference, apiBase = '/api/order-track', onData } = opts;
  let sb = opts.sb || null;

  let feed = null;
  let channel = null;
  let poll = null;
  let stopped = false;

  el.classList.add('card');
  el.innerHTML = shell();

  const $ = (id) => el.querySelector('#' + id);

  function coordsForRow(row) {
    const origin = coordsFor(row.pickup_location || row.pickup_county, row.pickup_county);
    const dest = coordsFor(row.dropoff_location || row.dropoff_county, row.dropoff_county);
    return { origin, dest };
  }

  function paint() {
    if (feed && typeof onData === 'function') {
      try { onData(feed); } catch (_) {}
    }
    if (!feed) {
      $('ltSub').textContent = 'Looking for your delivery…';
      $('ltMap').innerHTML = routeSvg({ origin: null, dest: null });
      return;
    }

    const { origin, dest } = coordsForRow(feed);
    const current = feed.lat != null && feed.lng != null ? { lat: Number(feed.lat), lng: Number(feed.lng) } : null;
    const geoKm = origin && dest ? haversineKm(origin, dest) : 0;
    const totalKm = Math.max(geoKm, Number(feed.distance_km) || 0);
    const sameTown = geoKm < 1 && totalKm < 40;

    let phase = feed.phase || (feed.pickup_at ? 'to_dropoff' : 'to_pickup');
    if (feed.job_status === 'delivered' || feed.delivered_at) phase = 'delivered';

    const remainingRaw = current && dest ? haversineKm(current, dest) : totalKm;
    const remaining = remainingRaw > 0.5 ? remainingRaw : totalKm;
    const speed = Number(feed.speed_kmh) || 34;
    const eta = estimateEta(remaining, speed);

    const pctRaw = feed.progress_pct != null ? Number(feed.progress_pct) : null;
    const travelled = Number(feed.travelled_km);
    const fromPing = Number.isFinite(travelled) && totalKm > 0
      ? Math.round(Math.max(0, Math.min(1, travelled / totalKm)) * 100) : null;
    let pct = phase === 'delivered' ? 100
      : (pctRaw != null && pctRaw > 0 ? Math.max(0, Math.min(100, Math.round(pctRaw)))
        : (fromPing != null ? fromPing
          : (totalKm ? Math.round(((totalKm - remaining) / totalKm) * 100) : (current ? 15 : 0))));
    pct = Math.max(0, Math.min(100, pct));

    const meta = PHASES[phase] || PHASES.to_pickup;
    const pill = $('ltPill');
    pill.textContent = phase === 'delivered' ? 'Delivered' : meta.label;
    pill.style.background = phase === 'delivered' ? '#dcfce7' : (phase === 'to_dropoff' ? '#dcfce7' : '#fef3c7');
    pill.style.color = meta.tone;

    $('ltMap').innerHTML = routeSvg({
      origin: origin ? { ...origin, label: feed.pickup_county || origin.label } : null,
      dest: dest ? { ...dest, label: feed.dropoff_county || dest.label } : null,
      current, phase, sameTown, pct,
      fromLabel: sameTown ? 'Farm depot' : (feed.pickup_county || 'Farm depot'),
      toLabel: sameTown ? 'Your address' : (feed.dropoff_county || 'Your address')
    });

    $('ltLeft').textContent = phase === 'delivered' ? 'Arrived'
      : (sameTown ? 'Same town' : (totalKm ? Math.round(remaining) + ' km' : '—'));
    $('ltEta').textContent = phase === 'delivered' ? 'Delivered'
      : (current ? formatEta(eta) : formatEta(estimateEta(totalKm, speed)));
    $('ltVehicle').textContent = feed.vehicle_type || feed.rider_vehicle || '—';
    $('ltFrom').textContent = sameTown ? 'Farm depot' : (feed.pickup_county || 'Pickup');
    $('ltTo').textContent = sameTown ? 'Your address' : (feed.dropoff_county || 'Delivery');
    $('ltPct').textContent = pct + '%';
    $('ltBar').style.width = pct + '%';

    const riderLine = feed.rider_name ? `Transport: ${esc(String(feed.rider_name).split(' ')[0])}` : 'Transport partner';
    const when = feed.recorded_at ? new Date(feed.recorded_at).toLocaleTimeString('en-KE', { hour: '2-digit', minute: '2-digit' }) : null;
    const age = feed.recorded_at ? Math.round((Date.now() - new Date(feed.recorded_at).getTime()) / 1000) : null;

    let note;
    if (phase === 'delivered') note = 'Delivered. Thank you for trading with SokoShamba.';
    else if (phase === 'to_pickup') note = `${riderLine} is collecting your produce. Live position updates every few seconds.`;
    else if (age != null && age > 180) note = `Last position ${when}. The rider may be in a low-signal area — SokoShamba operations is monitoring.`;
    else note = `${riderLine} is on the road${when ? ' · updated ' + when : ''}. SokoShamba operations will call you at the gate.`;

    $('ltNote').innerHTML = note;
    $('ltSub').textContent = `${feed.pickup_county || 'Farm'} → ${feed.dropoff_county || 'Buyer'}${feed.reference ? ' · ' + feed.reference : ''}`;
  }

  const isUuid = (v) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(v || ''));

  async function load() {
    if (!sb) return;
    const key = isUuid(jobId) ? ['job_id', jobId] : (isUuid(orderId) ? ['order_id', orderId] : null);
    if (!key) return; // references only work through the public API
    const { data, error } = await sb.from('order_track_feed').select('*').limit(1).eq(key[0], key[1]);
    if (error) { console.warn('[tracking]', error.message); return; }
    if (data && data[0]) {
      feed = { ...data[0], pickup_location: data[0].pickup_location, dropoff_location: data[0].dropoff_location };
      paint();
      subscribeJob(data[0].job_id);
    } else {
      $('ltSub').textContent = 'Waiting for a transport partner to be assigned.';
    }
  }

  // Fallback feed: public API (no auth needed) — used on the public order page.
  async function loadViaApi() {
    if (!reference) return;
    try {
      const r = await fetch(`${apiBase}?ref=${encodeURIComponent(reference)}`, { cache: 'no-store' });
      const j = await r.json();
      if (!j.ok) return;
      if (j.transport) subscribeJob(j.transport.jobId);
      if (j.transport && j.live) {
        feed = {
          job_status: j.transport.status,
          vehicle_type: j.transport.vehicle,
          pickup_county: j.transport.originCounty,
          dropoff_county: j.transport.destinationCounty,
          distance_km: j.transport.distanceKm,
          progress_pct: j.transport.progressPct,
          pickup_at: j.transport.pickedUpAt,
          delivered_at: j.transport.deliveredAt,
          lat: j.live.lat, lng: j.live.lng, speed_kmh: j.live.speedKmh,
          recorded_at: j.live.recordedAt, reference: j.reference,
          travelled_km: j.live.travelledKm, phase: j.live.phase,
          rider_name: j.rider?.firstName || null
        };
        feed.pickup_location = j.transport.originTown;
        feed.dropoff_location = j.destination?.town;
        paint();
      } else if (j.transport) {
        feed = {
          job_status: j.transport.status,
          vehicle_type: j.transport.vehicle,
          pickup_county: j.transport.originCounty,
          dropoff_county: j.transport.destinationCounty,
          distance_km: j.transport.distanceKm,
          progress_pct: j.transport.progressPct,
          reference: j.reference
        };
        feed.pickup_location = j.transport.originTown;
        feed.dropoff_location = j.destination?.town;
        paint();
      }
    } catch (_) { /* offline: keep last paint */ }
  }

  function subscribeJob(id) {
    if (!sb || !id || channel) return;
    try {
      channel = sb.channel('track-' + id)
        .on('postgres_changes',
          { event: 'INSERT', schema: 'public', table: 'delivery_locations', filter: `job_id=eq.${id}` },
          (payload) => {
            const row = payload.new || {};
            feed = { ...(feed || {}), lat: row.lat, lng: row.lng, speed_kmh: row.speed_kmh,
              phase: row.phase, recorded_at: row.recorded_at, eta_min: row.eta_min,
              travelled_km: row.distance_from_origin_km };
            paint();
          })
        .on('postgres_changes',
          { event: 'UPDATE', schema: 'public', table: 'delivery_jobs', filter: `id=eq.${id}` },
          (payload) => {
            const row = payload.new || {};
            feed = { ...(feed || {}), job_status: row.status, progress_pct: row.progress_pct,
              pickup_at: row.pickup_at, delivered_at: row.delivered_at, last_ping_at: row.last_ping_at };
            paint();
          })
        .subscribe();
    } catch (e) { console.warn('[tracking] realtime unavailable', e.message); }
  }

  // The public API always works (guest buyers included); the authenticated view
  // adds realtime columns when the visitor is a party to the order.
  loadViaApi();
  poll = setInterval(() => {
    if (sb && (isUuid(jobId) || isUuid(orderId))) load();
    loadViaApi();
  }, 12000);
  if (sb && (isUuid(jobId) || isUuid(orderId))) setTimeout(load, 900);

  return {
    // Attach a Supabase session after the card is already on screen (buyers log in
    // asynchronously; the API feed keeps working in the meantime).
    attach(client) {
      if (!client || sb) return;
      sb = client;
      if (isUuid(jobId) || isUuid(orderId)) load();
    },
    refresh: () => {
      loadViaApi();
      if (sb && (isUuid(jobId) || isUuid(orderId))) load();
    },
    stop() {
      stopped = true;
      if (poll) clearInterval(poll);
      try { if (channel && sb) sb.removeChannel(channel); } catch (_) {}
      channel = null;
    },
    get stopped() { return stopped; }
  };
}

export default mountLiveTracking;
