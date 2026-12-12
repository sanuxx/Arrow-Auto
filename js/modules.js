'use strict';
const tabsHtml = (base, list, cur) => `<div class="tabs">${list.map(([k, l]) => `<a href="#/${base}/${k}" class="${k === cur ? 'on' : ''}">${l}</a>`).join('')}</div>`;
const denied = el => el.innerHTML = '<div class="card">You do not have permission to open this page.</div>';

/* ========= inventory ========= */
function viewInventory(el, tab) {
  if (!has('inventory.view')) return denied(el); tab = tab || 'stock'; const mg = has('inventory.manage');
  let body = '';
  if (tab === 'stock') {
    const q = (sessionStorage.getItem('inv_q') || '').toLowerCase();
    const rows = DB.parts.filter(p => !q || (p.name + p.barcode + p.fits + p.rack).toLowerCase().includes(q));
    body = `<input id="iq" placeholder="Search part / barcode / rack" value="${esc(q)}" style="max-width:300px;margin-bottom:10px">
    <div class="tablewrap"><table><tr><th>Barcode</th><th>Part</th><th>Fits</th><th>Rack</th><th class="right">In stock</th><th class="right">Cost</th><th class="right">Margin</th><th>Expiry</th></tr>
    ${rows.map(p => `<tr><td>${esc(p.barcode)}</td><td>${esc(p.name)}</td><td>${esc(p.fits)}</td><td>${esc(p.rack)}</td><td class="right">${p.qty <= 0 ? '<span class="pill bad">Out</span>' : p.qty <= 1 ? `<span class="pill warn">${p.qty} low</span>` : p.qty}</td><td class="right">${money(p.cost)}</td><td class="right">${p.margin}%</td><td>${expBadge(p.expiry)}</td></tr>`).join('')}</table></div>`;
  } else if (tab === 'in' || tab === 'out') {
    const IN = tab === 'in';
    body = !mg ? '<p class="mut">You can view stock but not change it.</p>' : `<div class="card" style="max-width:640px;background:#f7f9fd"><div class="grid" style="grid-template-columns:1fr 1fr">
    <label class="f wide"><span>Part (scan / type barcode or name)</span><input id="mp" list="plist2" autocomplete="off"></label><datalist id="plist2">${DB.parts.map(p => `<option value="${esc(p.barcode)}">${esc(p.name)}</option>`).join('')}</datalist>
    <label class="f"><span>Quantity</span><input id="mq" type="number" value="1" min="1"></label>
    ${IN ? '<label class="f"><span>Unit cost (updates part cost)</span><input id="mc" type="number" step="any"></label><label class="f"><span>Expiry date (if any)</span><input id="me" type="date"></label><label class="f"><span>Supplier / invoice ref</span><input id="mr"></label>'
      : `<label class="f"><span>Reason</span><select id="mr">${optHtml(['Workshop consumable', 'Expired – write-off', 'Damaged – write-off', 'Other'])}</select></label>`}
    </div><div class="actions"><button class="btn sec" data-act="invScan">📷 Scan</button><button class="btn" data-act="${IN ? 'stockIn' : 'stockOut'}">${IN ? 'Receive stock' : 'Issue stock'}</button></div></div>`;
  } else {
    body = `<div class="tablewrap"><table><tr><th>Date</th><th>Type</th><th>Part</th><th class="right">Qty</th><th class="right">Unit cost</th><th>Reason / job</th><th>By</th></tr>
    ${DB.moves.slice(0, 200).map(m => `<tr><td>${fmtD(m.date)}</td><td><span class="pill ${m.type === 'IN' ? 'ok' : m.type === 'OUT' ? 'warn' : ''}">${m.type}</span></td><td>${esc((part(m.partId) || {}).name || m.partId)}</td><td class="right">${m.qty}</td><td class="right">${money(m.unitCost)}</td><td>${esc(m.reason)}</td><td>${esc(m.by)}</td></tr>`).join('') || '<tr><td colspan="7" class="mut">No movements yet.</td></tr>'}</table></div>`;
  }
  el.innerHTML = `<div class="head"><h1>Inventory</h1></div><div class="card">${tabsHtml('inventory', [['stock', 'Stock'], ['in', 'Stock In'], ['out', 'Stock Out'], ['moves', 'Movements']], tab)}${body}</div>`;
  const iq = $('#iq'); if (iq) iq.oninput = e => { sessionStorage.setItem('inv_q', e.target.value); clearTimeout(window._it); window._it = setTimeout(() => { viewInventory(el, 'stock'); const i = $('#iq'); i.focus(); i.setSelectionRange(99, 99); }, 250); };
}
const invPart = () => { const p = findPart($('#mp').value); if (!p) toast('Part not found', 'err'); return p; };
ACT.invScan = () => scanCamera(t => { $('#mp').value = t; });
ACT.stockIn = () => {
  const p = invPart(); if (!p) return; const q = parseInt($('#mq').value), c = parseFloat($('#mc').value); if (!(q > 0)) return toast('Enter a quantity', 'err');
  p.qty += q; if (c > 0) p.cost = c; if ($('#me').value) p.expiry = $('#me').value;
  DB.moves.unshift({ id: uid(), partId: p.id, type: 'IN', qty: q, unitCost: p.cost, jobId: '', date: today(), reason: $('#mr').value || 'Stock received', by: curUser().name }); save(); toast(`${q} × ${p.name} received`, 'ok'); refresh();
};
ACT.stockOut = () => {
  const p = invPart(); if (!p) return; const q = parseInt($('#mq').value); if (!(q > 0)) return toast('Enter a quantity', 'err'); if (q > p.qty) return toast('Only ' + p.qty + ' in stock', 'err');
  p.qty -= q; DB.moves.unshift({ id: uid(), partId: p.id, type: 'OUT', qty: q, unitCost: p.cost, jobId: '', date: today(), reason: $('#mr').value, by: curUser().name }); save(); toast('Stock issued', 'ok'); refresh();
};

