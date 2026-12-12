'use strict';
/* ========= historical demo data (12 months) ========= */
const dstr = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
function noAt(prefix, d) { const yy = pad(d.getFullYear() % 100) + pad(d.getMonth() + 1), k = prefix + yy; DB.counters[k] = (DB.counters[k] || 0) + 1; return prefix + '-' + yy + '-' + String(DB.counters[k]).padStart(4, '0'); }
function seedHistory() {
  let a = 20261212; const rnd = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const pick = arr => arr[Math.floor(rnd() * arr.length)], now = new Date(), r5 = x => Math.max(.5, Math.round(x * 2) / 2);
  const pools = {
    'Air Conditioning': { parts: DB.parts.filter(p => p.barcode.includes('-AC-')), labour: DB.labour.filter(l => l.code.startsWith('LB-AC')), staff: ['s3'] },
    'Electronics': { parts: DB.parts.filter(p => p.barcode.includes('-EL-')), labour: DB.labour.filter(l => l.code.startsWith('LB-EL')), staff: ['s1', 's2'] }
  };
  const acShare = [.40, .45, .58, .66, .64, .52, .46, .46, .50, .50, .42, .40];
  for (let m = 11; m >= 0; m--) {
    const base = new Date(now.getFullYear(), now.getMonth() - m, 1), dim = new Date(base.getFullYear(), base.getMonth() + 1, 0).getDate();
    const maxDay = m === 0 ? Math.max(1, now.getDate() - 1) : dim, n = Math.max(2, Math.round((8 + (11 - m) * .6 + rnd() * 4) * maxDay / dim));
    Array.from({ length: n }, () => 1 + Math.floor(rnd() * maxDay)).sort((x, y) => x - y).forEach(day => {
      const cat = rnd() < acShare[base.getMonth()] ? 'Air Conditioning' : 'Electronics', P = pools[cat];
      const created = new Date(base.getFullYear(), base.getMonth(), day, 8 + Math.floor(rnd() * 9), Math.floor(rnd() * 60));
      let done = new Date(created.getTime() + (1 + Math.floor(rnd() * rnd() * 6) + (rnd() < .2 ? 2 : 0)) * 864e5); const cap = new Date(now.getTime() - 36e5);
      if (done > cap) done = cap; if (created >= done) return;
      const v = pick(DB.vehicles), mech = pick(P.staff);
      const types = DB.defectTypes.filter(d => d.cat === cat), dn = rnd() < .35 ? 2 : 1, defects = [];
      for (let i = 0; i < dn; i++) { const t = pick(types); if (!defects.some(d => d.desc === t.name)) defects.push({ id: uid(), cat, desc: t.name, severity: pick(['Low', 'Medium', 'High']), hours: pick([1, 1.5, 2, 3]), state: 'Closed' }); }
      const parts = []; const np = 1 + Math.floor(rnd() * 3);
      for (let i = 0; i < np; i++) { const p = pick(P.parts); if (parts.some(x => x.partId === p.id)) continue; parts.push({ id: uid(), partId: p.id, barcode: p.barcode, name: p.name, qty: /Refrigerant|oil|plug|Fuse|O-ring/.test(p.name) ? 1 + Math.floor(rnd() * 3) : 1, cost: p.cost, margin: p.margin, returned: false, reason: '', at: created.toISOString() }); }
      const labour = [], lab = (l, staffId, h) => labour.push({ id: uid(), code: l.code, desc: l.desc, staffId, hours: h, rate: l.rate });
      for (let i = 0; i < 1 + Math.floor(rnd() * 2); i++) { const l = pick(P.labour); if (!labour.some(x => x.code === l.code)) lab(l, mech, r5(l.hrs * (.8 + rnd() * .6))); }
      if (rnd() < .4) lab(DB.labour.find(l => l.code === 'LB-EL-01'), 's1', 1);
      if (rnd() < .55) lab(DB.labour.find(l => l.code === 'LB-QC-01'), 's4', .5);
      const j = { id: uid(), no: noAt('JC', created), vehicleId: v.id, clientId: v.clientId, cluster: v.cluster, complaint: defects.map(d => d.desc).join(', '), repairTime: defects.reduce((s, d) => s + d.hours, 0), promised: dstr(done),
        mechanicId: mech, advisorId: 's4', status: 'Released', createdAt: created.toISOString(), photos: {}, extras: [], cat,
        checklist: { scratches: false, dents: false, carpets: 4, licenceExp: '', insuranceExp: '', notes: '' }, defects, parts, labour, billing: { discount: 0, otherTax: 0 },
        approved: { by: 'Prasad', at: created.toISOString() }, techDone: { by: 'Technician', at: done.toISOString() }, qc: { by: 'Prasad', at: done.toISOString(), notes: '' }, notified: [], history: [{ at: done.toISOString(), by: 'System', text: 'Historical record (demo data)' }] };
      const sub0 = calc(j, 0, 0).sub; j.billing.discount = rnd() < .25 ? Math.round(sub0 * (.02 + rnd() * .06) / 500) * 500 : 0;
      const waived = m <= 1 && rnd() < .14;
      j.release = { gp: noAt('GP', done), at: done.toISOString(), by: 'Nadeeka', mode: waived ? 'Waived' : 'Paid', reason: waived ? 'Corporate account – invoiced monthly' : '' };
      DB.jobs.push(j);
      DB.bills.push({ id: uid(), jobId: j.id, type: 'BILL', status: 'Final', no: noAt('INV', done), date: dstr(done), snap: calc(j), payment: waived ? { status: 'Unpaid' } : { status: 'Paid', method: pick(['Cash', 'Card', 'Bank transfer', 'Cheque']), at: done.toISOString(), by: 'Nadeeka' } });
    });
  }
}

