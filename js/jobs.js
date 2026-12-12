'use strict';
const ACT = {}, CHG = {};
const go = p => { location.hash = p; };

/* ========= dashboard ========= */
function getAlerts() {
  const a = [], add = (date, text, href, cat) => { const n = daysTo(date); if (n != null && n <= 30) a.push({ n, date, text, href, cat }); };
  if (has('jobs.view')) DB.jobs.filter(j => j.status !== 'Released').forEach(j => {
    const p = veh(j.vehicleId).plate;
    add(j.checklist.licenceExp, `Revenue licence – ${p}`, '#/job/' + j.id + '/checklist', 'Vehicle documents');
    add(j.checklist.insuranceExp, `Insurance – ${p}`, '#/job/' + j.id + '/checklist', 'Vehicle documents');
    if (!['Ready', 'Invoiced'].includes(j.status) && j.promised && daysTo(j.promised) < 0 && j.status !== 'Draft') add(j.promised, `Promised delivery missed – ${p}`, '#/job/' + j.id, 'Deliveries');
  });
  if (has('inventory.view')) DB.parts.forEach(p => add(p.expiry, `Part expiry – ${p.name}`, '#/inventory/stock', 'Parts'));
  if (has('tools.view')) DB.tools.forEach(t => { add(t.renewalDate, `Renewal due – ${t.name}`, '#/tools', 'Tools & software'); add(t.serviceDate, `Service due – ${t.name}`, '#/tools', 'Tools & software'); });
  return a.sort((x, y) => x.n - y.n);
}
function viewDashboard(el) {
  const act = DB.jobs.filter(j => j.status !== 'Released'), al = getAlerts();
  const cnt = s => DB.jobs.filter(j => j.status === s).length;
  el.innerHTML = `<div class="head"><div><h1>Jobs Board</h1><span class="mut">Welcome, ${esc(curUser().name)} – ${fmtD(today())}</span></div>
  ${has('jobs.create') ? '<a class="btn" href="#/job/new">+ New Job Card</a>' : ''}</div>
  <div class="kpis"><div class="kpi"><b>${act.length}</b><span>Active jobs</span></div><div class="kpi warn"><b>${cnt('In Progress')}</b><span>In progress</span></div>
  <div class="kpi"><b>${cnt('QC') + cnt('Ready')}</b><span>QC / ready</span></div><div class="kpi ok"><b>${cnt('Invoiced')}</b><span>Awaiting release</span></div>
  <a class="kpi ${al.length ? 'bad' : 'ok'}" href="#/alerts" style="text-decoration:none;color:inherit"><b>${al.length}</b><span>Alerts (30 days) →</span></a></div>
  <div class="board">${STATUS.filter(s => s !== 'Released').map(s => `<div class="col"><h4>${s}<span>${cnt(s)}</span></h4>${DB.jobs.filter(j => j.status === s).map(j => {
    const v = veh(j.vehicleId), late = j.promised && daysTo(j.promised) < 0;
    return `<a class="jc" href="#/job/${j.id}"><b>${esc(v.plate)}</b><small>${esc(v.make)} ${esc(v.model)}</small><small>${esc(j.no)} · ${esc(staff(j.mechanicId).name || 'Unassigned')}</small>
    ${j.promised ? `<small style="color:${late ? 'var(--bad)' : 'inherit'}">Due ${fmtD(j.promised)}</small>` : ''}</a>`;
  }).join('') || '<small class="mut" style="padding:6px">—</small>'}</div>`).join('')}</div>
  `;
}

/* ========= alerts page ========= */
function viewAlerts(el, f) {
  f = f || 'all'; const all = getAlerts(), over = all.filter(a => a.n < 0), soon = all.filter(a => a.n >= 0);
  const list = f === 'overdue' ? over : f === 'soon' ? soon : all, cats = [...new Set(list.map(a => a.cat))];
  el.innerHTML = `<div class="head"><div><h1>Alerts</h1><span class="mut">Everything overdue or due within 30 days</span></div></div>
  <div class="kpis"><div class="kpi ${over.length ? 'bad' : 'ok'}"><b>${over.length}</b><span>Overdue</span></div><div class="kpi warn"><b>${soon.length}</b><span>Due within 30 days</span></div></div>
  <div class="card">${tabsHtml('alerts', [['all', 'All (' + all.length + ')'], ['overdue', 'Overdue (' + over.length + ')'], ['soon', 'Due soon (' + soon.length + ')']], f)}
  ${cats.map(c => `<h3>${esc(c)}</h3>${list.filter(a => a.cat === c).map(x => `<div class="alert"><a href="${x.href}" style="flex:1">${esc(x.text)}</a>${expBadge(x.date)}</div>`).join('')}`).join('') || '<p class="mut">No alerts – all good.</p>'}</div>`;
}