/* ========= billing list ========= */
function viewBilling(el, tab) {
  if (!has('billing.view')) return denied(el); tab = tab || 'bills';
  const f = { bills: b => b.type === 'BILL' && b.status === 'Final', quotes: b => b.type === 'QUOTE' && b.status === 'Final', drafts: b => b.status === 'Draft' }[tab] || (() => true);
  const rows = DB.bills.filter(f).sort((a, b) => b.date.localeCompare(a.date));
  el.innerHTML = `<div class="head"><h1>Billing</h1></div><div class="card">${tabsHtml('billing', [['bills', 'Bills'], ['quotes', 'Quotations'], ['drafts', 'Drafts']], tab)}
  <div class="tablewrap"><table><tr><th>No.</th><th>Job</th><th>Plate</th><th>Client</th><th>Date</th><th class="right">Total</th><th>Payment</th><th></th></tr>
  ${rows.map(b => { const j = job(b.jobId), v = veh(j.vehicleId); return `<tr><td><b>${esc(b.no || 'DRAFT')}</b></td><td><a href="#/job/${j.id}/billing">${esc(j.no)}</a></td><td>${esc(v.plate)}</td><td>${esc(cli(j.clientId).name)}</td><td>${fmtD(b.date)}</td><td class="right">${money(b.snap.grand)}</td>
  <td>${b.type === 'BILL' && b.status === 'Final' ? (b.payment.status === 'Paid' ? '<span class="pill ok">Paid</span>' : '<span class="pill bad">Unpaid</span>') : '—'}</td><td><button class="btn sm sec" data-act="viewDoc" data-id="${b.id}">View / Print</button></td></tr>`; }).join('') || '<tr><td colspan="8" class="mut">Nothing here yet.</td></tr>'}</table></div></div>`;
}

/* ========= tools ========= */
const TOOL_F = [{ k: 'name', l: 'Tool / software', req: 1, wide: 1 }, { k: 'type', l: 'Type', o: ['Tool', 'Software', 'Software+Tool'] }, { k: 'cost', l: 'Purchase cost', t: 'number' }, { k: 'life', l: 'Life (years)', t: 'number', req: 1 },
  { k: 'renewalCost', l: 'Annual renewal cost', t: 'number' }, { k: 'renewalDate', l: 'Next renewal date', t: 'date' }, { k: 'serviceCost', l: 'Service cost', t: 'number' }, { k: 'serviceDate', l: 'Next service date', t: 'date' }];
