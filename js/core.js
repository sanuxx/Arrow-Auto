'use strict';
/* ========= helpers ========= */
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Math.random().toString(36).slice(2, 9);
const r2 = n => Math.round((n + Number.EPSILON) * 100) / 100;
const pad = n => String(n).padStart(2, '0');
function ymd(off = 0) { const d = new Date(); d.setDate(d.getDate() + off); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
const today = () => ymd(0);
const nowISO = () => new Date().toISOString();
function daysTo(s) { if (!s) return null; return Math.round((new Date(s + 'T00:00:00') - new Date(today() + 'T00:00:00')) / 864e5); }
const money = n => Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const lkr = n => (DB.company.currency || 'LKR') + ' ' + money(n);
const fmtD = s => s ? new Date(s.length > 10 ? s : s + 'T00:00:00').toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';
const fmtDT = s => s ? new Date(s).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—';
const slug = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-');

/* ========= permissions ========= */
const PERMS = [
  ['jobs.view', 'View job cards', 'Job cards'], ['jobs.create', 'Create job cards', 'Job cards'], ['jobs.edit', 'Edit details, checklist, defects, labour', 'Job cards'],
  ['jobs.approve', 'Approve job & notify client', 'Job cards'], ['floor.work', 'Workshop floor: photos, parts, start / complete work', 'Workshop floor'],
  ['qc.approve', 'Quality check approval', 'Workshop floor'], ['billing.view', 'View bills & quotations', 'Billing'], ['billing.manage', 'Create bills & quotations', 'Billing'],
  ['release.approve', 'Record payment & issue gate pass', 'Release'], ['release.nopay', 'Approve release without payment', 'Release'],
  ['reports.view', 'View reports & analytics', 'Reports'], ['inventory.view', 'View inventory', 'Inventory & tools'], ['inventory.manage', 'Stock in / out', 'Inventory & tools'],
  ['tools.view', 'View tools & software', 'Inventory & tools'], ['tools.manage', 'Manage tools & software', 'Inventory & tools'],
  ['masters.manage', 'Edit master data & company profile', 'Administration'], ['users.manage', 'Manage users & roles', 'Administration']
];
const ALL_PERMS = PERMS.map(p => p[0]);

/* ========= store ========= */
const LS = 'arrow_wms_v1', SS = 'arrow_wms_session';
let DB = null;
function save() { try { localStorage.setItem(LS, JSON.stringify(DB)); } catch (e) { toast('Browser storage is full – remove some photos.', 'err'); } }
function load() {
  try { DB = JSON.parse(localStorage.getItem(LS)); } catch (e) { DB = null; }
  if (!DB || !DB.company) { DB = seedBase(); seedHistory(); seedJobs(); save(); }
  else if ((DB.v || 1) < 2) { DB.v = 2; DB.roles.forEach(r => { if (r.id === 'r_adv' && !r.perms.includes('reports.view')) r.perms.push('reports.view'); }); seedHistory(); save(); }
}
function resetData() { localStorage.removeItem(LS); sessionStorage.removeItem(SS); location.hash = ''; location.reload(); }
const veh = id => DB.vehicles.find(x => x.id === id) || {};
const cli = id => DB.clients.find(x => x.id === id) || {};
const staff = id => DB.staff.find(x => x.id === id) || {};
const part = id => DB.parts.find(x => x.id === id);
const job = id => DB.jobs.find(x => x.id === id);
function nextNo(prefix) {
  const d = new Date(), k = prefix + pad(d.getFullYear() % 100) + pad(d.getMonth() + 1);
  DB.counters[k] = (DB.counters[k] || 0) + 1;
  return prefix + '-' + pad(d.getFullYear() % 100) + pad(d.getMonth() + 1) + '-' + String(DB.counters[k]).padStart(4, '0');
}
function logJob(j, text) { j.history.unshift({ at: nowISO(), by: (curUser() || { name: 'System' }).name, text }); }

/* ========= auth ========= */
const curUser = () => DB && DB.users.find(u => u.id === sessionStorage.getItem(SS));
const curRole = () => { const u = curUser(); return u && DB.roles.find(r => r.id === u.roleId); };
const has = p => { const r = curRole(); return !!r && (r.id === 'r_admin' || r.perms.includes(p)); };
function login(un, pw) {
  const u = DB.users.find(x => x.username.toLowerCase() === un.trim().toLowerCase() && x.password === pw);
  if (!u) return 'Invalid username or password.';
  if (!u.active) return 'This account is disabled.';
  sessionStorage.setItem(SS, u.id); return null;
}
const logout = () => sessionStorage.removeItem(SS);

/* ========= seed ========= */
function seedBase() {
  const D = { v: 2, counters: {}, jobs: [], bills: [], moves: [] };
  D.company = { name: 'Arrow Auto Engineering', tagline: 'Since 1998', address: '42, Havelock Road, Colombo 05', phone: '+94 11 250 0000', email: '', vat: 18, currency: 'LKR' };
  D.clients = [
    ['Nimal Perera', '+94 77 123 4567', 'nimal.p@gmail.com', '12/3, Temple Rd, Nugegoda'], ['Shalini Fernando', '+94 71 987 6543', 'shalini.f@yahoo.com', '88, Lake Drive, Rajagiriya'],
    ['Ashan Silva', '+94 76 555 1212', 'ashan.s@outlook.com', '5A, Park Lane, Colombo 07'], ['Dilani Jayasuriya', '+94 77 444 8899', 'dilani.j@gmail.com', '21, Flower Rd, Dehiwala']
  ].map(([name, mobile, email, address], i) => ({ id: 'c' + (i + 1), name, mobile, email, address }));
  D.vehicles = [
    ['CAA-1234', 'Mercedes-Benz', 'C200 (W205)', 2017, '2.0T Petrol', 84300], ['CAB-5678', 'Mercedes-Benz', 'E250 (W212)', 2014, '2.0T Petrol', 132700],
    ['CAC-9012', 'Mercedes-Benz', 'GLC 250 (X253)', 2019, '2.0T Petrol', 46200], ['CAD-3456', 'Mercedes-Benz', 'V220d (W447)', 2018, '2.1 Diesel', 168900],
    ['CAE-7890', 'BMW', '320i (F30)', 2016, '2.0T Petrol', 97500], ['CAF-2345', 'BMW', '520i (G30)', 2019, '2.0T Petrol', 51300],
    ['CAG-6789', 'BMW', 'X1 sDrive20i (F48)', 2018, '2.0T Petrol', 73800], ['CAH-1122', 'BMW', '730Ld (G12)', 2017, '3.0 Diesel', 112400]
  ].map(([plate, make, model, year, engine, cluster], i) => ({ id: 'v' + (i + 1), plate, make, model, year, engine, cluster, clientId: 'c' + (i % 4 + 1) }));
  D.labour = [
    ['LB-AC-01', 'A/C gas charge & leak test (R134a)', 'AC Technician', 2200, 1.5], ['LB-AC-02', 'A/C compressor replace', 'AC Technician', 2200, 4],
    ['LB-AC-03', 'Condenser / drier replace', 'AC Technician', 2200, 2.5], ['LB-AC-04', 'Evaporator / blower motor', 'AC Technician', 2200, 3.5],
    ['LB-AC-05', 'Expansion valve / pressure sensor', 'AC Technician', 2200, 1.5], ['LB-EL-01', 'Full system diagnostic scan (XENTRY / ISTA)', 'Master Technician', 3500, 1],
    ['LB-EL-02', 'Wiring harness repair', 'Auto Electrician', 2500, 2], ['LB-EL-03', 'ECU coding / programming / retrofit', 'Master Technician', 3500, 1.5],
    ['LB-EL-04', 'Battery replace + registration', 'Auto Electrician', 2500, .5], ['LB-EL-05', 'Alternator / starter replace', 'Auto Electrician', 2500, 3],
    ['LB-EL-06', 'SAM / FRM / CAS module replace & code', 'Master Technician', 3500, 2.5], ['LB-EL-07', 'Sensor replace (ABS, park, MAF, CKP)', 'Auto Electrician', 2500, 1],
    ['LB-EL-08', 'Headlight module / bulb (Xenon-LED)', 'Auto Electrician', 2500, 1.5], ['LB-EL-09', 'Key / comfort access programming', 'Master Technician', 3500, 1],
    ['LB-QC-01', 'Quality inspection & road test', 'Consultant / Advisor', 4000, .5], ['LB-HL-01', 'Helper assistance', 'Helper', 1200, 1]
  ].map(([code, desc, role, rate, hrs]) => ({ id: code, code, desc, role, rate, hrs }));
  D.parts = [
    ['MB-AC-1001', 'A/C Compressor Denso 6SEU14C', 'Mercedes C/E/GLC', 185000, 25, 'A-01', 2], ['BM-AC-1002', 'A/C Compressor Denso 7SEU17C', 'BMW 3/5/X1', 165000, 25, 'A-02', 2],
    ['MB-AC-1010', 'Condenser', 'Mercedes W205/W212', 42000, 20, 'A-03', 3], ['BM-AC-1011', 'Condenser', 'BMW F30/G30', 39500, 20, 'A-04', 2],
    ['UN-AC-1020', 'Receiver drier', 'Universal MB/BMW', 8500, 25, 'A-05', 6], ['UN-AC-1021', 'Expansion valve', 'Universal', 6800, 25, 'A-06', 6],
    ['MB-AC-1030', 'Blower motor', 'Mercedes W205', 54000, 20, 'A-07', 1], ['BM-AC-1031', 'Blower motor', 'BMW F30', 49000, 20, 'A-08', 1],
    ['UN-AC-1040', 'A/C pressure sensor', 'MB/BMW', 12500, 30, 'B-01', 8], ['UN-AC-1050', 'Refrigerant R134a (1 kg)', 'All', 3500, 20, 'B-02', 40, 365],
    ['UN-AC-1051', 'Refrigerant R1234yf (1 kg)', 'Newer MB/BMW', 9800, 20, 'B-03', 15, 24], ['UN-AC-1060', 'Compressor oil PAG46 (250 ml)', 'All', 1900, 25, 'B-04', 20, 12],
    ['UN-AC-1070', 'O-ring / seal kit', 'All', 2500, 30, 'B-05', 25], ['MB-EL-2001', 'AGM Battery 80Ah', 'Mercedes', 46000, 18, 'C-01', 3],
    ['BM-EL-2002', 'AGM Battery 90Ah', 'BMW', 52000, 18, 'C-02', 2], ['MB-EL-2010', 'Alternator (OEM)', 'Mercedes W205', 118000, 20, 'C-03', 1],
    ['BM-EL-2011', 'Starter motor', 'BMW F30', 96000, 20, 'C-04', 1], ['UN-EL-2020', 'Ignition coil', 'MB/BMW petrol', 14500, 25, 'C-05', 12],
    ['UN-EL-2021', 'Iridium spark plug', 'MB/BMW petrol', 3200, 30, 'C-06', 48], ['MB-EL-2030', 'SAM module (front)', 'Mercedes', 145000, 22, 'D-01', 1],
    ['BM-EL-2031', 'FRM footwell module', 'BMW', 128000, 22, 'D-02', 1], ['UN-EL-2040', 'ABS wheel speed sensor', 'MB/BMW', 11800, 30, 'D-03', 10],
    ['UN-EL-2041', 'MAF sensor', 'MB/BMW', 24500, 28, 'D-04', 5], ['UN-EL-2042', 'Crankshaft position sensor', 'MB/BMW', 16900, 28, 'D-05', 4],
    ['UN-EL-2050', 'Xenon bulb D1S', 'MB/BMW', 18500, 25, 'D-06', 6], ['UN-EL-2060', 'Wiring harness repair kit', 'Universal', 7500, 30, 'D-07', 10],
    ['UN-EL-2070', 'Fuse & relay kit', 'Universal', 4200, 30, 'D-08', 12], ['MB-EL-2080', 'Window regulator', 'Mercedes W205', 38000, 22, 'E-01', 2]
  ].map(([barcode, name, fits, cost, margin, rack, qty, exp]) => ({ id: barcode, barcode, name, fits, cost, margin, rack, qty, expiry: exp ? ymd(exp) : '' }));
  D.staff = [['s1', 'Ruwan (Master Tech)', 'Master Technician', 3500], ['s2', 'Suresh', 'Auto Electrician', 2500], ['s3', 'Kamal', 'AC Technician', 2200],
    ['s4', 'Prasad', 'Consultant / Advisor', 4000], ['s5', 'Nadeeka', 'Front Desk / Cashier', 0]].map(([id, name, role, rate]) => ({ id, name, role, rate }));
  D.tools = [
    ['Mercedes XENTRY + SDconnect C6', 'Software+Tool', 850000, 5, 250000, 25, 35000, -10], ['BMW ISTA+ / ICOM Next', 'Software+Tool', 780000, 5, 220000, 70, 30000, 15],
    ['A/C recovery & recharge machine (R134a)', 'Tool', 950000, 8, 0, null, 25000, 40], ['R1234yf recharge machine', 'Tool', 1150000, 8, 0, null, 28000, 5],
    ['Fluke 87V multimeter', 'Tool', 85000, 10, 0, null, 5000, 120], ['Battery tester / charger', 'Tool', 120000, 6, 0, null, 6000, 200],
    ['Thermal imaging camera', 'Tool', 320000, 7, 0, null, 8000, -3], ['Nitrogen leak test kit', 'Tool', 65000, 6, 0, null, 4000, 60]
  ].map(([name, type, cost, life, rc, rd, sc, sd]) => ({ id: uid(), name, type, cost, life, renewalCost: rc, renewalDate: rd == null ? '' : ymd(rd), serviceCost: sc, serviceDate: ymd(sd) }));
  D.defectTypes = [];
  [['Air Conditioning', ['Not cooling', 'Weak airflow', 'Water leak in cabin', 'Compressor noise', 'Blower not working', 'Bad smell', 'Gas leak']],
    ['Electronics', ['No start', 'Battery drain', 'Warning lights', 'ECU fault', 'Central locking', 'Window / sunroof', 'Headlight', 'Infotainment', 'Sensor fault']]]
    .forEach(([cat, l]) => l.forEach(name => D.defectTypes.push({ id: uid(), cat, name })));
  const nonAdmin = ['jobs.view'];
  D.roles = [
    { id: 'r_admin', name: 'Administrator', perms: ALL_PERMS.slice(), system: true },
    { id: 'r_adv', name: 'Service Advisor', perms: [...nonAdmin, 'jobs.create', 'jobs.edit', 'jobs.approve', 'qc.approve', 'billing.view', 'billing.manage', 'reports.view', 'inventory.view', 'tools.view'] },
    { id: 'r_tech', name: 'Technician', perms: [...nonAdmin, 'floor.work', 'inventory.view'] },
    { id: 'r_cash', name: 'Cashier', perms: [...nonAdmin, 'billing.view', 'release.approve'] },
    { id: 'r_store', name: 'Store Keeper', perms: [...nonAdmin, 'inventory.view', 'inventory.manage', 'tools.view'] }
  ];
  D.users = [
    ['admin', 'admin123', 'System Administrator', 'r_admin', ''], ['prasad', 'advisor123', 'Prasad', 'r_adv', 's4'], ['kamal', 'tech123', 'Kamal', 'r_tech', 's3'],
    ['nadeeka', 'cash123', 'Nadeeka', 'r_cash', 's5'], ['store', 'store123', 'Store Keeper', 'r_store', '']
  ].map(([username, password, name, roleId, staffId]) => ({ id: 'u_' + username, username, password, name, roleId, staffId, active: true }));
  return D;
}
function placeholder(label) {
  const c = document.createElement('canvas'); c.width = 240; c.height = 180; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 240, 180); g.addColorStop(0, '#c8d4ea'); g.addColorStop(1, '#8da3c9'); x.fillStyle = g; x.fillRect(0, 0, 240, 180);
  x.fillStyle = '#fff8'; x.font = 'bold 18px sans-serif'; x.textAlign = 'center'; x.fillText(label, 120, 96); return c.toDataURL('image/jpeg', .5);
}
const PHOTO_SLOTS = [['plate', 'No. plate'], ['front', 'Front'], ['left', 'Left side'], ['right', 'Right side'], ['back', 'Back'], ['hood', 'Hood / Bonnet'], ['dicky', 'Dicky']];
const STATUS = ['Draft', 'Open', 'In Progress', 'Awaiting Parts', 'QC', 'Ready', 'Invoiced', 'Released'];
function newJob(vehicleId, clientId, o = {}) {
  const j = Object.assign({
    id: uid(), no: nextNo('JC'), vehicleId, clientId, cluster: 0, complaint: '', repairTime: 0, promised: '', mechanicId: '', advisorId: 's4', status: 'Draft',
    createdAt: nowISO(), photos: {}, extras: [], checklist: { scratches: false, dents: false, carpets: 4, licenceExp: '', insuranceExp: '', notes: '' },
    defects: [], parts: [], labour: [], billing: { discount: 0, otherTax: 0 }, approved: null, techDone: null, qc: null, release: null, history: [], notified: []
  }, o);
  DB.jobs.push(j); return j;
}
function seedJobs() {
  const U = DB.users[1]; sessionStorage.setItem(SS, U.id);
  const photos = n => { const p = {}; PHOTO_SLOTS.slice(0, n).forEach(([k, l]) => p[k] = placeholder(l)); return p; };
  const defect = (cat, desc, hours, state = 'Open', sev = 'Medium') => ({ id: uid(), cat, desc, severity: sev, hours, state });
  const lab = (code, staffId, hours) => { const m = DB.labour.find(x => x.code === code); return { id: uid(), code, desc: m.desc, staffId, hours: hours ?? m.hrs, rate: m.rate }; };
  const pl = (j, id, q) => addPart(j, part(id), q, true);
  const mk = (plate, status, o) => { const v = DB.vehicles.find(x => x.plate === plate); const j = newJob(v.id, v.clientId, Object.assign({ status, cluster: v.cluster }, o)); logJob(j, 'Job card created'); return j; };

  let j = mk('CAA-1234', 'In Progress', { complaint: 'A/C not cooling, compressor noise', repairTime: 8, promised: ymd(2), mechanicId: 's3', photos: photos(7), approved: { by: 'Prasad', at: nowISO() } });
  j.defects = [defect('Air Conditioning', 'Not cooling', 4, 'Open', 'High'), defect('Air Conditioning', 'Compressor noise', 1, 'Closed')];
  j.labour = [lab('LB-AC-02', 's3'), lab('LB-EL-01', 's1')]; pl(j, 'MB-AC-1001', 1); pl(j, 'UN-AC-1050', 2); pl(j, 'UN-AC-1070', 1); logJob(j, 'Maintenance started');

  j = mk('CAE-7890', 'Open', { complaint: 'Battery drain overnight and warning lights', repairTime: 5, promised: ymd(4), mechanicId: 's2', photos: photos(3), approved: { by: 'Prasad', at: nowISO() } });
  j.defects = [defect('Electronics', 'Battery drain', 2), defect('Electronics', 'Warning lights', 1.5)];
  j.checklist = { scratches: true, dents: false, carpets: 4, licenceExp: ymd(18), insuranceExp: ymd(200), notes: 'Minor scratch on rear bumper' };

  j = mk('CAC-9012', 'QC', { complaint: 'Left headlight flickering', repairTime: 3, promised: ymd(1), mechanicId: 's2', photos: photos(7), approved: { by: 'Prasad', at: nowISO() }, techDone: { by: 'Kamal', at: nowISO() } });
  j.defects = [defect('Electronics', 'Headlight', 1.5, 'Closed')]; j.labour = [lab('LB-EL-08', 's2')]; pl(j, 'UN-EL-2050', 1);

  j = mk('CAD-3456', 'Awaiting Parts', { complaint: 'Blower motor not working', repairTime: 6, promised: ymd(5), mechanicId: 's3', photos: photos(7), approved: { by: 'Prasad', at: nowISO() } });
  j.defects = [defect('Air Conditioning', 'Blower not working', 3.5)]; j.labour = [lab('LB-AC-04', 's3')];

  j = mk('CAF-2345', 'Invoiced', { complaint: 'Gas leak – recharge after leak repair', repairTime: 4, promised: ymd(0), mechanicId: 's3', photos: photos(7), approved: { by: 'Prasad', at: nowISO() }, techDone: { by: 'Kamal', at: nowISO() }, qc: { by: 'Prasad', at: nowISO(), notes: 'Road test OK' } });
  j.defects = [defect('Air Conditioning', 'Gas leak', 2.5, 'Closed')]; j.labour = [lab('LB-AC-03', 's3'), lab('LB-AC-01', 's3'), lab('LB-QC-01', 's4')];
  pl(j, 'BM-AC-1011', 1); pl(j, 'UN-AC-1020', 1); pl(j, 'UN-AC-1051', 2); pl(j, 'UN-AC-1070', 1);
  j.billing.discount = 5000; makeDoc(j, 'BILL', true);

  mk('CAB-5678', 'Draft', { complaint: 'Central locking not responding', repairTime: 2 });
  sessionStorage.removeItem(SS);
}