/* ========= job list ========= */
function viewJobs(el) {
  const st = sessionStorage.getItem('jf_s') || '', q = (sessionStorage.getItem('jf_q') || '').toUpperCase();
  const rows = DB.jobs.filter(j => (!st || j.status === st) && (!q || (veh(j.vehicleId).plate + j.no + cli(j.clientId).name).toUpperCase().includes(q))).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  el.innerHTML = `<div class="head"><h1>Job Cards</h1>${has('jobs.create') ? '<a class="btn" href="#/job/new">+ New Job Card</a>' : ''}</div>
  <div class="card"><div class="row" style="margin-bottom:10px"><input id="jq" placeholder="Search plate / job no / client" value="${esc(q)}" style="max-width:300px">
  </div><div class="chips"><a class="chip ${st ? '' : 'on'}" data-act="jfilter" data-s="">All <b>${DB.jobs.length}</b></a>${STATUS.filter(x => DB.jobs.some(j => j.status === x)).map(x => `<a class="chip ${st === x ? 'on' : ''}" data-act="jfilter" data-s="${x}">${x} <b>${DB.jobs.filter(j => j.status === x).length}</b></a>`).join('')}</div>
  <div class="tablewrap"><table><tr><th>Job</th><th>Plate</th><th>Vehicle</th><th>Client</th><th>Mechanic</th><th>Due</th><th>Status</th></tr>
  ${rows.map(j => { const v = veh(j.vehicleId); return `<tr class="click" onclick="go('#/job/${j.id}')"><td>${esc(j.no)}</td><td><b>${esc(v.plate)}</b></td><td>${esc(v.make)} ${esc(v.model)}</td><td>${esc(cli(j.clientId).name)}</td><td>${esc(staff(j.mechanicId).name || '—')}</td><td>${fmtD(j.promised)}</td><td>${pill(j.status)}</td></tr>`; }).join('') || `<tr><td colspan="7"><div class="empty">No jobs match.${has('jobs.create') ? ' <a href="#/job/new">Create a job card</a>' : ''}</div></td></tr>`}</table></div></div>`;
  $('#jq').oninput = e => { sessionStorage.setItem('jf_q', e.target.value); clearTimeout(window._jt); window._jt = setTimeout(() => { viewJobs(el); const i = $('#jq'); i.focus(); i.setSelectionRange(99, 99); }, 250); };
}

ACT.jfilter = el => { sessionStorage.setItem('jf_s', el.dataset.s); viewJobs($('#view')); };

/* ========= new job ========= */
let NJ = null;
function viewNewJob(el, plate) {
  if (!has('jobs.create')) return el.innerHTML = '<div class="card">You do not have permission to create job cards.</div>';
  if (!NJ || plate) NJ = { v: { plate: (plate || '').toUpperCase(), make: '', model: '', year: new Date().getFullYear(), engine: '' }, c: { name: '', mobile: '', email: '', address: '' }, j: { cluster: 0, complaint: '', repairTime: 0, promised: ymd(3), mechanicId: '', advisorId: (curUser().staffId || 's4') } };
  const { v, c, j } = NJ, mech = DB.staff.map(s => [s.id, s.name]);
  el.innerHTML = `<div class="head"><div><h1>New Job Card</h1><span class="mut">Start with the plate number – known vehicles fill in automatically.</span></div></div>
  <div class="card"><h2>Vehicle</h2><div class="grid">${F('v', v, 'plate', 'Vehicle plate no *', { ph: 'CAA-1234' })}${F('v', v, 'make', 'Make *')}${F('v', v, 'model', 'Model *')}${F('v', v, 'year', 'Manufacturing year', { type: 'number' })}${F('v', v, 'engine', 'Engine')}${F('j', j, 'cluster', 'Cluster reading (km)', { type: 'number' })}</div>
  <h2 style="margin-top:18px">Owner</h2><div class="grid">${F('c', c, 'name', 'Owner name *')}${F('c', c, 'mobile', 'Mobile no *')}${F('c', c, 'email', 'Email', { type: 'email' })}${F('c', c, 'address', 'Address')}</div>
  <h2 style="margin-top:18px">Job</h2><div class="grid">${F('j', j, 'complaint', 'Customer complaint', { type: 'textarea', cls: 'wide' })}${F('j', j, 'repairTime', 'Estimated repair time (hours)', { type: 'number', step: '0.5' })}${F('j', j, 'promised', 'Promised delivery date', { type: 'date' })}${F('j', j, 'mechanicId', 'Mechanic', { opts: [['', '— assign later —'], ...mech] })}${F('j', j, 'advisorId', 'Service advisor', { opts: mech })}</div>
  <div class="actions"><a class="btn sec" href="#/jobs">Cancel</a><button class="btn" data-act="createJob">Create job card</button></div></div>`;
  bind(el, NJ, (c2, k) => {
    if (c2 === 'v' && k === 'plate') {
      NJ.v.plate = NJ.v.plate.toUpperCase().trim(); const ev = DB.vehicles.find(x => x.plate === NJ.v.plate);
      if (ev) { const o = cli(ev.clientId); NJ.v = { plate: ev.plate, make: ev.make, model: ev.model, year: ev.year, engine: ev.engine }; NJ.c = { name: o.name, mobile: o.mobile, email: o.email, address: o.address }; NJ.j.cluster = ev.cluster; toast('Known vehicle – details loaded', 'ok'); }
      viewNewJob(el);
    }
  });
}
ACT.createJob = () => {
  const { v, c, j } = NJ; v.plate = v.plate.toUpperCase().trim();
  if (!v.plate || !v.make || !v.model || !c.name || !c.mobile) return toast('Plate, make, model, owner name and mobile are required', 'err');
  let ve = DB.vehicles.find(x => x.plate === v.plate), cl;
  if (ve) { cl = cli(ve.clientId); } else { cl = DB.clients.find(x => x.mobile === c.mobile); if (!cl) { cl = { id: uid() }; DB.clients.push(cl); } ve = { id: uid(), clientId: cl.id }; DB.vehicles.push(ve); }
  Object.assign(cl, c); Object.assign(ve, v, { clientId: cl.id, cluster: j.cluster });
  const nj = newJob(ve.id, cl.id, Object.assign({}, j)); logJob(nj, 'Job card created'); save(); NJ = null; toast('Job card ' + nj.no + ' created', 'ok'); go('#/job/' + nj.id);
};