function viewTools(el) {
  if (!has('tools.view')) return denied(el); const mg = has('tools.manage');
  el.innerHTML = `<div class="head"><h1>Tools &amp; Software</h1>${mg ? '<button class="btn" data-act="toolEdit">+ Add tool</button>' : ''}</div><div class="card"><div class="tablewrap"><table>
  <tr><th>Tool / software</th><th>Type</th><th class="right">Purchase</th><th class="right">Life</th><th class="right">Depreciation / yr</th><th>Renewal</th><th>Service</th><th></th></tr>
  ${DB.tools.map(t => `<tr><td><b>${esc(t.name)}</b></td><td>${esc(t.type)}</td><td class="right">${money(t.cost)}</td><td class="right">${t.life} yrs</td><td class="right">${money(t.life ? t.cost / t.life : 0)}</td>
  <td>${t.renewalDate ? `${expBadge(t.renewalDate)}<br><small class="mut">${money(t.renewalCost)}/yr</small>` : '—'}</td><td>${expBadge(t.serviceDate)}<br><small class="mut">${money(t.serviceCost)}</small></td>
  <td class="nowrap">${mg ? `<button class="btn sm sec" data-act="toolEdit" data-id="${t.id}">Edit</button> ${t.renewalDate ? `<button class="btn sm sec" data-act="toolRenew" data-id="${t.id}">Renewed</button> ` : ''}<button class="btn sm sec" data-act="toolServ" data-id="${t.id}">Serviced</button>` : ''}</td></tr>`).join('')}</table></div>
  <p class="mut">Depreciation = purchase cost ÷ life in years. Renewal and service dates raise a dashboard alert 30 days before they fall due.</p></div>`;
}
ACT.toolEdit = el => { const t = DB.tools.find(x => x.id === el.dataset.id) || {}; formModal(t.id ? 'Edit tool' : 'Add tool', TOOL_F, t, v => { if (t.id) Object.assign(t, v); else DB.tools.push(Object.assign({ id: uid() }, v)); save(); refresh(); }); };
const addYear = d => { const x = new Date(d + 'T00:00:00'); x.setFullYear(x.getFullYear() + 1); return x.getFullYear() + '-' + pad(x.getMonth() + 1) + '-' + pad(x.getDate()); };
ACT.toolRenew = el => { const t = DB.tools.find(x => x.id === el.dataset.id); confirmBox(`Mark ${esc(t.name)} as renewed? Next renewal moves to ${fmtD(addYear(t.renewalDate))}.`, () => { t.renewalDate = addYear(t.renewalDate); save(); refresh(); }); };
ACT.toolServ = el => { const t = DB.tools.find(x => x.id === el.dataset.id); formModal('Mark as serviced', [{ k: 'serviceDate', l: 'Next service date', t: 'date', req: 1 }], { serviceDate: ymd(180) }, v => { t.serviceDate = v.serviceDate; save(); refresh(); }); };

