/**
 * shamba-assistant.js — first-party chat widget for SokoShamba by VirrTech.
 *
 * Replaces the third-party (JotForm) embed. Talks to /api/assistant, which
 * answers from the live Supabase catalogue, market prices and order status.
 * Renders entirely with inline styles so it works on every page.
 */
const BRAND = {
  phone: '+254 740 793 959',
  wa: 'https://wa.me/254740793959',
  email: 'virrtech@gmail.com'
};

const QUICK = [
  'Price of maize in Uasin Gishu',
  'How much is Pishori rice?',
  'Track my order',
  'Delivery fee to Nairobi',
  'Is my phone shared with farmers?'
];

let state = { open: false, busy: false, messages: [], mounted: false };

function el(tag, style, html) {
  const n = document.createElement(tag);
  if (style) n.setAttribute('style', style);
  if (html != null) n.innerHTML = html;
  return n;
}

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
));

function bubble(role, text, cards) {
  const mine = role === 'user';
  const wrap = el('div', `display:flex;justify-content:${mine ? 'flex-end' : 'flex-start'};margin:8px 0`);
  const cardHtml = (cards && cards.length)
    ? `<div style="margin-top:8px;display:grid;gap:6px">${cards.map((c) => `
        <div style="display:flex;gap:8px;align-items:center;background:#f8faf8;border:1px solid #e2efe6;border-radius:10px;padding:6px 8px">
          ${c.image ? `<img src="${esc(c.image)}" alt="" style="width:34px;height:34px;object-fit:cover;border-radius:8px;flex:none">` : ''}
          <div style="min-width:0">
            <div style="font-size:11.5px;font-weight:700;color:#14532d;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(c.name)}</div>
            <div style="font-size:11px;color:#64748b">KES ${Number(c.price).toLocaleString('en-KE')} / ${esc(c.unit)}${c.county ? ' · ' + esc(c.county) : ''}</div>
          </div>
        </div>`).join('')}</div>`
    : '';

  const body = el('div',
    mine
      ? 'background:#15803d;color:#fff;padding:9px 12px;border-radius:12px 12px 3px 12px;font-size:13px;line-height:1.5;max-width:82%;white-space:pre-wrap'
      : 'background:#fff;color:#0f172a;padding:9px 12px;border-radius:12px 12px 12px 3px;font-size:13px;line-height:1.5;max-width:88%;border:1px solid #e6ece7;white-space:pre-wrap',
    esc(text) + cardHtml);

  wrap.appendChild(body);
  return wrap;
}