/* ========= job card ========= */
const TABS = [['details', 'Details'], ['photos', 'Photos'], ['checklist', 'Checklist'], ['defects', 'Defects'], ['parts', 'Parts'], ['labour', 'Labour'], ['approval', 'Approval & Notify'], ['billing', 'Billing'], ['release', 'Release']];
function viewJob(el, id, tab) {
  const j = job(id); if (!j) return el.innerHTML = '<div class="card">Job card not found. <a href="#/jobs">Back to jobs</a></div>';
  if (!has('jobs.view')) return el.innerHTML = '<div class="card">No permission.</div>';
  tab = tab || 'details'; const v = veh(j.vehicleId), c = cli(j.clientId), idx = STATUS.indexOf(j.status);
  const ctx = { v, c, j, b: j.billing, k: j.checklist };
  el.innerHTML = `<a class="back" href="#/jobs">← Job cards</a><div class="head"><div><span class="plate">${esc(v.plate)}</span> &nbsp;<b style="font-size:17px">${esc(v.make)} ${esc(v.model)}</b> <span class="mut">${esc(v.year)}</span>
  <div class="mut" style="margin-top:6px">${esc(j.no)} · ${esc(c.name)} · ${esc(c.mobile)} · Due ${fmtD(j.promised)}</div></div><div class="row">${pill(j.status)}${stepButtons(j)}</div></div>
  <div class="steps">${STATUS.map((s, i) => `<div class="${i < idx ? 'done' : i === idx ? 'now' : ''}">${s}</div>`).join('')}</div>${nextHint(j)}
  <div class="card"><div class="tabs">${TABS.map(([k, l]) => `<a href="#/job/${j.id}/${k}" class="${k === tab ? 'on' : ''}">${l}</a>`).join('')}</div><div id="tabbody"></div></div>`;
  const tb = $('#tabbody'); tb.innerHTML = (JT[tab] || JT.details)(j, ctx); bind(tb, ctx, (cc, k) => { if (cc === 'b' || (cc === 'k')) refresh(); });
  if (JT_AFTER[tab]) JT_AFTER[tab](j, tb);
}
function nextHint(j) {
  const ck = (ok, t) => `<li class="${ok ? 'ok' : ''}">${ok ? '✓' : '○'} ${t}</li>`, to = t => `<li>→ ${t}</li>`;
  const ph = PHOTO_SLOTS.filter(([k]) => j.photos[k]).length, od = j.defects.filter(d => d.state === 'Open').length;
  const bill = DB.bills.find(b => b.jobId === j.id && b.type === 'BILL' && b.status === 'Final');
  const H = {
    'Draft': ['Before the job can be approved', [ck(!!j.mechanicId, 'Assign a mechanic <small>(Details)</small>'), ck(!!j.promised, 'Set the promised delivery date <small>(Details)</small>'), ck(j.defects.length > 0, 'Add at least one defect <small>(Defects)</small>')]],
    'Open': ['Before maintenance can start', [ck(ph === 7, `Take all 7 photos (${ph}/7) <small>(Photos)</small>`), ck(j.notified.length > 0, 'Let the client know <small>(Approval & Notify)</small>')]],
    'In Progress': ['Before work can be marked complete', [ck(od === 0, od ? `${od} defect(s) still open – close or defer <small>(Defects)</small>` : 'All defects closed or deferred'), ck(j.parts.length + j.labour.length > 0, 'Record parts and labour used')]],
    'Awaiting Parts': ['On hold', [to('Resume work when the parts arrive')]],
    'QC': ['Waiting for quality check', [to('Advisor inspects the vehicle, then passes or sends it back')]],
    'Ready': ['Ready for billing', [to('Create the bill in the <b>Billing</b> tab')]],
    'Invoiced': ['Ready for release', [ck(!!bill && bill.payment.status === 'Paid', 'Payment received <small>(or approve without payment)</small>'), to('Issue the gate pass in the <b>Release</b> tab')]]
  }[j.status];
  return H ? `<div class="hint"><b>${H[0]}</b><ul>${H[1].join('')}</ul></div>` : '';
}
const locked = j => j.status === 'Released';
const canEdit = j => has('jobs.edit') && !locked(j);
const canFloor = j => has('floor.work') && !locked(j);
function stepButtons(j) {
  const b = (step, label, cls = '') => `<button class="btn ${cls}" data-act="step" data-id="${j.id}" data-step="${step}">${label}</button>`;
  let h = '';
  if (j.status === 'Draft' && has('jobs.approve')) h += b('approve', 'Approve & Open');
  if (j.status === 'Open' && has('floor.work')) h += b('start', 'Start Maintenance');
  if (j.status === 'In Progress' && has('floor.work')) h += b('hold', 'Awaiting Parts', 'warn') + b('complete', 'Mark Work Complete', 'ok');
  if (j.status === 'Awaiting Parts' && has('floor.work')) h += b('resume', 'Resume Work');
  if (j.status === 'QC' && has('qc.approve')) h += b('qcpass', 'Pass QC', 'ok') + b('qcback', 'Send back', 'bad');
  if (j.status === 'Ready' && has('billing.manage')) h += `<a class="btn" href="#/job/${j.id}/billing">Create bill →</a>`;
  if (j.status === 'Invoiced' && has('release.approve')) h += `<a class="btn" href="#/job/${j.id}/release">Release →</a>`;
  return h;
}
ACT.step = el => {
  const j = job(el.dataset.id), s = el.dataset.step, err = m => toast(m, 'err');
  if (s === 'approve') {
    if (!j.mechanicId) return err('Assign a mechanic first (Details tab)'); if (!j.promised) return err('Set the promised delivery date'); if (!j.defects.length) return err('Add at least one defect to be repaired');
    j.status = 'Open'; j.approved = { by: curUser().name, at: nowISO() }; logJob(j, 'Approved by advisor – job opened'); toast('Job approved. You can now notify the client.', 'ok'); go('#/job/' + j.id + '/approval');
  }
  if (s === 'start') { const miss = PHOTO_SLOTS.filter(([k]) => !j.photos[k]).map(x => x[1]); if (miss.length) return err('Photos still missing: ' + miss.join(', ')); j.status = 'In Progress'; logJob(j, 'Maintenance started'); }
  if (s === 'hold') { j.status = 'Awaiting Parts'; logJob(j, 'Waiting for spare parts'); }
  if (s === 'resume') { j.status = 'In Progress'; logJob(j, 'Work resumed'); }
  if (s === 'complete') {
    const open = j.defects.filter(d => d.state === 'Open').length; if (open) return err(`${open} defect line(s) still open – close them or mark "Deferred" (Defects tab)`);
    j.status = 'QC'; j.techDone = { by: curUser().name, at: nowISO() }; logJob(j, 'Work marked complete by technician'); toast('Sent to quality check', 'ok');
  }
  if (s === 'qcpass') { formModal('Pass quality check', [{ k: 'n', l: 'QC notes (optional)', t: 'textarea', wide: 1 }], {}, v => { j.status = 'Ready'; j.qc = { by: curUser().name, at: nowISO(), notes: v.n }; logJob(j, 'Quality check passed'); save(); toast('QC passed – ready for billing', 'ok'); refresh(); }); return; }
  if (s === 'qcback') { formModal('Send back to workshop', [{ k: 'n', l: 'What needs to be fixed?', t: 'textarea', req: 1, wide: 1 }], {}, v => { j.status = 'In Progress'; logJob(j, 'Failed QC – returned to workshop: ' + v.n); save(); refresh(); }); return; }
  save(); refresh();
};

