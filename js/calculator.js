/**
 * calculator.js — SokoShamba Farm Cost & Profit Calculator
 * SokoShamba by VirrTech
 * --------------------------------------------------------------------------
 * Three seasonal scenarios (Poor Season, Average Season, Good Season),
 * break-even analysis, itemized cost structure, and regional yield adjustment.
 */
import { rules, validateForm } from './validation.js';
import { qs, formatKES, formatNumber, escapeHtml, toast, page } from './ui.js';
import { read, write, KEYS } from './storage.js';
import { CROP_PROFILES, MANAGEMENT_LEVELS, REGION_YIELD } from './farm-data.js';
import { COUNTIES } from './config.js';
import { zoneFor } from './advisor-engine.js';

const form = qs('#calcForm');
const resultMount = qs('#resultCard');

const COST_FIELDS = ['seed', 'fertilizer', 'chemicals', 'labour', 'land', 'irrigation', 'transport', 'other'];
const LABELS = {
  seed: 'Seed / planting material',
  fertilizer: 'Fertilizer (Basal & Top dressing)',
  chemicals: 'Chemicals & sprays',
  labour: 'Labour (Planting, weeding, harvesting)',
  land: 'Land preparation',
  irrigation: 'Irrigation & water',
  transport: 'Transport & marketing',
  other: 'Other costs & contingencies'
};

/* ============================================================ SETUP UI */
function buildSelects() {
  const cropEl = qs('#cropSelect');
  const countyEl = qs('#county');
  const mgmtEl = qs('#management');

  if (cropEl) {
    cropEl.innerHTML = `<option value="">Choose a crop…</option>` +
      Object.entries(CROP_PROFILES)
        .map(([id, c]) => `<option value="${id}">${c.emoji || '🌿'} ${escapeHtml(c.name)}</option>`).join('') +
      `<option value="custom">✏️ Something else (enter manually)</option>`;
  }

  if (countyEl) {
    countyEl.innerHTML = `<option value="">Select county…</option>` +
      COUNTIES.map((c) => `<option value="${c}">${c}</option>`).join('');
  }

  if (mgmtEl) {
    mgmtEl.innerHTML = MANAGEMENT_LEVELS
      .map((m) => `<option value="${m.id}" ${m.id === 'standard' ? 'selected' : ''}>${m.label} — ${m.desc}</option>`)
      .join('');
  }
}

/** Autofill costs, yield and price when a known crop is picked. */
function applyCropDefaults(cropId) {
  const c = CROP_PROFILES[cropId];
  const hint = qs('#cropHint');
  if (!c) { if (hint) hint.innerHTML = ''; return; }

  const county = qs('#county')?.value || '';
  const zone = county ? zoneFor(county) : null;
  const regionMult = zone ? (REGION_YIELD[zone.rain] ?? 1) : 1;
  const mgmtId = qs('#management')?.value || 'standard';
  const mgmt = MANAGEMENT_LEVELS.find((m) => m.id === mgmtId) || MANAGEMENT_LEVELS[1];

  COST_FIELDS.forEach((f) => {
    if (form.elements[f]) form.elements[f].value = c.costs?.[f] ?? 0;
  });

  if (form.elements.unit) form.elements.unit.value = c.unit || 'unit';
  if (form.elements.yield) form.elements.yield.value = Math.round((c.yieldRange?.[1] || 10) * regionMult * mgmt.mult * 10) / 10;
  if (form.elements.price) form.elements.price.value = c.priceRange?.[1] || 100;

  if (hint) {
    hint.innerHTML = `
      <div class="alert alert--info">
        <span aria-hidden="true">${c.emoji || '🌱'}</span>
        <div><strong>${escapeHtml(c.name)}</strong> — ${escapeHtml(c.note || '')}<br>
        <span class="small">Typical yield ${c.yieldRange?.[0] || 0}–${c.yieldRange?.[2] || 0} ${escapeHtml(c.unit || 'unit')}/acre ·
        farmgate ${formatKES(c.priceRange?.[0] || 0)}–${formatKES(c.priceRange?.[2] || 0)}
        ${zone ? `· adjusted for ${escapeHtml(county)} (${escapeHtml(zone.rain)} rainfall)` : ''}
        · ${escapeHtml(mgmt.label)} management</span></div>
      </div>`;
  }
}

