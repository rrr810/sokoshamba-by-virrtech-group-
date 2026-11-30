/**
 * live-map.js — dependency-free SVG route map with a live rider marker.
 * SokoShamba by VirrTech
 *
 * No Leaflet / Mapbox / Google Maps: works offline, no API key, no CDN,
 * nothing to bill. Coordinate space is lat/lng projected to the SVG box.
 */

import { haversineKm, progressAlongRoute, estimateEta, formatEta } from './geo.js';

const project = (pt, bounds, w, h, pad = 26) => {
  const { minLat, maxLat, minLng, maxLng } = bounds;
  const spanLat = Math.max(0.05, maxLat - minLat);
  const spanLng = Math.max(0.05, maxLng - minLng);
  const x = pad + ((pt.lng - minLng) / spanLng) * (w - pad * 2);
  const y = pad + ((maxLat - pt.lat) / spanLat) * (h - pad * 2);
  return { x, y };
};

/**
 * render({ origin, dest, current, status, height, buyerLabel, riderLabel })
 * origin / dest / current = { lat, lng } (any may be null)
 */
export function renderRouteMap(el, opts = {}) {
  if (!el) return;
  const { origin, dest, current, height = 300 } = opts;
  if (!origin || !dest) {
    el.innerHTML = `<div class="card card--pad text-center muted" style="height:${height}px;display:flex;align-items:center;justify-content:center">
      Route map unavailable — origin or destination coordinates missing.
    </div>`;
    return;
  }

  const points = [origin, dest, ...(current ? [current] : [])];
  const lats = points.map(p => p.lat);
  const lngs = points.map(p => p.lng);
  const bounds = {
    minLat: Math.min(...lats), maxLat: Math.max(...lats),
    minLng: Math.min(...lngs), maxLng: Math.max(...lngs)
  };

  const W = 800, H = height;
  const o = project(origin, bounds, W, H);
  const d = project(dest, bounds, W, H);
  const c = current ? project(current, bounds, W, H) : null;

  const totalKm = haversineKm(origin, dest);
  const remainingKm = current ? haversineKm(current, dest) : totalKm;
  const progress = current ? progressAlongRoute(origin, dest, current) : 0;
  const etaMin = Number.isFinite(opts.etaMinutes) ? opts.etaMinutes : estimateEta(remainingKm, opts.avgSpeedKmh || 35);
  const eta = formatEta(etaMin);

  el.innerHTML = `
  <div class="route-map" style="position:relative;border-radius:14px;overflow:hidden;border:1px solid #dbe6df;background:#f6faf7">
    <svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" role="img"
         aria-label="Delivery route from ${opts.originLabel || 'farm'} to ${opts.destLabel || 'buyer'}">
      <defs>
        <linearGradient id="routeGrad" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#14532d"/>
          <stop offset="100%" stop-color="#22c55e"/>
        </linearGradient>
      </defs>
      <g stroke="#e2ece5" stroke-width="1">
        ${Array.from({ length: 11 }, (_, i) => `<line x1="${(i * W) / 10}" y1="0" x2="${(i * W) / 10}" y2="${H}"/>`).join('')}
        ${Array.from({ length: 7 }, (_, i) => `<line x1="0" y1="${(i * H) / 6}" x2="${W}" y2="${(i * H) / 6}"/>`).join('')}
      </g>
      <line x1="${o.x}" y1="${o.y}" x2="${d.x}" y2="${d.y}" stroke="#cbd5cf" stroke-width="7" stroke-linecap="round"/>
      <line x1="${o.x}" y1="${o.y}" x2="${(c || o).x}" y2="${(c || o).y}" stroke="url(#routeGrad)" stroke-width="7" stroke-linecap="round"/>
      <circle cx="${o.x}" cy="${o.y}" r="11" fill="#14532d"/>
      <circle cx="${o.x}" cy="${o.y}" r="4.5" fill="#fff"/>
      <circle cx="${d.x}" cy="${d.y}" r="11" fill="#0ea5e9"/>
      <circle cx="${d.x}" cy="${d.y}" r="4.5" fill="#fff"/>
      <text x="${o.x}" y="${o.y - 18}" text-anchor="middle" font-size="12" font-weight="700" fill="#14532d">${escapeXml(opts.originLabel || 'Farm origin')}</text>
      <text x="${d.x}" y="${d.y - 18}" text-anchor="middle" font-size="12" font-weight="700" fill="#075985">${escapeXml(opts.destLabel || 'Delivery point')}</text>
      ${c ? `
        <circle cx="${c.x}" cy="${c.y}" r="19" fill="#22c55e" opacity="0.22">
          <animate attributeName="r" values="15;24;15" dur="2.2s" repeatCount="indefinite"/>
        </circle>
        <circle cx="${c.x}" cy="${c.y}" r="10" fill="#16a34a" stroke="#fff" stroke-width="3"/>
        <text x="${c.x}" y="${c.y + 30}" text-anchor="middle" font-size="11" font-weight="700" fill="#14532d">${escapeXml(opts.riderLabel || 'Rider')}</text>
      ` : ''}
    </svg>
    <div style="position:absolute;top:10px;left:10px;background:rgba(255,255,255,.94);border:1px solid #dbe6df;border-radius:10px;padding:8px 12px;font-size:12px;font-weight:600;color:#14532d">
      ${current
        ? (totalKm < 1 ? 'Live · same-town delivery' : `Live · ${progress}% of route`)
        : 'Route not started'} · ${totalKm < 1 ? 'local trip' : Math.round(remainingKm) + ' km left'} · ETA ${eta}
    </div>
    <div style="position:absolute;bottom:10px;right:12px;background:rgba(255,255,255,.9);border-radius:8px;padding:4px 9px;font-size:10px;color:#64748b">
      Approximate route · SokoShamba by VirrTech
    </div>
  </div>`;
}

function escapeXml(v) {
  return String(v == null ? '' : v).replace(/[<>&'"]/g, c => (
    { '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' }[c]
  ));
}

/**
 * Subscribe to rider GPS pings for a job. Returns unsubscribe().
 * Uses Supabase realtime when available, and always polls as a fallback.
 */
export function subscribeJobLocation(sb, jobId, onFix) {
  let stopped = false;

  const poll = async () => {
    if (stopped) return;
    try {
      const { data } = await sb.from('delivery_locations')
        .select('*').eq('job_id', jobId)
        .order('recorded_at', { ascending: false }).limit(1);
      if (data && data[0]) onFix(data[0]);
    } catch (_) {}
    if (!stopped) setTimeout(poll, 20000);
  };
  poll();

  let channel = null;
  try {
    channel = sb.channel('loc-' + jobId)
      .on('postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'delivery_locations', filter: `job_id=eq.${jobId}` },
        (payload) => onFix(payload.new))
      .subscribe();
  } catch (_) {}

  return () => {
    stopped = true;
    if (channel) { try { sb.removeChannel(channel); } catch (_) {} }
  };
}
