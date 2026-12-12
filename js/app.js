'use strict';
ACT.closeModal = closeModal;
const refresh = () => route(true);
let prevKey = '';

function renderLogin(err) {
  $('#app').innerHTML = `<div class="login"><form class="box" id="lf"><img src="assets/logo.jpg" alt="Arrow Auto Engineering"><h2 style="text-align:center">Workshop Management System</h2>
  <label class="f"><span>Username</span><input id="lu" autocomplete="username" autofocus></label><br><label class="f"><span>Password</span><input id="lp" type="password" autocomplete="current-password"></label>
  ${err ? `<div class="err">${esc(err)}</div>` : ''}<br><button class="btn" style="width:100%">Sign in</button>
  <div class="demo"><p class="mut"><b>Demo accounts</b> – click a row to fill in:</p><table><tr><th>User</th><th>Password</th><th>Role</th></tr>
  ${DB.users.filter(u => u.active).slice(0, 8).map(u => `<tr data-u="${esc(u.username)}" data-p="${esc(u.password)}"><td>${esc(u.username)}</td><td>${esc(u.password)}</td><td>${esc((DB.roles.find(r => r.id === u.roleId) || {}).name)}</td></tr>`).join('')}</table></div></form></div>`;
  $('#lf').onsubmit = e => { e.preventDefault(); const er = login($('#lu').value, $('#lp').value); if (er) return renderLogin(er); location.hash = '#/dashboard'; route(); };
  $$('.demo tr[data-u]').forEach(tr => tr.onclick = () => { $('#lu').value = tr.dataset.u; $('#lp').value = tr.dataset.p; });
}

function shell(seg) {
  const u = curUser(), r = curRole();
  const nav = [['dashboard', 'Dashboard', 1], ['jobs', 'Job Cards', has('jobs.view')], ['inventory', 'Inventory', has('inventory.view')], ['billing', 'Billing', has('billing.view')], ['alerts', 'Alerts', 1], ['reports', 'Reports', has('reports.view')],
    ['tools', 'Tools', has('tools.view')], ['masters', 'Masters', has('masters.manage')], ['admin', 'Users & Roles', has('users.manage')]].filter(n => n[2]);
  const alertCount = getAlerts().length;
  const ic = { dashboard: '<rect x="3" y="3" width="7" height="9" rx="2"/><rect x="14" y="3" width="7" height="5" rx="2"/><rect x="14" y="12" width="7" height="9" rx="2"/><rect x="3" y="16" width="7" height="5" rx="2"/>',
    jobs: '<path d="M9 4h6a2 2 0 0 1 2 2v1H7V6a2 2 0 0 1 2-2z"/><rect x="4" y="7" width="16" height="13" rx="3"/><path d="M8 12h8M8 16h5"/>',
    inventory: '<path d="M21 8l-9-5-9 5 9 5 9-5z"/><path d="M3 8v8l9 5 9-5V8M12 13v8"/>',
    billing: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3z"/><path d="M9 8h6M9 12h6"/>',
    tools: '<path d="M14.7 6.3a4 4 0 0 0-5 5L3 18l3 3 6.7-6.7a4 4 0 0 0 5-5l-2.4 2.4-2.6-.6-.6-2.6 2.6-2.2z"/>',
    masters: '<ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v6c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>', plus: '<path d="M12 5v14M5 12h14"/>',
    reports: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    alerts: '<path d="M6 9a6 6 0 0 1 12 0c0 6 2.500 7.500 2.500 7.500h-17S6 15 6 9z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
    admin: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.5 3-6 6.5-6s6.500 2.500 6.500 6"/><path d="M16 4.500a3.500 3.500 0 0 1 0 7M18 14.500c2 .8 3.500 2.700 3.500 5.500"/>' };
  const tb = (...items) => items.filter(Boolean).map(([k, l]) => k === 'new' ? `<a class="fab" href="#/job/new" aria-label="New job card">${svg('plus')}<span>${l}</span></a>` : `<a href="#/${k}" class="${(k === seg) ? 'on' : ''}">${svg(k)}<span>${l}</span>${k === 'alerts' && alertCount ? `<em class="badge">${alertCount}</em>` : ''}</a>`).join('');
  const svg = k => `<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ic[k] || ''}</svg>`;
  $('#app').innerHTML = `<div class="shell"><aside class="side" id="side"><a href="#/dashboard" class="logo"><img src="assets/logo.jpg" alt="Arrow Auto Engineering"></a>
  ${has('jobs.create') ? '<a class="cta" href="#/job/new">+ New Job Card</a>' : ''}<nav>${nav.map(n => `<a href="#/${n[0]}" class="${n[0] === seg ? 'on' : ''}">${svg(n[0])}<span>${n[1]}</span>${n[0] === 'alerts' && alertCount ? `<em class="badge">${alertCount}</em>` : ''}</a>`).join('')}</nav>
  <div class="side-foot">${esc(DB.company.name)}<br>${esc(DB.company.phone)}</div></aside><div class="scrim" data-act="toggleSide"></div>
  <div class="content"><header class="top"><button class="burger" data-act="toggleSide" aria-label="Menu">${svg('menu')}</button><div class="sp"></div>
  ${has('jobs.view') ? `<form class="search" id="sf"><input id="sq" placeholder="Scan / type plate no."><button class="btn">Search</button></form>` : ''}
  <div class="user"><button id="ub"><span class="avatar">${esc(u.name[0])}</span><span style="text-align:left"><b>${esc(u.name)}</b><br><small class="mut">${esc(r.name)}</small></span></button>
  <div class="menu hide" id="um"><button data-act="chPw">Change password</button>${has('users.manage') ? '<button data-act="resetData">Reset demo data</button>' : ''}<button data-act="logout">Sign out</button></div></div></header>
  <main id="view"></main></div></div>
  <nav class="tabbar">${tb(['dashboard', 'Home'], ['jobs', 'Jobs'], has('jobs.create') ? ['new', 'New'] : null, ['alerts', 'Alerts'])}<a data-act="toggleSide" role="button" tabindex="0">${svg('menu')}<span>More</span></a></nav>`;
  $('#ub').onclick = e => { e.stopPropagation(); $('#um').classList.toggle('hide'); };
  const sf = $('#sf'); if (sf) sf.onsubmit = e => { e.preventDefault(); searchPlate($('#sq').value); };
}
function searchPlate(q) {
  q = q.toUpperCase().trim(); if (!q) return;
  const v = DB.vehicles.find(x => x.plate.replace(/\s/g, '') === q.replace(/\s/g, ''));
  if (v) { const js = DB.jobs.filter(j => j.vehicleId === v.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)); const act = js.find(j => j.status !== 'Released') || js[0]; if (act) return go('#/job/' + act.id); }
  if (has('jobs.create')) { toast('No job found for ' + q + ' – starting a new job card'); go('#/job/new/' + encodeURIComponent(q)); } else toast('No job found for ' + q, 'err');
}
ACT.toggleSide = () => document.body.classList.toggle('side-open');
ACT.logout =() => { logout(); location.hash = ''; route(); };
ACT.resetData = () => confirmBox('Reset all data back to the demo data? Everything you entered will be lost.', resetData);
ACT.chPw = () => formModal('Change password', [{ k: 'old', l: 'Current password', t: 'password', req: 1 }, { k: 'n1', l: 'New password', t: 'password', req: 1 }, { k: 'n2', l: 'Repeat new password', t: 'password', req: 1 }], {}, v => {
  const u = curUser(); if (v.old !== u.password) { toast('Current password is wrong', 'err'); return false; } if (v.n1 !== v.n2) { toast('Passwords do not match', 'err'); return false; } if (v.n1.length < 4) { toast('Use at least 4 characters', 'err'); return false; }
  u.password = v.n1; save(); toast('Password changed', 'ok');
});