/* =========================================================== COMPUTE */
function compute(v) {
  const acres = Number(v.size) || 1;
  const mgmt = MANAGEMENT_LEVELS.find((m) => m.id === v.management) || MANAGEMENT_LEVELS[1];
  const zone = v.county ? zoneFor(v.county) : null;
  const regionMult = zone ? (REGION_YIELD[zone.rain] ?? 1) : 1;

  const perAcre = COST_FIELDS.reduce((s, f) => s + (Number(v[f]) || 0), 0);
  const totalCost = perAcre * acres;

  const baseYieldPerAcre = Number(v.yield) || 0;
  const price = Number(v.price) || 0;

  // Three Seasonal Scenarios (Requirement 6)
  const scenarios = {
    poor:    { label: 'Poor Season',    yieldMult: 0.65, priceMult: 0.82 },
    average: { label: 'Average Season', yieldMult: 1.00, priceMult: 1.00 },
    good:    { label: 'Good Season',    yieldMult: 1.30, priceMult: 1.18 }
  };

  const results = {};
  for (const [key, s] of Object.entries(scenarios)) {
    const y = baseYieldPerAcre * acres * s.yieldMult;
    const p = price * s.priceMult;
    const revenue = y * p;
    results[key] = {
      label: s.label,
      yield: Math.round(y * 10) / 10,
      price: Math.round(p),
      revenue: Math.round(revenue),
      profit: Math.round(revenue - totalCost),
      margin: revenue > 0 ? ((revenue - totalCost) / revenue) * 100 : 0
    };
  }

  const totalYield = baseYieldPerAcre * acres;
  const costPerUnit = totalYield > 0 ? totalCost / totalYield : 0;
  const breakEvenYield = price > 0 ? totalCost / price : 0;
  const breakEvenAcres = (baseYieldPerAcre * price) > 0 ? totalCost / (baseYieldPerAcre * price) : 0;

  const breakdown = COST_FIELDS
    .map((f) => ({ key: f, label: LABELS[f], perAcre: Number(v[f]) || 0, total: (Number(v[f]) || 0) * acres }))
    .filter((x) => x.total > 0)
    .sort((a, b) => b.total - a.total);

  return {
    acres, perAcre, totalCost, totalYield, price,
    unit: v.unit || 'unit',
    mgmt, zone, regionMult,
    results, breakdown,
    costPerUnit, breakEvenYield, breakEvenAcres,
    roi: totalCost > 0 ? (results.average.profit / totalCost) * 100 : 0,
    perAcreProfit: acres > 0 ? results.average.profit / acres : 0
  };
}