/* ========= business logic ========= */
function addPart(j, p, qty, silent) {
  if (qty <= 0) return false;
  if (p.qty < qty) { if (!silent) toast(`Only ${p.qty} in stock for ${p.name}`, 'err'); return false; }
  p.qty -= qty;
  j.parts.push({ id: uid(), partId: p.id, barcode: p.barcode, name: p.name, qty, cost: p.cost, margin: p.margin, returned: false, reason: '', at: nowISO() });
  DB.moves.unshift({ id: uid(), partId: p.id, type: 'OUT', qty, unitCost: p.cost, jobId: j.id, date: today(), reason: 'Allocated to ' + j.no, by: (curUser() || { name: 'System' }).name });
  logJob(j, `Part allocated: ${p.name} × ${qty}`); return true;
}
function returnPart(j, line, reason) {
  line.returned = true; line.reason = reason; const p = part(line.partId); if (p) p.qty += line.qty;
  DB.moves.unshift({ id: uid(), partId: line.partId, type: 'RETURN', qty: line.qty, unitCost: line.cost, jobId: j.id, date: today(), reason: reason + ' – ' + j.no, by: curUser().name });
  logJob(j, `Part returned: ${line.name} × ${line.qty} (${reason})`);
}
function calc(j, discount = j.billing.discount, otherTax = j.billing.otherTax) {
  const parts = j.parts.filter(p => !p.returned).map(p => { const unit = r2(p.cost * (1 + p.margin / 100)); return { name: p.name, qty: p.qty, cost: p.cost, margin: p.margin, unit, total: r2(unit * p.qty) }; });
  const labour = j.labour.map(l => ({ desc: l.desc, who: staff(l.staffId).name || '', hours: l.hours, rate: l.rate, total: r2(l.hours * l.rate) }));
  const partsTotal = r2(parts.reduce((a, x) => a + x.total, 0)), labourTotal = r2(labour.reduce((a, x) => a + x.total, 0));
  const sub = r2(partsTotal + labourTotal), disc = Math.min(+discount || 0, sub), taxable = r2(sub - disc), vat = r2(taxable * DB.company.vat / 100), other = +otherTax || 0;
  return { parts, labour, partsTotal, labourTotal, sub, discount: disc, taxable, vatPct: DB.company.vat, vat, other, grand: r2(taxable + vat + other) };
}
function makeDoc(j, type, final) {
  let d = DB.bills.find(b => b.jobId === j.id && b.type === type && b.status === 'Draft');
  if (!d) { d = { id: uid(), jobId: j.id, type, status: 'Draft', no: '', date: today(), payment: { status: 'Unpaid' } }; DB.bills.push(d); }
  d.snap = calc(j); d.date = today();
  if (final) { d.status = 'Final'; d.no = nextNo(type === 'BILL' ? 'INV' : 'QT'); if (type === 'BILL') { j.status = 'Invoiced'; } logJob(j, `${type === 'BILL' ? 'Bill' : 'Quotation'} ${d.no} created`); }
  else logJob(j, `${type === 'BILL' ? 'Bill' : 'Quotation'} draft saved`);
  return d;
}