const JT = {}, JT_AFTER = {};
/* --- details --- */
JT.details = (j, x) => { const ro = !canEdit(j), mech = DB.staff.map(s => [s.id, s.name]); return `<div class="grid">
  ${F('v', x.v, 'plate', 'Plate no', { ro: true })}${F('v', x.v, 'make', 'Make', { ro })}${F('v', x.v, 'model', 'Model', { ro })}${F('v', x.v, 'year', 'Manufacturing year', { type: 'number', ro })}${F('v', x.v, 'engine', 'Engine', { ro })}${F('j', j, 'cluster', 'Cluster reading (km)', { type: 'number', ro })}
  ${F('c', x.c, 'name', 'Owner name', { ro })}${F('c', x.c, 'mobile', 'Mobile no', { ro })}${F('c', x.c, 'email', 'Email', { ro })}${F('c', x.c, 'address', 'Address', { ro })}
  ${F('j', j, 'complaint', 'Customer complaint', { type: 'textarea', ro, cls: 'wide' })}${F('j', j, 'repairTime', 'Repair time (hours)', { type: 'number', step: '0.5', ro })}${F('j', j, 'promised', 'Promised delivery', { type: 'date', ro })}
  ${F('j', j, 'mechanicId', 'Mechanic', { opts: [['', '— unassigned —'], ...mech], ro })}${F('j', j, 'advisorId', 'Service advisor', { opts: mech, ro })}</div>
  <p class="mut">Ref no: <b>${esc(j.no)}</b> (printed on the windscreen tag) · Created ${fmtDT(j.createdAt)}</p>`; };
/* --- photos --- */
JT.photos = j => { const n = PHOTO_SLOTS.filter(([k]) => j.photos[k]).length, ro = !canFloor(j) && !canEdit(j);
  const slot = (k, l, src) => `<div class="slot ${src ? 'full' : ''}" ${ro ? '' : `data-act="photoPick" data-slot="${k}"`}>${src ? `<img src="${src}">` : `<span>📷<br>${l}</span>`}<em>${l}</em>${src && !ro ? `<button class="x" data-act="photoDel" data-slot="${k}" title="Remove">×</button>` : ''}</div>`;
  return `<p><b>${n}/7</b> required photos taken ${n === 7 ? '<span class="pill ok">complete</span>' : '<span class="pill warn">all 7 needed before Start Maintenance</span>'}</p>
  <div class="photos">${PHOTO_SLOTS.map(([k, l]) => slot(k, l, j.photos[k])).join('')}</div>
  <h3>Affected parts / areas &amp; extra photos</h3><div class="photos">${j.extras.map((p, i) => `<div class="slot full"><img src="${p}"><em>Extra ${i + 1}</em>${ro ? '' : `<button class="x" data-act="photoDel" data-slot="x${i}">×</button>`}</div>`).join('')}
  ${ro ? '' : `<div class="slot" data-act="photoPick" data-slot="extra"><span>＋<br>Add photo</span></div>`}</div>
  ${j.extras.length ? `<p><a class="btn sec" target="_blank" href="${waLink(cli(j.clientId).mobile, `Hello ${cli(j.clientId).name}, we have taken ${j.extras.length} photo(s) of the affected area on your ${veh(j.vehicleId).make} ${veh(j.vehicleId).model} (${veh(j.vehicleId).plate}). Job ${j.no}. – ${DB.company.name}`)}">Message client on WhatsApp</a> <span class="mut">(opens WhatsApp with a prefilled message; attach the photos from the phone gallery)</span></p>` : ''}`; };