/* ========= chart kit (inline SVG + CSS, no libraries) ========= */
const CC = { blue: '#257de0', orange: '#f47230', aqua: '#00b894', yellow: '#f2a600' };
const SEQ = ['#84b9f3', '#6aabf1', '#519ced', '#257de0', '#2370cd', '#1b64be', '#0f4a96'];
const kfmt = n => n >= 1e6 ? (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M' : n >= 1e3 ? (Math.round(n / 100) / 10).toString().replace(/\.0$/, '') + 'K' : String(Math.round(n * 10) / 10);
function niceScale(max) { const p = Math.pow(10, Math.floor(Math.log10(max || 1))); const step = [1, 2, 2.5, 5, 10].map(x => x * p).find(s => max / s <= 4) || p * 10; return { top: Math.ceil(max / step - 1e-9) * step || step, step }; }
const isMob = () => window.innerWidth < 700;
const tipAttr = (title, rows) => `data-tip="${esc(`<b>${esc(title)}</b>` + rows.map(r => `<div><i style="background:${r[2] || 'transparent'}"></i>${esc(r[0])}<span>${esc(r[1])}</span></div>`).join(''))}"`;
function rtop(x, y, w, h, r) { r = Math.min(r, h, w / 2); return `M${x} ${y + h}V${y + r}Q${x} ${y} ${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h}Z`; }
function frame(o) {
  const mob = isMob(), W = mob ? 340 : (o.wide ? 900 : 560), H = mob ? 230 : 250, L = mob ? 36 : 44, R = 8, T = 16, B = 26;
  return { W, H, L, R, T, B, pw: W - L - R, ph: H - T - B };
}
function colChart(cats, series, o = {}) {
  const f = frame(o), { W, H, L, R, T, B, pw, ph } = f, fmt = o.fmt || kfmt, n = cats.length;
  const totals = cats.map((_, i) => series.reduce((s, x) => s + x.vals[i], 0)), { top, step } = niceScale(Math.max(...totals, 1));
  const y = v => T + ph - v / top * ph, band = pw / n, bw = Math.min(24, band * .62), skip = band < 30 ? 2 : 1;
  let g = '', bars = '', hits = '', lbl = '';
  for (let v = 0; v <= top + 1e-9; v += step) g += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="gl"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${fmt(v)}</text>`;
  cats.forEach((c, i) => {
    const cx = L + band * i + band / 2, x = cx - bw / 2; let acc = 0; const last = series.reduce((m, s, k) => s.vals[i] > 0 ? k : m, -1);
    series.forEach((s, k) => {
      const v = s.vals[i]; if (!v) return; const y1 = y(acc + v), y0 = y(acc), h = Math.max(1, y0 - y1), gap = k === last ? 0 : 2;
      bars += k === last ? `<path d="${rtop(x, y1, bw, h, 4)}" fill="${s.color}"/>` : `<rect x="${x}" y="${y1 + gap}" width="${bw}" height="${Math.max(1, h - gap)}" fill="${s.color}"/>`; acc += v;
    });
    if (n <= 8 && totals[i] > 0) lbl += `<text x="${cx}" y="${y(totals[i]) - 5}" text-anchor="middle" class="vl">${fmt(totals[i])}</text>`;
    if (i % skip === 0) lbl += `<text x="${cx}" y="${H - 8}" text-anchor="middle">${esc(c)}</text>`;
    const rows = series.length > 1 ? [...series.map(s => [s.name, (o.tipFmt || fmt)(s.vals[i]), s.color]), ['Total', (o.tipFmt || fmt)(totals[i])]] : [[series[0].name, (o.tipFmt || fmt)(totals[i]), series[0].color]];
    hits += `<rect class="hit" x="${L + band * i}" y="${T}" width="${band}" height="${ph}" ${tipAttr(c, rows)}/>`;
  });
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.label || 'Column chart')}">${g}${bars}${lbl}${hits}</svg>`;
}
function lineChart(cats, vals, o = {}) {
  const f = frame(o), { W, H, L, R, T, B, pw, ph } = f, fmt = o.fmt || kfmt, n = cats.length, color = o.color || CC.blue;
  const { top, step } = niceScale(Math.max(...vals, 1)), band = pw / n, skip = band < 30 ? 2 : 1, y = v => T + ph - v / top * ph, X = i => L + band * i + band / 2;
  let g = '', lbl = '', hits = '';
  for (let v = 0; v <= top + 1e-9; v += step) g += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="gl"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${fmt(v)}</text>`;
  const pts = vals.map((v, i) => `${X(i)} ${y(v)}`), line = 'M' + pts.join('L'), area = `${line}L${X(n - 1)} ${y(0)}L${X(0)} ${y(0)}Z`;
  cats.forEach((c, i) => { if (i % skip === 0) lbl += `<text x="${X(i)}" y="${H - 8}" text-anchor="middle">${esc(c)}</text>`; hits += `<rect class="hit" x="${L + band * i}" y="${T}" width="${band}" height="${ph}" ${tipAttr(c, [[o.name || 'Value', (o.tipFmt || fmt)(vals[i]), color]])}/>`; });
  const lx = X(n - 1), ly = y(vals[n - 1]);
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.label || 'Line chart')}">${g}<path d="${area}" fill="${color}" opacity=".10"/><path d="${line}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>
  <circle cx="${lx}" cy="${ly}" r="5" fill="${color}" stroke="#fff" stroke-width="2"/><text x="${lx}" y="${ly - 10}" text-anchor="end" class="vl">${fmt(vals[n - 1])}</text>${lbl}${hits}</svg>`;
}
function hbars(items, o = {}) {
  const max = Math.max(...items.map(i => i.value), 1), fmt = o.fmt || (v => money(v));
  return `<div class="hb">${items.map(i => `<div class="hb-row" ${tipAttr(i.label, [[o.name || 'Value', fmt(i.value), i.color || o.color || CC.blue], ...(i.extra || [])])}><span class="hb-l" title="${esc(i.label)}">${esc(i.label)}</span>
  <span class="hb-t"><i style="width:${Math.max(1.5, i.value / max * 78)}%;background:${i.color || o.color || CC.blue}"></i><b>${esc(fmt(i.value))}</b></span></div>`).join('') || '<div class="empty">No data in this period.</div>'}</div>`;
}
function spark(vals, color = CC.blue) {
  const W = 110, H = 30, mx = Math.max(...vals, 1), mn = Math.min(...vals, 0), X = i => 4 + i * (W - 8) / Math.max(1, vals.length - 1), Y = v => H - 5 - (v - mn) / ((mx - mn) || 1) * (H - 10);
  return `<svg class="spark" viewBox="0 0 ${W} ${H}" aria-hidden="true"><path d="M${vals.map((v, i) => X(i) + ' ' + Y(v)).join('L')}" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${X(vals.length - 1)}" cy="${Y(vals[vals.length - 1])}" r="3.5" fill="${color}" stroke="#fff" stroke-width="2"/></svg>`;
}
const legend = items => `<div class="lg">${items.map(i => `<span><i style="background:${i[1]}"></i>${esc(i[0])}</span>`).join('')}</div>`;
const tbl = (h, rows) => `<div class="tablewrap"><table><tr>${h.map((x, i) => `<th class="${i ? 'right' : ''}">${esc(x)}</th>`).join('')}</tr>${rows.map(r => `<tr>${r.map((c, i) => `<td class="${i ? 'right' : ''}">${esc(c)}</td>`).join('')}</tr>`).join('')}</table></div>`;
function ccard(title, sub, body, table, leg = '', cls = '') {
  return `<div class="card chart ${cls}"><div class="ch-h"><div><h2>${esc(title)}</h2><span class="mut">${esc(sub)}</span></div>${table ? '<button class="btn sm sec" data-act="rtoggle" aria-pressed="false">Table</button>' : ''}</div>${leg}<div class="ch-b">${body}</div>${table ? `<div class="ch-t hide">${table}</div>` : ''}</div>`;
}
ACT.rtoggle = el => { const c = el.closest('.chart'), t = $('.ch-t', c), b = $('.ch-b', c), on = t.classList.toggle('hide'); b.classList.toggle('hide', !on); el.textContent = on ? 'Table' : 'Chart'; el.setAttribute('aria-pressed', String(!on)); };
/* tooltip */
(function () {
  const tip = document.createElement('div'); tip.id = 'tip'; document.addEventListener('DOMContentLoaded', () => document.body.appendChild(tip)); if (document.body) document.body.appendChild(tip);
  const show = (t, e) => { tip.innerHTML = t.dataset.tip; tip.style.display = 'block'; let x = e.clientX + 14, y = e.clientY + 14; const r = tip.getBoundingClientRect(); if (x + r.width > innerWidth - 8) x = Math.max(8, e.clientX - r.width - 14); if (y + r.height > innerHeight - 8) y = e.clientY - r.height - 14; tip.style.left = x + 'px'; tip.style.top = y + 'px'; };
  document.addEventListener('mousemove', e => { const t = e.target.closest && e.target.closest('[data-tip]'); if (t) show(t, e); else tip.style.display = 'none'; });
  document.addEventListener('click', e => { const t = e.target.closest && e.target.closest('[data-tip]'); if (t) show(t, e); else tip.style.display = 'none'; });
  window.addEventListener('scroll', () => tip.style.display = 'none', { passive: true });
})();

/* ========= analytics ========= */
const jobCat = j => j.cat || (j.defects && j.defects[0] && j.defects[0].cat) || 'Other';
function repCalc(M) {
  const now = new Date(), buckets = [];
  for (let i = M - 1; i >= 0; i--) { const d = new Date(now.getFullYear(), now.getMonth() - i, 1); buckets.push({ key: d.getFullYear() + '-' + pad(d.getMonth() + 1), label: d.toLocaleString('en-GB', { month: 'short' }) + (M > 6 ? " '" + String(d.getFullYear()).slice(2) : ''), parts: 0, labour: 0, net: 0, jobs: 0, cost: 0, pTot: 0, days: 0 }); }
  buckets[buckets.length - 1].label += '*'; const start = buckets[0].key + '-01', rows = [];
  DB.bills.filter(b => b.type === 'BILL' && b.status === 'Final' && b.date >= start).forEach(b => {
    const j = job(b.jobId); if (!j) return; const s = b.snap, bk = buckets.find(x => x.key === b.date.slice(0, 7)); if (!bk) return;
    const cost = s.parts.reduce((a, p) => a + p.cost * p.qty, 0), days = Math.max(0, Math.round((new Date(b.date + 'T00:00:00') - new Date(j.createdAt.slice(0, 10) + 'T00:00:00')) / 864e5));
    bk.parts += s.partsTotal; bk.labour += s.labourTotal; bk.net += s.taxable; bk.jobs++; bk.cost += cost; bk.pTot += s.partsTotal; bk.days += days;
    rows.push({ b, j, s, cost, days, cat: jobCat(j), m: bk.key });
  });
  return { buckets, rows };
}
const sum = (a, f) => a.reduce((x, y) => x + f(y), 0);
const pct = (a, b) => b ? Math.round(a / b * 1000) / 10 : 0;

function viewReports(el, tab) {
  if (!has('reports.view')) return denied(el); tab = tab || 'overview';
  const M = +(sessionStorage.getItem('rep_m') || 6), { buckets, rows } = repCalc(M), cur = DB.company.currency, L = buckets.map(b => b.label);
  const net = sum(rows, r => r.s.taxable), jobs = rows.length, avg = jobs ? net / jobs : 0, pTot = sum(rows, r => r.s.partsTotal), pCost = sum(rows, r => r.cost);
  const full = buckets.slice(0, -1), FL = L.slice(0, -1), margin = pct(pTot - pCost, pTot), turn = jobs ? sum(rows, r => r.days) / jobs : 0;
  const unpaid = DB.bills.filter(b => b.type === 'BILL' && b.status === 'Final' && b.payment.status !== 'Paid'), outst = sum(unpaid, b => b.snap.grand);
  const kpi = (label, val, sub, sp, cls = '') => `<div class="kpi ${cls}"><span>${label}</span><b>${val}</b><small class="mut">${sub}</small>${sp || ''}</div>`;
  let body = '';
  if (tab === 'overview') {
    const cats = ['Air Conditioning', 'Electronics'].map(c => { const r = rows.filter(x => x.cat === c); return { label: c, value: sum(r, x => x.s.taxable), extra: [['Jobs billed', String(r.length)]] }; });
    const pipe = STATUS.slice(0, 7).map((s, i) => ({ label: s, value: DB.jobs.filter(j => j.status === s).length, color: SEQ[i] }));
    const tech = DB.staff.map(s => ({ label: s.name, value: sum(rows, r => sum(r.j.labour.filter(l => l.staffId === s.id), l => l.hours)) })).filter(x => x.value > 0).sort((a, b) => b.value - a.value);
    const ser = [{ name: 'Labour', color: CC.blue, vals: buckets.map(b => b.labour) }, { name: 'Parts', color: CC.orange, vals: buckets.map(b => b.parts) }];
    body = `<div class="kpis6">${kpi('Net sales (ex-VAT)', kfmt(net), cur, spark(full.map(b => b.net)))}${kpi('Jobs billed', jobs, 'in period', spark(full.map(b => b.jobs)))}
    ${kpi('Average job value', kfmt(avg), cur, spark(full.map(b => b.jobs ? b.net / b.jobs : 0)))}${kpi('Parts margin', margin + '%', 'on parts sold', spark(full.map(b => b.pTot ? (b.pTot - b.cost) / b.pTot * 100 : 0)))}
    ${kpi('Avg turnaround', turn.toFixed(1) + ' d', 'drop-off to bill', spark(full.map(b => b.jobs ? b.days / b.jobs : 0)))}${kpi('Outstanding', kfmt(outst), unpaid.length + ' unpaid bill(s)', '', outst ? 'warn' : 'ok')}</div>
    <div class="rg">${ccard('Sales by month', `Parts & labour billed, before discount and VAT (${cur}) · * month to date`, colChart(L, ser, { label: 'Sales by month' }), tbl(['Month', 'Labour', 'Parts', 'Jobs'], buckets.map(b => [b.label, money(b.labour), money(b.parts), b.jobs])), legend([['Labour', CC.blue], ['Parts', CC.orange]]))}
    ${ccard('Sales by service type', `Net sales, ${M} months (${cur})`, hbars(cats, { name: 'Net sales', color: CC.blue, fmt: v => kfmt(v) }), tbl(['Service', 'Net sales', 'Jobs'], cats.map(c => [c.label, money(c.value), c.extra[0][1]])))}
    ${ccard('Workshop pipeline now', 'Active job cards by stage', hbars(pipe, { name: 'Jobs', fmt: v => String(v) }), tbl(['Stage', 'Jobs'], pipe.map(p => [p.label, p.value])))}
    ${ccard('Technician workload', `Labour hours billed, ${M} months`, hbars(tech, { name: 'Hours', color: CC.blue, fmt: v => v.toFixed(1) + ' h' }), tbl(['Staff', 'Hours'], tech.map(t => [t.label, t.value.toFixed(1)])))}</div>`;
  }
  if (tab === 'revenue') {
    const top = {}, cl = {}; rows.forEach(r => { r.s.parts.forEach(p => { top[p.name] = (top[p.name] || 0) + p.total; }); const c = cli(r.j.clientId).name || '—'; cl[c] = (cl[c] || 0) + r.s.taxable; });
    const tp = Object.entries(top).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([label, value]) => ({ label, value })), tc = Object.entries(cl).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([label, value]) => ({ label, value }));
    const paidAmt = sum(rows.filter(r => r.b.payment.status === 'Paid'), r => r.s.grand), allAmt = sum(rows, r => r.s.grand);
    body = `<div class="kpis6">${kpi('Billed (incl. VAT)', kfmt(allAmt), cur)}${kpi('Collected', kfmt(paidAmt), pct(paidAmt, allAmt) + '% of billed', '', 'ok')}${kpi('Outstanding', kfmt(outst), unpaid.length + ' unpaid bill(s)', '', outst ? 'warn' : 'ok')}
    ${kpi('Discounts given', kfmt(sum(rows, r => r.s.discount)), pct(sum(rows, r => r.s.discount), sum(rows, r => r.s.sub)) + '% of sales')}${kpi('VAT charged', kfmt(sum(rows, r => r.s.vat)), cur)}${kpi('Parts margin', margin + '%', kfmt(pTot - pCost) + ' ' + cur)}</div>
    <div class="rg">${ccard('Net sales trend', `Completed months, ex-VAT (${cur})`, lineChart(FL, full.map(b => b.net), { name: 'Net sales', label: 'Net sales trend' }), tbl(['Month', 'Net sales'], buckets.map(b => [b.label, money(b.net)])))}
    ${ccard('Average job value', `Completed months, net sales ÷ jobs billed (${cur})`, lineChart(FL, full.map(b => b.jobs ? Math.round(b.net / b.jobs) : 0), { name: 'Avg job value', color: CC.orange, label: 'Average job value' }), tbl(['Month', 'Avg job value'], buckets.map(b => [b.label, money(b.jobs ? b.net / b.jobs : 0)])))}
    ${ccard('Top parts by sales', `Billed value, ${M} months (${cur})`, hbars(tp, { name: 'Sales', fmt: v => kfmt(v) }), tbl(['Part', 'Sales'], tp.map(t => [t.label, money(t.value)])))}
    ${ccard('Top clients', `Net sales, ${M} months (${cur})`, hbars(tc, { name: 'Net sales', color: CC.blue, fmt: v => kfmt(v) }), tbl(['Client', 'Net sales'], tc.map(t => [t.label, money(t.value)])))}</div>
    <div class="card"><h2>Outstanding receivables</h2>${unpaid.length ? `<div class="tablewrap"><table><tr><th>Bill</th><th>Client</th><th>Plate</th><th>Date</th><th>Age</th><th class="right">Amount</th><th></th></tr>${unpaid.sort((a, b) => a.date.localeCompare(b.date)).map(b => { const j = job(b.jobId), age = -daysTo(b.date); return `<tr><td><b>${esc(b.no)}</b></td><td>${esc(cli(j.clientId).name)}</td><td>${esc(veh(j.vehicleId).plate)}</td><td>${fmtD(b.date)}</td><td><span class="pill ${age > 30 ? 'bad' : age > 7 ? 'warn' : ''}">${age} days</span></td><td class="right">${money(b.snap.grand)}</td><td><button class="btn sm sec" data-act="viewDoc" data-id="${b.id}">View</button></td></tr>`; }).join('')}</table></div>` : '<div class="empty">All bills are paid. 🎉</div>'}</div>`;
  }
  if (tab === 'workshop') {
    const buck = [0, 1, 2, 3, 4, 5].map(d => ({ d, n: rows.filter(r => d === 5 ? r.days >= 5 : r.days === d).length })), wk = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d, i) => ({ d, n: rows.filter(r => (new Date(r.j.createdAt).getDay() + 6) % 7 === i).length }));
    const df = {}; rows.forEach(r => r.j.defects.forEach(d => { const k = d.desc.split(' – ')[0]; df[k] = (df[k] || 0) + 1; }));
    const td = Object.entries(df).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([label, value]) => ({ label, value }));
    const st = DB.staff.filter(s => s.rate > 0).map(s => { const ls = rows.map(r => r.j.labour.filter(l => l.staffId === s.id)); return { s, jobs: ls.filter(x => x.length).length, hrs: sum(ls, a => sum(a, l => l.hours)), rev: sum(ls, a => sum(a, l => l.hours * l.rate)) }; });
    const fast = rows.filter(r => r.days <= 1).length;
    body = `<div class="kpis6">${kpi('Jobs completed', jobs, 'in period')}${kpi('Avg turnaround', turn.toFixed(1) + ' d', 'drop-off to bill')}${kpi('Same / next-day', pct(fast, jobs) + '%', fast + ' jobs', '', 'ok')}${kpi('Active now', DB.jobs.filter(j => !['Released'].includes(j.status)).length, 'job cards')}</div>
    <div class="rg">${ccard('Turnaround time', 'Jobs by days from drop-off to billing', colChart(buck.map(b => b.d === 5 ? '5+ d' : b.d + ' d'), [{ name: 'Jobs', color: CC.blue, vals: buck.map(b => b.n) }], { fmt: v => String(Math.round(v)), label: 'Turnaround time' }), tbl(['Days', 'Jobs'], buck.map(b => [b.d === 5 ? '5+' : b.d, b.n])))}
    ${ccard('Busiest days', 'Jobs received by weekday', colChart(wk.map(w => w.d), [{ name: 'Jobs', color: CC.blue, vals: wk.map(w => w.n) }], { fmt: v => String(Math.round(v)), label: 'Jobs by weekday' }), tbl(['Day', 'Jobs'], wk.map(w => [w.d, w.n])))}
    ${ccard('Most common defects', `Defect lines repaired, ${M} months`, hbars(td, { name: 'Occurrences', fmt: v => String(v) }), tbl(['Defect', 'Count'], td.map(t => [t.label, t.value])))}
    <div class="card chart"><div class="ch-h"><div><h2>Staff productivity</h2><span class="mut">Labour billed per person, ${M} months</span></div></div><div class="tablewrap"><table><tr><th>Staff</th><th>Role</th><th class="right">Jobs</th><th class="right">Hours</th><th class="right">Labour billed (${cur})</th></tr>
    ${st.map(x => `<tr><td><b>${esc(x.s.name)}</b></td><td>${esc(x.s.role)}</td><td class="right">${x.jobs}</td><td class="right">${x.hrs.toFixed(1)}</td><td class="right">${money(x.rev)}</td></tr>`).join('')}</table></div></div></div>`;
  }
  if (tab === 'inventory') {
    const grp = { 'A/C parts': /-AC-/, 'Electrical parts': /-EL-/ }, val = p => p.qty * p.cost, tv = sum(DB.parts, val);
    const gv = Object.entries(grp).map(([label, re]) => ({ label, value: sum(DB.parts.filter(p => re.test(p.barcode)), val) }));
    const use = {}; rows.forEach(r => r.s.parts.forEach(p => { use[p.name] = (use[p.name] || 0) + p.qty; }));
    const fm = Object.entries(use).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([label, value]) => ({ label, value }));
    const low = DB.parts.filter(p => p.qty <= 1).sort((a, b) => a.qty - b.qty), exp = DB.parts.filter(p => p.expiry && daysTo(p.expiry) <= 30);
    const dep = sum(DB.tools, t => t.life ? t.cost / t.life : 0), soon = sum(DB.tools.filter(t => t.renewalDate && daysTo(t.renewalDate) <= 90), t => t.renewalCost) + sum(DB.tools.filter(t => daysTo(t.serviceDate) <= 90), t => t.serviceCost);
    body = `<div class="kpis6">${kpi('Stock value (at cost)', kfmt(tv), cur)}${kpi('Part lines', DB.parts.length, 'in master data')}${kpi('Low / out of stock', low.length, 'qty 1 or less', '', low.length ? 'warn' : 'ok')}${kpi('Expiring ≤ 30 days', exp.length, 'part lines', '', exp.length ? 'bad' : 'ok')}
    ${kpi('Tool depreciation', kfmt(dep), cur + ' per year')}${kpi('Tool costs next 90 d', kfmt(soon), 'renewals + services', '', soon ? 'warn' : '')}</div>
    <div class="rg">${ccard('Stock value by category', `At cost (${cur})`, hbars(gv, { name: 'Stock value', fmt: v => kfmt(v) }), tbl(['Category', 'Value'], gv.map(g => [g.label, money(g.value)])))}
    ${ccard('Fastest-moving parts', `Units billed, ${M} months`, hbars(fm, { name: 'Units', fmt: v => String(v) }), tbl(['Part', 'Units'], fm.map(f => [f.label, f.value])))}</div>
    <div class="card"><h2>Reorder list</h2>${low.length ? `<div class="tablewrap"><table><tr><th>Barcode</th><th>Part</th><th>Rack</th><th class="right">In stock</th><th class="right">Cost</th></tr>${low.map(p => `<tr><td>${esc(p.barcode)}</td><td>${esc(p.name)}</td><td>${esc(p.rack)}</td><td class="right">${p.qty <= 0 ? '<span class="pill bad">Out</span>' : '<span class="pill warn">' + p.qty + '</span>'}</td><td class="right">${money(p.cost)}</td></tr>`).join('')}</table></div>` : '<div class="empty">Nothing to reorder.</div>'}</div>`;
  }
  el.innerHTML = `<div class="head"><div><h1>Reports &amp; Analytics</h1><span class="mut">Live from your job cards, bills and stock</span></div>
  <div class="row"><div class="chips" style="margin:0">${[3, 6, 12].map(m => `<a class="chip ${m === M ? 'on' : ''}" data-act="repRange" data-m="${m}">${m} months</a>`).join('')}</div>
  <button class="btn sec sm" data-act="repCsv">⬇ CSV</button><button class="btn sec sm" data-act="repPrint">🖨 Print</button></div></div>
  ${tabsHtml('reports', [['overview', 'Overview'], ['revenue', 'Revenue'], ['workshop', 'Workshop'], ['inventory', 'Inventory']], tab)}<div id="rep">${body}</div>`;
}
ACT.repRange = el => { sessionStorage.setItem('rep_m', el.dataset.m); refresh(); };
ACT.repPrint = () => printHTML(`<div class="doc"><h1 style="color:#2f5fd0">${esc(DB.company.name)} – Report</h1><p>${fmtD(today())}</p>${$('#rep').innerHTML}</div>`);
ACT.repCsv = () => {
  const { rows } = repCalc(+(sessionStorage.getItem('rep_m') || 6)), q = v => '"' + String(v).replace(/"/g, '""') + '"';
  const out = [['Bill no', 'Date', 'Job no', 'Plate', 'Client', 'Service', 'Parts', 'Labour', 'Discount', 'VAT', 'Total', 'Payment'].join(',')].concat(rows.map(r => [r.b.no, r.b.date, r.j.no, veh(r.j.vehicleId).plate, cli(r.j.clientId).name, r.cat, r.s.partsTotal, r.s.labourTotal, r.s.discount, r.s.vat, r.s.grand, r.b.payment.status].map(q).join(',')));
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([out.join('\n')], { type: 'text/csv' })); a.download = 'arrow-auto-sales-' + today() + '.csv'; a.click();
};