/* ============================================================ RENDER */
function render(v, r) {
  const avg = r.results.average;
  const loss = avg.profit < 0;
  const heroClass = loss ? 'result-hero loss' : 'result-hero';

  resultMount.innerHTML = `
  <div class="card">
    <div class="card__head">
      <h2>Economic Projection Results</h2>
      <span class="badge badge--green">${escapeHtml(v.crop || 'Crop')} · ${r.acres} acre(s)</span>
    </div>
    <div class="card__body">

      <div class="${heroClass}">
        <p class="small" style="color:#dff0e6">${loss ? 'Projected Seasonal Loss' : 'Projected Net Profit'} (Average Season)</p>
        <p class="num">${formatKES(Math.abs(avg.profit))}</p>
        <p class="small" style="color:#dff0e6">
          ${avg.margin.toFixed(1)}% profit margin · ${r.roi.toFixed(0)}% ROI on cost
          · ${formatKES(Math.abs(r.perAcreProfit))} net per acre
        </p>
      </div>

      <h3 style="font-size:var(--fs-base)" class="mt-5 mb-2">📊 Three Seasonal Scenarios</h3>
      <div class="table-wrap">
        <table class="data" style="min-width:auto">
          <thead><tr><th>Seasonal Scenario</th><th>Yield</th><th>Farmgate Price</th><th>Gross Revenue</th><th>Net Profit</th></tr></thead>
          <tbody>
            ${['poor', 'average', 'good'].map((k) => {
              const s = r.results[k];
              const hl = k === 'average' ? 'style="background:var(--green-50);font-weight:600"' : '';
              return `<tr ${hl}>
                <td><strong>${escapeHtml(s.label)}</strong></td>
                <td>${formatNumber(s.yield)} ${escapeHtml(r.unit)}</td>
                <td>${formatKES(s.price)} / ${escapeHtml(r.unit)}</td>
                <td>${formatKES(s.revenue)}</td>
                <td style="color:${s.profit < 0 ? 'var(--danger-600)' : 'var(--green-700)'};font-weight:700">
                  ${formatKES(s.profit)}</td>
              </tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>
      <p class="small muted mt-2">1. <strong>Poor Season</strong> (65% yield, 82% price). 2. <strong>Average Season</strong> (normal expected outcome). 3. <strong>Good Season</strong> (130% yield, 118% price).</p>

      <h3 style="font-size:var(--fs-base)" class="mt-5 mb-2">🔑 Key Economic Indicators</h3>
      <div class="result-row"><span>Total Production Cost</span><strong>${formatKES(r.totalCost)}</strong></div>
      <div class="result-row"><span>Cost per Acre</span><strong>${formatKES(r.perAcre)}</strong></div>
      <div class="result-row"><span>Expected Total Harvest Yield</span><strong>${formatNumber(r.totalYield)} ${escapeHtml(r.unit)}</strong></div>
      <div class="result-row"><span>Cost to Produce One ${escapeHtml(r.unit)}</span><strong>${formatKES(r.costPerUnit)}</strong></div>
      <div class="result-row"><span>Break-Even Selling Price</span><strong>${formatKES(r.costPerUnit)} / ${escapeHtml(r.unit)}</strong></div>
      <div class="result-row"><span>Break-Even Minimum Yield</span><strong>${formatNumber(Math.round(r.breakEvenYield))} ${escapeHtml(r.unit)}</strong></div>

      <div class="alert ${loss ? 'alert--warn' : 'alert--success'} mt-4">
        <span aria-hidden="true">${loss ? '⚠️' : '✅'}</span>
        <div>${loss
          ? `At ${formatKES(r.price)} per ${escapeHtml(r.unit)} this enterprise does not cover full operational costs.
             You need at least <strong>${formatKES(r.costPerUnit)}</strong> per ${escapeHtml(r.unit)},
             or a total yield above <strong>${formatNumber(Math.round(r.breakEvenYield))} ${escapeHtml(r.unit)}</strong>.`
          : `Every ${escapeHtml(r.unit)} sold above <strong>${formatKES(r.costPerUnit)}</strong> is pure profit.
             Selling at ${formatKES(r.price)} gives you
             <strong>${formatKES(r.price - r.costPerUnit)}</strong> margin per ${escapeHtml(r.unit)}.`}
          ${r.results.poor.profit < 0 && !loss
            ? `<br><br>⚠️ <strong>Risk Advisory:</strong> In a poor drought/pest season, you would lose
               ${formatKES(Math.abs(r.results.poor.profit))}. Ensure you have crop protection buffer.` : ''}
        </div>
      </div>

      <h3 style="font-size:var(--fs-base)" class="mt-5 mb-3">💰 Where Your Money Goes (Itemized Costs)</h3>
      ${r.breakdown.map((b) => `
        <div class="mb-3">
          <div class="flex justify-between small">
            <span>${escapeHtml(b.label)}</span>
            <strong>${formatKES(b.total)}
              <span class="muted">(${((b.total / r.totalCost) * 100).toFixed(0)}%)</span></strong>
          </div>
          <div class="progress mt-1"><span style="width:${(b.total / r.totalCost) * 100}%"></span></div>
        </div>`).join('')}

      ${r.zone ? `
        <div class="alert alert--info mt-4">
          <span aria-hidden="true">📍</span>
          <div><strong>${escapeHtml(v.county)}</strong> — ${escapeHtml(r.zone.zone)},
            ${escapeHtml(r.zone.rain)} rainfall zone. Yields adjusted by
            ${Math.round(r.regionMult * 100)}% for this regional ecology.<br>
            Management: <strong>${escapeHtml(r.mgmt.label)}</strong> — ${escapeHtml(r.mgmt.desc)}.</div>
        </div>` : ''}

      <div class="flex gap-2 mt-5 wrap">
        <a class="btn btn--primary btn--sm" href="${page('marketplace.html')}?category=seeds">🛒 Buy Certified Seeds</a>
        <a class="btn btn--primary btn--sm" href="${page('marketplace.html')}?category=fertilizer">🧪 Buy Fertilizer</a>
        <a class="btn btn--outline btn--sm" href="${page('market-prices.html')}">📈 Market Prices</a>
        <a class="btn btn--outline btn--sm" href="${page('start-farming.html')}">🌱 Start Farming Plan</a>
      </div>

      <p class="small muted mt-5">Calculated on SokoShamba by VirrTech. Figures exclude land leasing and unpaid family labour unless specified.</p>
    </div>
  </div>`;
}

function placeholder() {
  return `<div class="card card--pad">
    <div class="state" style="padding:32px 8px">
      <div class="state__icon" aria-hidden="true">🧮</div>
      <h3>Your economic calculation will appear here</h3>
      <p>Pick a crop, enter your county and land size, then click <strong>Calculate</strong>.
        You'll receive three seasonal scenarios, break-even price analysis, and itemized costings.</p>
    </div></div>`;
}

/* ============================================================ INITIALIZATION */
const schema = {
  crop: [rules.required],
  size: [rules.required, rules.positive],
  yield: [rules.required, rules.positive],
  price: [rules.required, rules.positive]
};

buildSelects();

const cropSelect = qs('#cropSelect');
if (cropSelect) {
  cropSelect.addEventListener('change', (e) => {
    const id = e.target.value;
    if (id && id !== 'custom') {
      if (form.elements.crop) form.elements.crop.value = CROP_PROFILES[id]?.name || id;
      applyCropDefaults(id);
    } else if (id === 'custom') {
      if (form.elements.crop) {
        form.elements.crop.value = '';
        form.elements.crop.focus();
      }
      const hint = qs('#cropHint');
      if (hint) hint.innerHTML = '';
    }
  });
}

qs('#county')?.addEventListener('change', () => {
  const id = qs('#cropSelect')?.value;
  if (id && id !== 'custom') applyCropDefaults(id);
});

qs('#management')?.addEventListener('change', () => {
  const id = qs('#cropSelect')?.value;
  if (id && id !== 'custom') applyCropDefaults(id);
});

form?.addEventListener('submit', (e) => {
  e.preventDefault();
  const { valid, values } = validateForm(form, schema);
  if (!valid) return toast('Check the highlighted fields before calculating.', 'error');
  const negative = COST_FIELDS.find((f) => Number(values[f]) < 0);
  if (negative) return toast('Costs cannot be negative.', 'error');

  const r = compute(values);
  render(values, r);
  write(KEYS.calculator, values);
  toast('Farm cost calculation complete! 🧮', 'success');
  if (window.matchMedia('(max-width: 1080px)').matches) {
    resultMount?.scrollIntoView({ behavior: 'smooth' });
  }
});

qs('#resetCalc')?.addEventListener('click', () => {
  form.reset();
  const hint = qs('#cropHint');
  if (hint) hint.innerHTML = '';
  if (resultMount) resultMount.innerHTML = placeholder();
  toast('Calculator reset.', 'info');
});

qs('#printCalc')?.addEventListener('click', () => {
  if (!resultMount?.querySelector('.result-hero')) return toast('Run a calculation first, then export.', 'warn');
  window.print();
});

/* restore last calculation if saved */
const saved = read(KEYS.calculator, null);
if (saved && saved.crop) {
  Object.entries(saved).forEach(([k, v]) => { if (form.elements[k]) form.elements[k].value = v; });
  render(saved, compute(saved));
} else {
  if (resultMount) resultMount.innerHTML = placeholder();
}