function resizeImg(file, cb) {
  const fr = new FileReader(); fr.onload = () => { const im = new Image(); im.onload = () => { const s = Math.min(1, 560 / im.width), c = document.createElement('canvas'); c.width = im.width * s; c.height = im.height * s; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); cb(c.toDataURL('image/jpeg', .6)); }; im.src = fr.result; }; fr.readAsDataURL(file);
}
ACT.photoPick = el => {
  const j = job(curJobId()), slot = el.dataset.slot, inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.capture = 'environment';
  inp.onchange = () => { if (!inp.files[0]) return; resizeImg(inp.files[0], d => { if (slot === 'extra') j.extras.push(d); else j.photos[slot] = d; logJob(j, 'Photo added: ' + slot); save(); refresh(); }); }; inp.click();
};
ACT.photoDel = (el, e) => { e.stopPropagation(); const j = job(curJobId()), s = el.dataset.slot; if (s[0] === 'x') j.extras.splice(+s.slice(1), 1); else delete j.photos[s]; save(); refresh(); };
/* --- checklist --- */
JT.checklist = (j, x) => { const ro = !canEdit(j), k = j.checklist; return `<div class="grid">${F('k', k, 'scratches', 'Scratches present', { type: 'checkbox', ro })}${F('k', k, 'dents', 'Dents present', { type: 'checkbox', ro })}
  ${F('k', k, 'carpets', 'No. of carpets', { type: 'number', ro })}<div></div>${F('k', k, 'licenceExp', 'Revenue licence expiry', { type: 'date', ro })}${F('k', k, 'insuranceExp', 'Insurance expiry', { type: 'date', ro })}
  ${F('k', k, 'notes', 'Notes / existing damage', { type: 'textarea', ro, cls: 'wide' })}</div>
  <p>Licence: ${expBadge(k.licenceExp)} &nbsp; Insurance: ${expBadge(k.insuranceExp)}</p>`; };