/* ========= masters ========= */
const MASTERS = {
  vehicles: { label: 'Vehicles', cols: [['plate', 'Plate'], ['make', 'Make'], ['model', 'Model'], ['year', 'Year'], ['engine', 'Engine'], ['clientId', 'Owner', v => cli(v).name || '—']],
    f: () => [{ k: 'plate', l: 'Plate no', req: 1 }, { k: 'make', l: 'Make', req: 1 }, { k: 'model', l: 'Model', req: 1 }, { k: 'year', l: 'Year', t: 'number' }, { k: 'engine', l: 'Engine' }, { k: 'cluster', l: 'Cluster km', t: 'number' }, { k: 'clientId', l: 'Owner', o: DB.clients.map(c => [c.id, c.name + ' – ' + c.mobile]) }], used: r => DB.jobs.some(j => j.vehicleId === r.id) },
  clients: { label: 'Clients', cols: [['name', 'Name'], ['mobile', 'Mobile'], ['email', 'Email'], ['address', 'Address']], f: () => [{ k: 'name', l: 'Name', req: 1 }, { k: 'mobile', l: 'Mobile', req: 1 }, { k: 'email', l: 'Email' }, { k: 'address', l: 'Address', wide: 1 }], used: r => DB.vehicles.some(v => v.clientId === r.id) },
  parts: { label: 'Parts', cols: [['barcode', 'Barcode'], ['name', 'Part'], ['fits', 'Fits'], ['cost', 'Cost', money], ['margin', 'Margin %'], ['rack', 'Rack'], ['qty', 'Qty']],
    f: () => [{ k: 'barcode', l: 'Barcode', req: 1 }, { k: 'name', l: 'Part name', req: 1 }, { k: 'fits', l: 'Fits' }, { k: 'rack', l: 'Rack no' }, { k: 'cost', l: 'Cost', t: 'number' }, { k: 'margin', l: 'Margin %', t: 'number' }, { k: 'qty', l: 'Opening qty', t: 'number' }, { k: 'expiry', l: 'Expiry', t: 'date' }], used: r => DB.moves.some(m => m.partId === r.id), idFromBarcode: 1 },
  labour: { label: 'Labour', cols: [['code', 'Code'], ['desc', 'Description'], ['role', 'Role'], ['rate', 'Rate/hr', money], ['hrs', 'Std hrs']], f: () => [{ k: 'code', l: 'Code', req: 1 }, { k: 'desc', l: 'Description', req: 1 }, { k: 'role', l: 'Role' }, { k: 'rate', l: 'Rate per hour', t: 'number' }, { k: 'hrs', l: 'Std hours', t: 'number' }], used: r => DB.jobs.some(j => j.labour.some(l => l.code === r.code)), idFromCode: 1 },
  staff: { label: 'Mechanics / Staff', cols: [['name', 'Name'], ['role', 'Role'], ['rate', 'Rate/hr', money]], f: () => [{ k: 'name', l: 'Name', req: 1 }, { k: 'role', l: 'Role', req: 1 }, { k: 'rate', l: 'Rate per hour', t: 'number' }], used: r => DB.jobs.some(j => j.mechanicId === r.id || j.advisorId === r.id) },
  defectTypes: { label: 'Defect types', cols: [['cat', 'Category'], ['name', 'Defect']], f: () => [{ k: 'cat', l: 'Category', o: ['Air Conditioning', 'Electronics'] }, { k: 'name', l: 'Defect', req: 1 }], used: () => false }
};
function viewMasters(el, sub) {
  if (!has('masters.manage')) return denied(el); sub = sub || 'company';
  const list = [['company', 'Company'], ...Object.entries(MASTERS).map(([k, m]) => [k, m.label])]; let body;
  if (sub === 'company') {
    const c = DB.company; body = `<div class="grid">${F('co', c, 'name', 'Company name')}${F('co', c, 'tagline', 'Tagline')}${F('co', c, 'address', 'Address')}${F('co', c, 'phone', 'Phone')}${F('co', c, 'email', 'Email', { type: 'email' })}${F('co', c, 'vat', 'VAT %', { type: 'number' })}${F('co', c, 'currency', 'Currency')}</div><p class="mut">Used on bills, quotations and gate passes. Changes save automatically.</p>`;
  } else {
    const m = MASTERS[sub]; body = `<div class="row" style="justify-content:space-between;margin-bottom:10px"><span class="mut">${DB[sub].length} records</span><button class="btn" data-act="mEdit" data-sub="${sub}">+ Add</button></div>
    <div class="tablewrap"><table><tr>${m.cols.map(c => `<th>${c[1]}</th>`).join('')}<th></th></tr>${DB[sub].map(r => `<tr>${m.cols.map(c => `<td>${esc(c[2] ? c[2](r[c[0]]) : r[c[0]])}</td>`).join('')}<td class="nowrap"><button class="btn sm sec" data-act="mEdit" data-sub="${sub}" data-id="${r.id}">Edit</button> <button class="btn sm bad" data-act="mDel" data-sub="${sub}" data-id="${r.id}">✕</button></td></tr>`).join('')}</table></div>`;
  }
  el.innerHTML = `<div class="head"><h1>Master Data</h1></div><div class="card">${tabsHtml('masters', list, sub)}${body}</div>`;
  if (sub === 'company') bind(el, { co: DB.company }, () => { });
}
ACT.mEdit = el => {
  const sub = el.dataset.sub, m = MASTERS[sub], rec = DB[sub].find(r => r.id === el.dataset.id);
  formModal((rec ? 'Edit ' : 'Add ') + m.label.toLowerCase(), m.f(), rec || {}, v => {
    if (rec) Object.assign(rec, v);
    else { const n = Object.assign({ id: uid() }, v); if (m.idFromBarcode) n.id = v.barcode; if (m.idFromCode) n.id = v.code; DB[sub].push(n); }
    save(); refresh();
  });
};
ACT.mDel = el => { const sub = el.dataset.sub, m = MASTERS[sub], r = DB[sub].find(x => x.id === el.dataset.id); if (m.used(r)) return toast('This record is used in job cards / stock history and cannot be deleted', 'err'); confirmBox('Delete this record?', () => { DB[sub] = DB[sub].filter(x => x !== r); save(); refresh(); }); };