/* ========= UI helpers ========= */
let _sf; function savedFlash() { let e = $('#savedf'); if (!e) { e = document.createElement('div'); e.id = 'savedf'; e.textContent = '✓ Saved'; document.body.appendChild(e); } e.classList.add('show'); clearTimeout(_sf); _sf = setTimeout(() => e.classList.remove('show'), 1300); }
function toast(msg, type = '') { const t = document.createElement('div'); t.className = 'toast ' + type; t.textContent = msg; $('#toasts').appendChild(t); setTimeout(() => t.remove(), 3800); }
function modal(html, wide) { closeModal(); const o = document.createElement('div'); o.className = 'ov'; o.id = 'modal'; o.innerHTML = `<div class="modal ${wide ? 'wide' : ''}">${html}</div>`; o.addEventListener('mousedown', e => { if (e.target === o) closeModal(); }); document.body.appendChild(o); return o; }
function closeModal() { const m = $('#modal'); if (m) m.remove(); if (window._qr) { try { window._qr.stop(); } catch (e) { } window._qr = null; } }
function confirmBox(msg, cb) { const m = modal(`<h2>Please confirm</h2><p>${msg}</p><div class="actions"><button class="btn sec" data-act="closeModal">Cancel</button><button class="btn bad" id="cfOk">Confirm</button></div>`); $('#cfOk', m).onclick = () => { closeModal(); cb(); }; }
function optHtml(opts, v) { return opts.map(x => { const [ov, ol] = Array.isArray(x) ? x : [x, x]; return `<option value="${esc(ov)}" ${String(ov) === String(v) ? 'selected' : ''}>${esc(ol)}</option>`; }).join(''); }
/* bound field: data-b="ctx.key" */
function F(c, obj, k, label, o = {}) {
  const v = obj[k] ?? '', dis = o.ro ? 'disabled' : '', b = `data-b="${c}.${k}"`;
  let inner;
  if (o.opts) inner = `<select ${b} ${dis}>${optHtml(o.opts, v)}</select>`;
  else if (o.type === 'textarea') inner = `<textarea ${b} rows="3" ${dis}>${esc(v)}</textarea>`;
  else if (o.type === 'checkbox') return `<label class="chk ${o.cls || ''}"><input type="checkbox" ${b} ${v ? 'checked' : ''} ${dis}> ${label}</label>`;
  else inner = `<input ${b} type="${o.type || 'text'}" value="${esc(v)}" ${o.step ? `step="${o.step}"` : ''} ${o.ph ? `placeholder="${esc(o.ph)}"` : ''} ${dis}>`;
  return `<label class="f ${o.cls || ''}"><span>${label}</span>${inner}</label>`;
}
function bind(root, ctx, cb) {
  $$('[data-b]', root).forEach(el => el.addEventListener('change', () => {
    const [c, k] = el.dataset.b.split('.'); if (!ctx[c]) return;
    ctx[c][k] = el.type === 'checkbox' ? el.checked : el.type === 'number' ? (el.value === '' ? 0 : parseFloat(el.value)) : el.value;
    save(); savedFlash(); if (cb) cb(c, k);
  }));
}
/* generic form modal */
function formModal(title, fields, vals, onSave) {
  const body = fields.map(f => {
    const v = vals[f.k] ?? (f.def ?? '');
    if (f.t === 'checkbox') return `<label class="chk"><input type="checkbox" name="${f.k}" ${v ? 'checked' : ''}> ${f.l}</label>`;
    let i;
    if (f.o) i = `<select name="${f.k}">${optHtml(f.o, v)}</select>`;
    else if (f.t === 'textarea') i = `<textarea name="${f.k}" rows="3">${esc(v)}</textarea>`;
    else i = `<input name="${f.k}" type="${f.t || 'text'}" value="${esc(v)}" ${f.t === 'number' ? 'step="any"' : ''} ${f.ph ? `placeholder="${esc(f.ph)}"` : ''}>`;
    return `<label class="f ${f.wide ? 'wide' : ''}"><span>${f.l}${f.req ? ' *' : ''}</span>${i}</label>`;
  }).join('');
  const m = modal(`<h2>${title}</h2><form id="fm"><div class="grid" style="grid-template-columns:1fr 1fr">${body}</div><div class="actions"><button type="button" class="btn sec" data-act="closeModal">Cancel</button><button class="btn">Save</button></div></form>`);
  $('#fm', m).onsubmit = e => {
    e.preventDefault(); const out = {};
    for (const f of fields) {
      const el = $(`[name="${f.k}"]`, m); let v = f.t === 'checkbox' ? el.checked : el.value.trim();
      if (f.t === 'number') v = v === '' ? 0 : parseFloat(v);
      if (f.req && (v === '' || v == null)) { toast(`${f.l} is required`, 'err'); return; }
      out[f.k] = v;
    }
    if (onSave(out) !== false) closeModal();
  };
}
function printHTML(html) { $('#printArea').innerHTML = html; window.print(); }
function scanCamera(cb) {
  const m = modal(`<h2>Scan barcode</h2><div id="qrbox" style="width:100%"></div><p class="mut">Point the camera at the part barcode.</p><div class="actions"><button class="btn sec" data-act="closeModal">Close</button></div>`);
  const start = () => { window._qr = new Html5Qrcode('qrbox'); window._qr.start({ facingMode: 'environment' }, { fps: 10, qrbox: 250 }, t => { closeModal(); cb(t); }).catch(() => toast('Camera not available on this device', 'err')); };
  if (window.Html5Qrcode) return start();
  const s = document.createElement('script'); s.src = 'https://unpkg.com/html5-qrcode'; s.onload = start; s.onerror = () => { closeModal(); toast('Could not load scanner (offline?). Type the barcode instead.', 'err'); }; document.head.appendChild(s);
}
const waLink = (mobile, text) => { let n = String(mobile || '').replace(/\D/g, ''); if (n.startsWith('0')) n = '94' + n.slice(1); return `https://wa.me/${n}?text=${encodeURIComponent(text)}`; };
function pill(s) { return `<span class="pill s-${slug(s)}">${esc(s)}</span>`; }
function expBadge(d, soon = 30) { const n = daysTo(d); if (n == null) return '<span class="mut">—</span>'; if (n < 0) return `<span class="pill bad">${fmtD(d)} · overdue ${-n}d</span>`; if (n <= soon) return `<span class="pill warn">${fmtD(d)} · ${n}d left</span>`; return `<span class="pill ok">${fmtD(d)}</span>`; }