function mount() {
  if (state.mounted) return;
  state.mounted = true;

  const launcher = el('button', [
    'position:fixed', 'right:18px', 'bottom:18px', 'z-index:2147483000',
    'display:flex', 'align-items:center', 'gap:8px',
    'background:#15803d', 'color:#fff', 'border:none', 'border-radius:999px',
    'padding:12px 18px 12px 14px', 'font-family:inherit', 'font-size:13.5px', 'font-weight:700',
    'box-shadow:0 10px 28px rgba(21,128,61,.32)', 'cursor:pointer'
  ].join(';'), '<span aria-hidden="true" style="font-size:16px">&#128172;</span><span>Ask Shamba</span>');
  launcher.id = 'shambaLauncher';
  launcher.setAttribute('aria-label', 'Open the SokoShamba assistant');

  const panel = el('div', [
    'position:fixed', 'right:18px', 'bottom:82px', 'z-index:2147483000',
    'width:min(374px, calc(100vw - 24px))', 'max-height:min(560px, calc(100vh - 110px))',
    'display:none', 'flex-direction:column',
    'background:#fff', 'border-radius:16px', 'overflow:hidden',
    'border:1px solid #dfe8e2', 'box-shadow:0 22px 60px rgba(15,23,42,.22)',
    'font-family:inherit'
  ].join(';'));

  panel.innerHTML = `
    <div style="background:linear-gradient(135deg,#14532d,#166534);color:#fff;padding:14px 16px;display:flex;align-items:center;gap:10px">
      <div style="width:34px;height:34px;border-radius:10px;background:rgba(255,255,255,.16);display:flex;align-items:center;justify-content:center;font-weight:800;font-size:13px">SS</div>
      <div style="flex:1;min-width:0">
        <div style="font-weight:800;font-size:14px;line-height:1.2">Shamba Assistant</div>
        <div style="font-size:11px;color:#bbf7d0" id="shambaStatus">Live catalogue · market prices · orders</div>
      </div>
      <button id="shambaClose" aria-label="Close assistant"
        style="background:rgba(255,255,255,.14);border:none;color:#fff;width:28px;height:28px;border-radius:8px;cursor:pointer;font-size:15px;line-height:1">&times;</button>
    </div>
    <div id="shambaLog" style="flex:1;overflow-y:auto;padding:12px 14px;background:#f6faf7;min-height:190px"></div>
    <div id="shambaQuick" style="padding:0 12px 8px;display:flex;gap:6px;flex-wrap:wrap;background:#f6faf7"></div>
    <form id="shambaForm" style="display:flex;gap:8px;padding:10px 12px;border-top:1px solid #e8efe9;background:#fff">
      <input id="shambaInput" type="text" autocomplete="off" placeholder="Ask about prices, stock, delivery or an order…"
        style="flex:1;min-width:0;border:1px solid #d7e3da;border-radius:10px;padding:10px 12px;font-size:13px;font-family:inherit;outline:none">
      <button type="submit" id="shambaSend"
        style="background:#15803d;color:#fff;border:none;border-radius:10px;padding:0 16px;font-weight:700;font-size:13px;cursor:pointer">Send</button>
    </form>
    <div style="padding:7px 12px 9px;background:#fff;border-top:1px solid #f1f5f2;display:flex;gap:12px;font-size:11px;color:#64748b">
      <a href="${BRAND.wa}" target="_blank" rel="noopener" style="color:#15803d;font-weight:700;text-decoration:none">WhatsApp ops</a>
      <a href="tel:+254740793959" style="color:#15803d;font-weight:700;text-decoration:none">${BRAND.phone}</a>
    </div>`;

  document.body.appendChild(launcher);
  document.body.appendChild(panel);

  const log = panel.querySelector('#shambaLog');
  const quick = panel.querySelector('#shambaQuick');
  const form = panel.querySelector('#shambaForm');
  const input = panel.querySelector('#shambaInput');

  function push(role, text, cards) {
    state.messages.push({ role, text });
    log.appendChild(bubble(role, text, cards));
    log.scrollTop = log.scrollHeight;
  }

  function renderQuick() {
    quick.innerHTML = '';
    QUICK.forEach((q) => {
      const b = el('button', 'background:#fff;border:1px solid #d7e3da;border-radius:999px;padding:6px 10px;font-size:11.5px;color:#14532d;font-weight:600;cursor:pointer;font-family:inherit', esc(q));
      b.addEventListener('click', () => { send(q); });
      quick.appendChild(b);
    });
  }

  async function send(text) {
    if (state.busy) return;
    const msg = String(text || '').trim();
    if (!msg) return;
    input.value = '';
    push('user', msg);
    state.busy = true;
    const sendBtn = panel.querySelector('#shambaSend');
    sendBtn.disabled = true;
    sendBtn.textContent = '…';
    const thinking = bubble('assistant', 'Checking the live catalogue…');
    log.appendChild(thinking);
    log.scrollTop = log.scrollHeight;

    try {
      const r = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: msg,
          history: state.messages.slice(-6),
          ref: (location.search.match(/id=([^&]+)/) || [])[1] || null
        })
      });
      const j = await r.json();
      thinking.remove();
      if (j?.ok && j.reply) {
        push('assistant', j.reply, j.cards || []);
      } else {
        push('assistant', `I could not reach the assistant just now. Call operations on ${BRAND.phone} and we will help straight away.`);
      }
    } catch (_) {
      thinking.remove();
      push('assistant', `I am offline for a moment. Call operations on ${BRAND.phone} or email ${BRAND.email}.`);
    } finally {
      state.busy = false;
      sendBtn.disabled = false;
      sendBtn.textContent = 'Send';
      log.scrollTop = log.scrollHeight;
    }
  }

  launcher.addEventListener('click', () => {
    state.open = !state.open;
    panel.style.display = state.open ? 'flex' : 'none';
    launcher.style.display = state.open ? 'none' : 'flex';
    if (window.__shambaOnToggle) window.__shambaOnToggle(state.open);
    if (state.open && !state.messages.length) {
      push('assistant', "Karibu! I'm Shamba. I can pull live prices and stock from the SokoShamba marketplace, check an order status, or quote delivery. What do you need?");
      renderQuick();
      input.focus();
    }
  });

  panel.querySelector('#shambaClose').addEventListener('click', () => {
    state.open = false;
    panel.style.display = 'none';
    launcher.style.display = 'flex';
    if (window.__shambaOnToggle) window.__shambaOnToggle(false);
  });

  form.addEventListener('submit', (e) => { e.preventDefault(); send(input.value); });

  // Keep the two floating buttons from fighting: while the panel is open the
  // WhatsApp float steps aside (it is still in the panel footer).
  const wa = document.getElementById('waFloat');
  const syncWa = (open) => { if (wa) wa.style.display = open ? 'none' : ''; };
  syncWa(false);
  window.__shambaOnToggle = syncWa;

  // Deep link: ?ask=... opens the assistant with a question
  const prefill = new URLSearchParams(location.search).get('ask');
  if (prefill) {
    state.open = true;
    panel.style.display = 'flex';
    launcher.style.display = 'none';
    if (window.__shambaOnToggle) window.__shambaOnToggle(true);
    push('assistant', "Karibu! I'm Shamba. Here is what I found:");
    renderQuick();
    send(prefill);
  }
}

export function mountAssistant() {
  try { mount(); } catch (e) { console.warn('[shamba] mount failed', e.message); }
}

if (typeof window !== 'undefined') window.mountAssistant = mountAssistant;

export default mountAssistant;