/* --- defects --- */
JT.defects = j => {
  const ed = canEdit(j), fl = canFloor(j), cats = ['Air Conditioning', 'Electronics'];
  return `${ed ? `<div class="card" style="background:#f7f9fd"><div class="grid"><label class="f"><span>Category</span><select id="dcat" data-chg="defCat">${optHtml(cats)}</select></label>
  <label class="f"><span>Defect</span><select id="dsub">${subOpts(cats[0])}</select></label><label class="f"><span>Details (optional)</span><input id="dtxt"></label>
  <label class="f"><span>Severity</span><select id="dsev">${optHtml(['Low', 'Medium', 'High'], 'Medium')}</select></label><label class="f"><span>Est. hours</span><input id="dhrs" type="number" step="0.5" value="1"></label>
  <div style="align-self:end"><button class="btn" data-act="addDefect">Add defect</button></div></div></div>` : ''}
  <div class="tablewrap"><table><tr><th>Category</th><th>Defect</th><th>Severity</th><th class="right">Est. hrs</th><th>Status</th><th></th></tr>
  ${j.defects.map(d => `<tr><td>${esc(d.cat)}</td><td>${esc(d.desc)}</td><td>${esc(d.severity)}</td><td class="right">${d.hours}</td>
  <td>${fl ? `<select data-chg="defState" data-id="${d.id}" style="width:auto">${optHtml([['Open', 'Open'], ['Closed', 'Closed (repaired)'], ['Deferred', 'Deferred (client approved)']], d.state)}</select>` : esc(d.state)}</td>
  <td>${ed ? `<button class="btn sm bad" data-act="delDefect" data-id="${d.id}">✕</button>` : ''}</td></tr>`).join('') || '<tr><td colspan="6" class="mut">No defects recorded.</td></tr>'}</table></div>
  <p class="mut">Technician cannot mark work complete until every line is Closed or Deferred.</p>`;
};
const subOpts = cat => optHtml(DB.defectTypes.filter(d => d.cat === cat).map(d => d.name));
CHG.defCat = el => { $('#dsub').innerHTML = subOpts(el.value); };
CHG.defState = el => { const j = job(curJobId()); j.defects.find(d => d.id === el.dataset.id).state = el.value; logJob(j, 'Defect status → ' + el.value); save(); };
ACT.addDefect = () => { const j = job(curJobId()), t = $('#dtxt').value.trim(); j.defects.push({ id: uid(), cat: $('#dcat').value, desc: $('#dsub').value + (t ? ' – ' + t : ''), severity: $('#dsev').value, hours: parseFloat($('#dhrs').value) || 0, state: 'Open' }); save(); refresh(); };
ACT.delDefect = el => { const j = job(curJobId()); j.defects = j.defects.filter(d => d.id !== el.dataset.id); save(); refresh(); };
/* --- parts --- */
JT.parts = j => {
  const fl = canFloor(j) || canEdit(j), s = calc(j);
  return `${fl ? `<div class="row" style="margin-bottom:12px"><input id="scan" list="plist" placeholder="Scan / type part barcode or name" style="flex:1;min-width:220px" autocomplete="off"><input id="sqty" type="number" value="1" min="1" style="width:80px">
  <button class="btn" data-act="addPart">Allocate</button><button class="btn sec" data-act="scanPart">📷 Scan</button></div>
  <datalist id="plist">${DB.parts.map(p => `<option value="${esc(p.barcode)}">${esc(p.name)} (stock ${p.qty})</option>`).join('')}</datalist>` : ''}
  <div class="tablewrap"><table><tr><th>Barcode</th><th>Part</th><th class="right">Qty</th><th class="right">Cost</th><th class="right">Margin</th><th class="right">Unit price</th><th class="right">Total</th><th></th></tr>
  ${j.parts.map(p => { const u = r2(p.cost * (1 + p.margin / 100)); return `<tr style="${p.returned ? 'opacity:.55' : ''}"><td>${esc(p.barcode)}</td><td>${esc(p.name)}${p.returned ? ` <span class="pill bad">returned – ${esc(p.reason)}</span>` : ''}</td><td class="right">${p.qty}</td><td class="right">${money(p.cost)}</td><td class="right">${p.margin}%</td><td class="right">${money(u)}</td><td class="right">${money(u * p.qty)}</td>
  <td>${fl && !p.returned ? `<button class="btn sm sec" data-act="retPart" data-id="${p.id}">Return</button>` : ''}</td></tr>`; }).join('') || '<tr><td colspan="8" class="mut">No parts allocated yet.</td></tr>'}</table></div>
  <p class="right"><b>Parts total: ${lkr(s.partsTotal)}</b></p>`;
};
JT_AFTER.parts = (j, tb) => { const i = $('#scan', tb); if (i) i.addEventListener('keydown', e => { if (e.key === 'Enter') ACT.addPart(); }); };
function findPart(t) { t = t.trim().toLowerCase(); return DB.parts.find(p => p.barcode.toLowerCase() === t) || (DB.parts.filter(p => p.name.toLowerCase().includes(t)).length === 1 ? DB.parts.find(p => p.name.toLowerCase().includes(t)) : null); }
ACT.addPart = () => { const j = job(curJobId()), p = findPart($('#scan').value); if (!p) return toast('Part not found – scan the barcode or pick from the list', 'err'); if (addPart(j, p, parseInt($('#sqty').value) || 1)) { save(); refresh(); } };
ACT.scanPart = () => scanCamera(t => { $('#scan').value = t; ACT.addPart(); });
ACT.retPart = el => {
  const j = job(curJobId()), l = j.parts.find(p => p.id === el.dataset.id);
  const m = modal(`<h2>Return non-compliant part</h2><p>${esc(l.name)} × ${l.qty}</p><label class="f"><span>Reason</span><select id="rr">${optHtml(['Wrong part', 'Damaged', 'Not needed', 'Defective on arrival'])}</select></label><div class="actions"><button class="btn sec" data-act="closeModal">Cancel</button><button class="btn" id="rrok">Return to stock</button></div>`);
  $('#rrok', m).onclick = () => { returnPart(j, l, $('#rr').value); closeModal(); save(); refresh(); };
};
/* --- labour --- */
JT.labour = j => {
  const ed = canEdit(j) || canFloor(j), s = calc(j);
  return `${ed ? `<div class="row" style="margin-bottom:12px"><select id="lcode" data-chg="lcode" style="flex:2;min-width:230px">${DB.labour.map(l => `<option value="${l.code}">${esc(l.code)} · ${esc(l.desc)} (${money(l.rate)}/hr)</option>`).join('')}</select>
  <select id="lwho" style="flex:1;min-width:150px">${optHtml(DB.staff.map(s => [s.id, s.name + ' – ' + s.role]))}</select><input id="lhrs" type="number" step="0.5" value="1" style="width:90px" title="Hours"><button class="btn" data-act="addLabour">Add</button></div>` : ''}
  <div class="tablewrap"><table><tr><th>Code</th><th>Work</th><th>Staff</th><th class="right">Hours</th><th class="right">Rate/hr</th><th class="right">Total</th><th></th></tr>
  ${j.labour.map(l => `<tr><td>${esc(l.code)}</td><td>${esc(l.desc)}</td><td>${esc(staff(l.staffId).name)}</td><td class="right">${l.hours}</td><td class="right">${money(l.rate)}</td><td class="right">${money(l.hours * l.rate)}</td><td>${ed ? `<button class="btn sm bad" data-act="delLabour" data-id="${l.id}">✕</button>` : ''}</td></tr>`).join('') || '<tr><td colspan="7" class="mut">No labour added.</td></tr>'}</table></div>
  <p class="right"><b>Labour total: ${lkr(s.labourTotal)}</b></p><p class="mut">Rates come from the Labour master data.</p>`;
};
CHG.lcode = el => { const l = DB.labour.find(x => x.code === el.value); $('#lhrs').value = l.hrs; };
ACT.addLabour = () => { const j = job(curJobId()), m = DB.labour.find(x => x.code === $('#lcode').value); j.labour.push({ id: uid(), code: m.code, desc: m.desc, staffId: $('#lwho').value, hours: parseFloat($('#lhrs').value) || 0, rate: m.rate }); logJob(j, 'Labour added: ' + m.desc); save(); refresh(); };
ACT.delLabour = el => { const j = job(curJobId()); j.labour = j.labour.filter(l => l.id !== el.dataset.id); save(); refresh(); };
/* --- approval & notify --- */
function notifyText(j) {
  const v = veh(j.vehicleId), c = cli(j.clientId), s = calc(j);
  return `Dear ${c.name},\n\nYour ${v.make} ${v.model} (${v.plate}) is registered with ${DB.company.name} – Job ${j.no}.\n` +
    (j.defects.length ? 'Work to be done: ' + j.defects.map(d => d.desc).join('; ') + '.\n' : '') + `Status: ${j.status}.\n` + (s.grand ? `Current estimate: ${lkr(s.grand)} (incl. VAT).\n` : '') +
    (j.promised ? `Promised delivery: ${fmtD(j.promised)}.\n` : '') + `\nThank you,\n${DB.company.name}  ${DB.company.phone}`;
}
JT.approval = j => { const c = cli(j.clientId), can = has('jobs.approve') && !locked(j);
  return `<div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(260px,1fr))"><div><h3 style="margin-top:0">Approval</h3>
  <p>Advisor approval: ${j.approved ? `<span class="pill ok">Approved by ${esc(j.approved.by)} · ${fmtDT(j.approved.at)}</span>` : '<span class="pill warn">Pending</span>'}</p>
  <p>Technician completion: ${j.techDone ? `<span class="pill ok">${esc(j.techDone.by)} · ${fmtDT(j.techDone.at)}</span>` : '<span class="pill">—</span>'}</p>
  <p>Quality check: ${j.qc ? `<span class="pill ok">Passed by ${esc(j.qc.by)} · ${fmtDT(j.qc.at)}</span>${j.qc.notes ? '<br><span class="mut">' + esc(j.qc.notes) + '</span>' : ''}` : '<span class="pill">—</span>'}</p></div>
  <div><h3 style="margin-top:0">Send to client</h3>${can ? `<textarea id="msg" rows="9">${esc(notifyText(j))}</textarea>
  <div class="row" style="margin-top:8px"><button class="btn ok" data-act="notify" data-ch="wa">WhatsApp</button><button class="btn" data-act="notify" data-ch="mail">Email</button><button class="btn sec" data-act="notify" data-ch="sms">SMS</button></div>
  <p class="mut">To: ${esc(c.mobile)} / ${esc(c.email || 'no email')}</p>` : '<p class="mut">You do not have permission to notify clients.</p>'}</div></div>
  <h3>Activity</h3><div class="tablewrap"><table>${j.history.map(h => `<tr><td class="nowrap mut">${fmtDT(h.at)}</td><td>${esc(h.by)}</td><td>${esc(h.text)}</td></tr>`).join('')}</table></div>`; };