function enhance(el) {
  $$('table', el).forEach(t => {
    if (t.closest('.doc')) return; const hs = $$('th', t).map(x => x.textContent.trim()); if (!hs.length) return; t.classList.add('rt');
    $$('tr', t).forEach(tr => { if ($('th', tr)) return tr.classList.add('hd'); $$('td', tr).forEach((td, i) => { if (td.colSpan > 1) td.classList.add('span'); else if (hs[i]) td.dataset.l = hs[i]; }); });
  });
  const n = $('.steps .now', el); if (n) { const s = n.parentElement; s.scrollLeft = n.offsetLeft - s.clientWidth / 2 + n.clientWidth / 2; }
}
function route(keep) {
  if (!keep) closeModal(); document.body.classList.remove('side-open');
  if (!curUser()) return renderLogin();
  const [, seg = 'dashboard', b, c] = location.hash.split('/').map(decodeURIComponent);
  const key = seg + '/' + (b === 'new' ? 'new' : '');
  if (key === 'job/new' && prevKey !== 'job/new') NJ = null;
  prevKey = key;
  const top = seg === 'job' ? 'jobs' : seg; shell(top); const el = $('#view');
  try {
    if (seg === 'dashboard') viewDashboard(el);
    else if (seg === 'reports') viewReports(el, b);
    else if (seg === 'alerts') viewAlerts(el, b);
    else if (seg === 'jobs') has('jobs.view') ? viewJobs(el) : denied(el);
    else if (seg === 'job' && b === 'new') { viewNewJob(el, c); if (c) history.replaceState(null, '', '#/job/new'); }
    else if (seg === 'job') viewJob(el, b, c);
    else if (seg === 'inventory') viewInventory(el, b);
    else if (seg === 'billing') viewBilling(el, b);
    else if (seg === 'tools') viewTools(el);
    else if (seg === 'masters') viewMasters(el, b);
    else if (seg === 'admin') viewAdmin(el, b);
    else go('#/dashboard');
  } catch (e) { console.error(e); el.innerHTML = `<div class="card"><h2>Something went wrong</h2><pre>${esc(e.stack || e)}</pre></div>`; }
  enhance(el); if (!keep) window.scrollTo(0, 0);
}

document.addEventListener('click', e => {
  const um = $('#um'); if (um && !e.target.closest('.user')) um.classList.add('hide');
  const a = e.target.closest('[data-act]'); if (a && ACT[a.dataset.act]) { e.preventDefault(); ACT[a.dataset.act](a, e); }
});
document.addEventListener('change', e => { const a = e.target.closest('[data-chg]'); if (a && CHG[a.dataset.chg]) CHG[a.dataset.chg](a, e); });
window.addEventListener('hashchange', () => route());
let _mob = innerWidth < 700; window.addEventListener('resize', () => { const m = innerWidth < 700; if (m !== _mob) { _mob = m; if (location.hash.startsWith('#/reports') && curUser()) refresh(); } });
new MutationObserver(() => { const v = $('#view'); if (v) enhance(v); }).observe($('#app'), { childList: true, subtree: true });
load(); route();