/* ========= documents (bill / quotation / gate pass) ========= */
function docHeader(title, no, extra = '') {
  const c = DB.company;
  return `<div class="dh"><div><img src="assets/logo.jpg" alt=""><div><b>${esc(c.name)}</b><br>${esc(c.address)}<br>${esc(c.phone)}${c.email ? '<br>' + esc(c.email) : ''}</div></div>
  <div class="right"><h1>${title}</h1><b>${esc(no || 'DRAFT')}</b><br>Date: ${fmtD(extra || today())}</div></div>`;
}
function billHTML(d) {
  const j = job(d.jobId), v = veh(j.vehicleId), c = cli(j.clientId), s = d.snap, cur = DB.company.currency;
  const title = d.type === 'BILL' ? 'TAX INVOICE' : 'QUOTATION';
  return `<div class="doc">${docHeader(title, d.no, d.date)}${d.status === 'Draft' ? '<p class="watermark">DRAFT – NOT FINAL</p>' : ''}
  <div class="two"><div><b>Client</b><br>${esc(c.name)}<br>${esc(c.address)}<br>${esc(c.mobile)}</div>
  <div><b>Vehicle</b><br>Plate: <b>${esc(v.plate)}</b><br>${esc(v.make)} ${esc(v.model)} (${esc(v.year)})<br>Job: ${esc(j.no)}</div></div>
  <table><tr><th>Spare part</th><th class="right">Qty</th><th class="right">Unit price</th><th class="right">Total</th></tr>
  ${s.parts.map(p => `<tr><td>${esc(p.name)}</td><td class="right">${p.qty}</td><td class="right">${money(p.unit)}</td><td class="right">${money(p.total)}</td></tr>`).join('') || '<tr><td colspan="4">—</td></tr>'}</table><br>
  <table><tr><th>Labour</th><th>Technician</th><th class="right">Hours</th><th class="right">Rate/hr</th><th class="right">Total</th></tr>
  ${s.labour.map(l => `<tr><td>${esc(l.desc)}</td><td>${esc(l.who)}</td><td class="right">${l.hours}</td><td class="right">${money(l.rate)}</td><td class="right">${money(l.total)}</td></tr>`).join('') || '<tr><td colspan="5">—</td></tr>'}</table><br>
  <table class="tot" style="width:320px;margin-left:auto">
  <tr><td>Parts total</td><td class="right">${money(s.partsTotal)}</td></tr><tr><td>Labour total</td><td class="right">${money(s.labourTotal)}</td></tr>
  <tr><td>Sub total</td><td class="right">${money(s.sub)}</td></tr><tr><td>(−) Discount</td><td class="right">${money(s.discount)}</td></tr>
  <tr><td>VAT ${s.vatPct}%</td><td class="right">${money(s.vat)}</td></tr><tr><td>Other taxes</td><td class="right">${money(s.other)}</td></tr>
  <tr class="g"><td>GRAND TOTAL (${cur})</td><td class="right">${money(s.grand)}</td></tr></table>
  ${d.type === 'BILL' ? `<p>Payment status: <b>${esc(d.payment.status)}</b></p>` : '<p class="mut">This quotation is an estimate and valid for 14 days.</p>'}
  <div class="sig"><div>Prepared by</div><div>Client signature</div></div></div>`;
}
function gatePassHTML(j) {
  const v = veh(j.vehicleId), c = cli(j.clientId), r = j.release;
  return `<div class="doc">${docHeader('GATE PASS', r.gp, r.at.slice(0, 10))}
  <div class="two"><div><b>Client</b><br>${esc(c.name)}<br>${esc(c.mobile)}</div><div><b>Vehicle</b><br>Plate: <b style="font-size:20px">${esc(v.plate)}</b><br>${esc(v.make)} ${esc(v.model)}<br>Job: ${esc(j.no)}</div></div>
  <p>Release basis: <b>${r.mode === 'Paid' ? 'Payment received' : 'Approved without payment'}</b>${r.reason ? ' – ' + esc(r.reason) : ''}<br>Authorised by: ${esc(r.by)}</p>
  <p>The above vehicle is authorised to leave the premises.</p><div class="sig"><div>Authorised by</div><div>Security</div><div>Client signature</div></div></div>`;
}
function showDoc(html) { modal(`<div id="docv">${html}</div><div class="actions"><button class="btn sec" data-act="closeModal">Close</button><button class="btn" id="pr">Print</button></div>`, true); $('#pr').onclick = () => printHTML(html); }