/* ========= admin: users & roles ========= */
function viewAdmin(el, tab) {
  if (!has('users.manage')) return denied(el); tab = tab || 'users'; let body;
  if (tab === 'users') body = `<div class="row" style="justify-content:flex-end;margin-bottom:10px"><button class="btn" data-act="userEdit">+ Add user</button></div><div class="tablewrap"><table><tr><th>Name</th><th>Username</th><th>Role</th><th>Linked staff</th><th>Status</th><th></th></tr>
  ${DB.users.map(u => `<tr><td>${esc(u.name)}</td><td>${esc(u.username)}</td><td>${esc((DB.roles.find(r => r.id === u.roleId) || {}).name)}</td><td>${esc(staff(u.staffId).name || '—')}</td><td>${u.active ? '<span class="pill ok">Active</span>' : '<span class="pill bad">Disabled</span>'}</td><td class="nowrap"><button class="btn sm sec" data-act="userEdit" data-id="${u.id}">Edit</button> ${u.id === curUser().id ? '' : `<button class="btn sm bad" data-act="userDel" data-id="${u.id}">✕</button>`}</td></tr>`).join('')}</table></div>`;
  else body = `<div class="row" style="justify-content:flex-end;margin-bottom:10px"><button class="btn" data-act="roleEdit">+ Add custom role</button></div><div class="tablewrap"><table><tr><th>Role</th><th>Permissions</th><th>Users</th><th></th></tr>
  ${DB.roles.map(r => `<tr><td><b>${esc(r.name)}</b>${r.system ? ' <span class="pill">system</span>' : ''}</td><td>${r.system ? 'All permissions' : r.perms.length + ' of ' + PERMS.length}</td><td>${DB.users.filter(u => u.roleId === r.id).length}</td><td class="nowrap">${r.system ? '' : `<button class="btn sm sec" data-act="roleEdit" data-id="${r.id}">Edit</button> <button class="btn sm bad" data-act="roleDel" data-id="${r.id}">✕</button>`}</td></tr>`).join('')}</table></div>`;
  el.innerHTML = `<div class="head"><h1>Users &amp; Roles</h1></div><div class="card">${tabsHtml('admin', [['users', 'Users'], ['roles', 'Roles & permissions']], tab)}${body}</div>`;
}
ACT.userEdit = el => {
  const u = DB.users.find(x => x.id === el.dataset.id) || {};
  formModal(u.id ? 'Edit user' : 'Add user', [{ k: 'name', l: 'Full name', req: 1 }, { k: 'username', l: 'Username', req: 1 }, { k: 'password', l: u.id ? 'New password (blank = keep)' : 'Password', t: 'text', req: !u.id }, { k: 'roleId', l: 'Role', o: DB.roles.map(r => [r.id, r.name]) },
    { k: 'staffId', l: 'Linked staff member', o: [['', '— none —'], ...DB.staff.map(s => [s.id, s.name])] }, { k: 'active', l: 'Account active', t: 'checkbox' }], Object.assign({ active: true }, u, { password: '' }), v => {
      if (DB.users.some(x => x.username.toLowerCase() === v.username.toLowerCase() && x.id !== u.id)) { toast('Username already exists', 'err'); return false; }
      if (u.id === curUser().id && !v.active) { toast('You cannot disable your own account', 'err'); return false; }
      if (!v.password) delete v.password; if (u.id) Object.assign(u, v); else DB.users.push(Object.assign({ id: uid() }, v)); save(); refresh();
    });
};
ACT.userDel = el => confirmBox('Delete this user?', () => { DB.users = DB.users.filter(u => u.id !== el.dataset.id); save(); refresh(); });
ACT.roleEdit = el => {
  const r = DB.roles.find(x => x.id === el.dataset.id) || { name: '', perms: ['jobs.view'] }; let last = '';
  const body = PERMS.map(([k, l, g]) => { const h = g !== last ? `<h4>${g}</h4>` : ''; last = g; return h + `<label class="chk"><input type="checkbox" name="${k}" ${r.perms.includes(k) ? 'checked' : ''}> ${l}</label>`; }).join('');
  const m = modal(`<h2>${r.id ? 'Edit' : 'New'} role</h2><label class="f"><span>Role name *</span><input id="rn" value="${esc(r.name)}"></label><div class="perms">${body}</div><div class="actions"><button class="btn sec" data-act="closeModal">Cancel</button><button class="btn" id="rs">Save role</button></div>`, true);
  $('#rs', m).onclick = () => {
    const name = $('#rn', m).value.trim(); if (!name) return toast('Role name is required', 'err'); if (DB.roles.some(x => x.name.toLowerCase() === name.toLowerCase() && x !== r)) return toast('Role name already exists', 'err');
    const perms = $$('input[name]', m).filter(i => i.checked).map(i => i.name); if (r.id) { r.name = name; r.perms = perms; } else DB.roles.push({ id: uid(), name, perms });
    save(); closeModal(); refresh();
  };
};
ACT.roleDel = el => { const r = DB.roles.find(x => x.id === el.dataset.id); if (DB.users.some(u => u.roleId === r.id)) return toast('Role is assigned to users – reassign them first', 'err'); confirmBox(`Delete role "${esc(r.name)}"?`, () => { DB.roles = DB.roles.filter(x => x !== r); save(); refresh(); }); };