ACT.notify = el => {
  const j = job(curJobId()), c = cli(j.clientId), t = $('#msg').value, ch = el.dataset.ch;
  let url; if (ch === 'wa') url = waLink(c.mobile, t); if (ch === 'mail') { if (!c.email) return toast('Client has no email address', 'err'); url = `mailto:${c.email}?subject=${encodeURIComponent('Job ' + j.no + ' – ' + veh(j.vehicleId).plate)}&body=${encodeURIComponent(t)}`; }
  if (ch === 'sms') url = `sms:${c.mobile}?body=${encodeURIComponent(t)}`;
  j.notified.push({ ch, at: nowISO() }); logJob(j, 'Client notified via ' + ({ wa: 'WhatsApp', mail: 'email', sms: 'SMS' })[ch]); save(); window.open(url, '_blank');
};
/* --- billing --- */
JT.billing = j => {
  if (!has('billing.view')) return '<p class="mut">You do not have permission to view billing.</p>';
  const s = calc(j), ed = has('billing.manage') && !locked(j) && j.status !== 'Invoiced', docs = DB.bills.filter(b => b.jobId === j.id);
  return `<div class="tablewrap"><table><tr><th>Spare part</th><th class="right">Qty</th><th class="right">Cost</th><th class="right">Margin</th><th class="right">Unit price</th><th class="right">Total</th></tr>
  ${s.parts.map(p => `<tr><td>${esc(p.name)}</td><td class="right">${p.qty}</td><td class="right">${money(p.cost)}</td><td class="right">${p.margin}%</td><td class="right">${money(p.unit)}</td><td class="right">${money(p.total)}</td></tr>`).join('') || '<tr><td colspan="6" class="mut">No parts</td></tr>'}</table></div>
  <div class="tablewrap"><table><tr><th>Labour</th><th>Staff</th><th class="right">Hours</th><th class="right">Rate</th><th class="right">Total</th></tr>
  ${s.labour.map(l => `<tr><td>${esc(l.desc)}</td><td>${esc(l.who)}</td><td class="right">${l.hours}</td><td class="right">${money(l.rate)}</td><td class="right">${money(l.total)}</td></tr>`).join('') || '<tr><td colspan="5" class="mut">No labour</td></tr>'}</table></div>
  <div class="grid" style="margin-top:14px;grid-template-columns:1fr 1fr"><div class="grid" style="grid-template-columns:1fr">${F('b', j.billing, 'discount', '(−) Discount', { type: 'number', ro: !ed })}${F('b', j.billing, 'otherTax', 'Other taxes', { type: 'number', ro: !ed })}</div>
  <table style="max-width:340px;margin-left:auto"><tr><td>Parts</td><td class="right">${money(s.partsTotal)}</td></tr><tr><td>Labour</td><td class="right">${money(s.labourTotal)}</td></tr><tr><td>Sub total</td><td class="right">${money(s.sub)}</td></tr>
  <tr><td>Discount</td><td class="right">${money(s.discount)}</td></tr><tr><td>VAT ${s.vatPct}%</td><td class="right">${money(s.vat)}</td></tr><tr><td>Other taxes</td><td class="right">${money(s.other)}</td></tr>
  <tr><td><b>Grand total</b></td><td class="right"><b>${lkr(s.grand)}</b></td></tr></table></div>
  ${has('billing.manage') && !locked(j) ? `<div class="row" style="margin-top:14px"><button class="btn sec" data-act="mkDoc" data-type="BILL" data-fin="0" ${ed ? '' : 'disabled'}>Save bill draft</button>
  <button class="btn ok" data-act="mkDoc" data-type="BILL" data-fin="1" ${ed && j.status === 'Ready' ? '' : 'disabled'} title="Available after QC is passed">Create bill</button>
  <button class="btn" data-act="mkDoc" data-type="QUOTE" data-fin="1">Create quotation</button></div>${j.status === 'Ready' ? '' : '<p class="mut">The final bill can be created once the job is in <b>Ready</b> status (after QC). Quotations and drafts can be created any time.</p>'}` : ''}
  <h3>Documents for this job</h3><div class="tablewrap"><table>${docs.map(d => `<tr><td>${d.type === 'BILL' ? 'Bill' : 'Quotation'}</td><td>${esc(d.no || 'DRAFT')}</td><td>${fmtD(d.date)}</td><td class="right">${money(d.snap.grand)}</td><td>${d.status === 'Draft' ? '<span class="pill warn">Draft</span>' : '<span class="pill ok">Final</span>'}</td><td><button class="btn sm sec" data-act="viewDoc" data-id="${d.id}">View / Print</button></td></tr>`).join('') || '<tr><td class="mut">None yet.</td></tr>'}</table></div>`;
};
ACT.mkDoc = el => {
  const j = job(curJobId()), fin = el.dataset.fin === '1', t = el.dataset.type;
  if (t === 'BILL' && fin && j.status !== 'Ready') return toast('Pass QC first', 'err');
  if (fin && t === 'BILL' && !j.parts.length && !j.labour.length) return toast('Nothing to bill', 'err');
  const d = makeDoc(j, t, fin); save(); toast(fin ? `${d.no} created` : 'Draft saved', 'ok'); refresh(); showDoc(billHTML(d));
};
ACT.viewDoc = el => showDoc(billHTML(DB.bills.find(b => b.id === el.dataset.id)));
/* --- release --- */
JT.release = j => {
  const bill = DB.bills.find(b => b.jobId === j.id && b.type === 'BILL' && b.status === 'Final');
  if (!bill) return '<p class="mut">Release is available once the final bill has been created (Billing tab).</p>';
  const paid = bill.payment.status === 'Paid', r = j.release, ok = paid || (r && r.mode === 'Waived');
  return `<div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(260px,1fr))"><div><h3 style="margin-top:0">Payment</h3><p>Bill <b>${esc(bill.no)}</b> – <b>${lkr(bill.snap.grand)}</b> ${paid ? `<span class="pill ok">Paid · ${esc(bill.payment.method)}</span>` : '<span class="pill bad">Unpaid</span>'}</p>
  ${!paid && has('release.approve') && !locked(j) ? `<label class="f"><span>Payment method</span><select id="pm">${optHtml(['Cash', 'Card', 'Bank transfer', 'Cheque'])}</select></label><br><button class="btn ok" data-act="pay" data-id="${bill.id}">Confirm payment received</button>` : ''}
  <p><button class="btn sec" data-act="viewDoc" data-id="${bill.id}">View bill</button></p></div>
  <div><h3 style="margin-top:0">Gate pass</h3>
  ${r ? `<p><span class="pill ok">${esc(r.gp)}</span> issued ${fmtDT(r.at)} by ${esc(r.by)} (${r.mode === 'Paid' ? 'payment received' : 'approved without payment – ' + esc(r.reason)})</p><button class="btn" data-act="printGP">Print gate pass</button>` :
      `<p>${ok ? 'Cleared for release.' : 'Gate pass is issued only after payment, or with a logged approval without payment.'}</p>
  ${has('release.approve') ? `<button class="btn" data-act="gate" data-mode="Paid" ${paid ? '' : 'disabled'}>Issue gate pass</button>` : ''}
  ${has('release.nopay') && !paid ? `<hr><label class="f"><span>Approve without payment – reason *</span><input id="wr" placeholder="e.g. Corporate account, to be invoiced monthly"></label><br><button class="btn warn" data-act="gate" data-mode="Waived">Approve without payment &amp; issue pass</button>` : ''}`}</div></div>`;
};
ACT.pay = el => { const d = DB.bills.find(b => b.id === el.dataset.id), j = job(d.jobId); d.payment = { status: 'Paid', method: $('#pm').value, at: nowISO(), by: curUser().name }; logJob(j, `Payment received (${d.payment.method}) – ${d.no}`); save(); toast('Payment recorded', 'ok'); refresh(); };
ACT.gate = el => {
  const j = job(curJobId()), mode = el.dataset.mode, reason = mode === 'Waived' ? $('#wr').value.trim() : '';
  if (mode === 'Waived' && !reason) return toast('Enter the reason for releasing without payment', 'err');
  j.release = { gp: nextNo('GP'), at: nowISO(), by: curUser().name, mode, reason }; j.status = 'Released'; logJob(j, `Gate pass ${j.release.gp} issued (${mode === 'Paid' ? 'paid' : 'without payment: ' + reason})`); save(); refresh(); showDoc(gatePassHTML(j));
};
ACT.printGP = () => showDoc(gatePassHTML(job(curJobId())));
const curJobId = () => (location.hash.split('/')[2]) || '';
