/* Lõi sketch: trạng thái, tiện ích, router, lớp phủ (sheet, dialog, toast, menu, popover), biểu đồ SVG, khung, thanh công cụ sketch. */
var LS_KEY = 'inventory_sketch_v3';
var DB, SK;
var ui = { page: {}, menu: null, pop: null, form: null, dlg: null, stock: { f: 'all', q: '', cat: '' }, ledger: { from: '', to: '' }, prod: { q: '', f: 'active', cat: '' }, orders: { q: '', f: 'all' }, docs: {}, cust: { q: '', sort: 'spent' }, cart: null, doc: null, rep: { by: 'rev' }, dash: { q: '' }, rng: { dash: { k: '7d', from: '', to: '' }, rep: { k: 'month', from: '', to: '' }, orders: { k: 'all', from: '', to: '' } }, psTab: 'info', docErr: {}, catErr: '', cat: { edit: 0, add: false }, sbOpen: false, count: null, gs: { q: '', idx: 0 }, gsMobile: false, print: null, signBusy: false, showPw: false };
var A = {};   // hành động (data-act)
var V = {};   // màn hình theo path
var AUTH = ['/sign-in'];

function defSK() { return { mode:'light', state:'ok', signedIn:true, collapsed:false, onboard:false, barOpen:false, ob:{p:false,n:false,s:false} }; }
function load() {
  try {
    var stored=JSON.parse(localStorage.getItem(LS_KEY)||localStorage.getItem('inventory_sketch_v2'));
    if(stored?.DB) {
      DB=stored.DB;
      SK=Object.assign(defSK(),stored.SK);
      if(!DB.account) {
        var keeper=DB.members?.find(function(member){return member.role==='owner';});
        DB.account={name:keeper?.name||'Nguyễn Minh An',login:keeper?.login||'demo',password:keeper?.password||'demo123'};
        if(stored.SK?.login&&stored.SK.login!==DB.account.login)SK.signedIn=false;
      }
      DB.shopInfo ||= {address:'',phone:'',footer:'',size:'k80'};
      DB.promotions ||= [];
      DB.loyalty ||= {enabled:true,per:10000};
      return;
    }
  } catch (e) { /* Tiếp tục bằng dữ liệu mẫu. */ }
  DB=buildSeed();SK=defSK();
}
function save() {
  localStorage.setItem(LS_KEY,JSON.stringify({DB:DB,SK:SK}));
}
function resetData() {
  var mode=SK.mode;
  DB=buildSeed();SK=defSK();SK.mode=mode;
  ui.cart=null;ui.doc=null;ui.count=null;ui.pendingCount=null;ui.form=null;ui.pop=null;
  save();
}

/* ---- tiện ích ---- */
function $(s, r) { return (r || document).querySelector(s); }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function fmtN(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
function vnd(n) { return (n < 0 ? '-' : '') + fmtN(Math.abs(n)) + ' ₫'; }
function sgn(n) { return n > 0 ? '+' + fmtN(n) : n < 0 ? '-' + fmtN(-n) : '0'; }
function p2(n) { return ('0' + n).slice(-2); }
function fd(ts) { var d = new Date(ts); return p2(d.getDate()) + '/' + p2(d.getMonth() + 1) + '/' + d.getFullYear(); }
function fdt(ts) { var d = new Date(ts); return fd(ts) + ' ' + p2(d.getHours()) + ':' + p2(d.getMinutes()); }
function isoDay(ts) { var d = new Date(ts); return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); }
function parseIso(s) { var a = s.split('-'); return new Date(+a[0], +a[1] - 1, +a[2]).getTime(); }
function norm(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd'); }
function me() { return DB.account.name; }
function nowTs() { var n = new Date(); var t = TODAY0 + (n.getHours() * 60 + n.getMinutes()) * 60000; t = Math.max(t, DB.lastTs + 60000); DB.lastTs = t; return t; }
function prod(id) { return DB.products.filter(function (p) { return p.id === id; })[0]; }
function cust(id) { return DB.customers.filter(function (c) { return c.id === id; })[0]; }
function byId(list, id) { return list.filter(function (x) { return x.id === +id; })[0]; }
function catName(id) { var c = DB.categories.filter(function (c) { return c.id === id; })[0]; return c ? c.name : 'Chưa phân loại'; }
function supName(id) { var c = DB.suppliers.filter(function (c) { return c.id === id; })[0]; return c ? c.name : '-'; }
function stStatus(p) { return p.qty <= 0 ? 'out' : p.qty <= p.thr ? 'low' : 'ok'; }
function lowCount() { return DB.products.filter(function (p) { return p.active && stStatus(p) !== 'ok'; }).length; }
function openCounts() { return DB.counts.filter(function (c) { return c.status === 'open'; }).length; }
function stBadge(p) { var s = stStatus(p); return s === 'out' ? '<span class="badge danger">Hết hàng</span>' : s === 'low' ? '<span class="badge warn">Sắp hết</span>' : ''; }
function badge(t, k) { return '<span class="badge ' + (k || '') + '">' + esc(t) + '</span>'; }
function parseMoney(v) { var s = String(v == null ? '' : v).replace(/\D/g, ''); return s === '' ? null : parseInt(s, 10); }
function money(n) { return n == null ? '' : fmtN(n); }
function initial(name) { var w = name.replace(/\(.*\)/, '').trim().split(/\s+/); return (w[0] ? w[0][0] : '?').toUpperCase(); }
function lastWord(name) { var w = name.trim().split(/\s+/); return w[w.length - 1]; }
function lav(name, idx, extra) { return '<span class="lav ' + (extra || '') + ' av' + ((idx || 0) % 6) + '" aria-hidden="true">' + esc(initial(lastWord(name))) + '</span>'; }
function fmtPhone(p) { p = String(p || ''); return p.length === 10 ? p.slice(0, 4) + ' ' + p.slice(4, 7) + ' ' + p.slice(7) : p.length === 11 ? p.slice(0, 4) + ' ' + p.slice(4, 8) + ' ' + p.slice(8) : p; }
function pctTxt(n) { return (Math.round(n * 10) / 10).toString().replace('.', ','); }
function shortVnd(n) { return n<0?'-'+shortVnd(-n):n >= 1e6 ? (Math.round(n / 1e5) / 10).toString().replace('.', ',') + ' tr' : n >= 1000 ? Math.round(n / 1000) + 'k' : String(Math.round(n)); }

var ICONS = {
  dash: '<rect width="7" height="9" x="3" y="3" rx="1"/><rect width="7" height="5" x="14" y="3" rx="1"/><rect width="7" height="9" x="14" y="12" rx="1"/><rect width="7" height="5" x="3" y="16" rx="1"/>',
  cart: '<circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"/>',
  receipt: '<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"/><path d="M14 8H8"/><path d="M16 12H8"/><path d="M13 16H8"/>',
  boxes: '<path d="M2.97 12.92A2 2 0 0 0 2 14.63v3.24a2 2 0 0 0 .97 1.71l3 1.8a2 2 0 0 0 2.06 0L12 19v-5.5l-5-3-4.03 2.42Z"/><path d="m7 16.5-4.74-2.85"/><path d="m7 16.5 5-3"/><path d="M7 16.5v5.17"/><path d="M12 13.5V19l3.97 2.38a2 2 0 0 0 2.06 0l3-1.8a2 2 0 0 0 .97-1.71v-3.24a2 2 0 0 0-.97-1.71L17 10.5l-5 3Z"/><path d="m17 16.5-5-3"/><path d="m17 16.5 4.74-2.85"/><path d="M17 16.5v5.17"/><path d="M7.97 4.42A2 2 0 0 0 7 6.13v4.37l5 3 5-3V6.13a2 2 0 0 0-.97-1.71l-3-1.8a2 2 0 0 0-2.06 0l-3 1.8Z"/><path d="M12 8 7.26 5.15"/><path d="m12 8 4.74-2.85"/><path d="M12 13.5V8"/>',
  swap: '<path d="M8 3 4 7l4 4"/><path d="M4 7h16"/><path d="m16 21 4-4-4-4"/><path d="M20 17H4"/>',
  clip: '<rect width="8" height="4" x="8" y="2" rx="1" ry="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="m9 14 2 2 4-4"/>',
  pkg: '<path d="m7.5 4.27 9 5.15"/><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/>',
  tags: '<path d="m15 5 6.3 6.3a2.4 2.4 0 0 1 0 3.4L17 19"/><path d="M9.586 5.586A2 2 0 0 0 8.172 5H3a1 1 0 0 0-1 1v5.172a2 2 0 0 0 .586 1.414L8.29 18.29a2.426 2.426 0 0 0 3.42 0l3.58-3.58a2.426 2.426 0 0 0 0-3.42z"/><circle cx="6.5" cy="9.5" r=".5" fill="currentColor"/>',
  chart: '<path d="M21.21 15.89A10 10 0 1 1 8 2.83"/><path d="M22 12A10 10 0 0 0 12 2v10z"/>',
  gear: '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
  plus: '<path d="M5 12h14"/><path d="M12 5v14"/>', minus: '<path d="M5 12h14"/>',
  x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>', search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  more: '<circle cx="12" cy="12" r="1"/><circle cx="12" cy="5" r="1"/><circle cx="12" cy="19" r="1"/>',
  trash: '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>',
  pencil: '<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/>',
  dl: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/>',
  copy: '<rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  panel: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M9 3v18"/>',
  store: '<path d="m2 7 4.41-4.41A2 2 0 0 1 7.83 2h8.34a2 2 0 0 1 1.42.59L22 7"/><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><path d="M15 22v-4a2 2 0 0 0-2-2h-2a2 2 0 0 0-2 2v4"/><path d="M2 7h20"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
  moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
  down: '<path d="m6 9 6 6 6-6"/>', left: '<path d="m15 18-6-6 6-6"/>', right: '<path d="m9 18 6-6-6-6"/>',
  updown: '<path d="m7 15 5 5 5-5"/><path d="m7 9 5-5 5 5"/>',
  menu: '<path d="M4 12h16"/><path d="M4 6h16"/><path d="M4 18h16"/>',
  userplus: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><line x1="19" x2="19" y1="8" y2="14"/><line x1="22" x2="16" y1="11" y2="11"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  user: '<circle cx="12" cy="8" r="5"/><path d="M20 21a8 8 0 0 0-16 0"/>',
  sliders: '<path d="M14 17H5"/><path d="M19 7h-9"/><circle cx="17" cy="17" r="3"/><circle cx="7" cy="7" r="3"/>',
  alert: '<circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/>',
  inbox: '<polyline points="22 12 16 12 14 15 10 15 8 12 2 12"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>',
  lock: '<rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  up: '<polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/><polyline points="16 7 22 7 22 13"/>',
  dn: '<polyline points="22 17 13.5 8.5 8.5 13.5 2 7"/><polyline points="16 17 22 17 22 11"/>',
  cal: '<path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/><path d="M8 14h.01"/><path d="M12 14h.01"/><path d="M16 14h.01"/><path d="M8 18h.01"/><path d="M12 18h.01"/><path d="M16 18h.01"/>',
  bell: '<path d="M10.268 21a2 2 0 0 0 3.464 0"/><path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326"/>',
  print: '<path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M6 9V3a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v6"/><rect x="6" y="14" width="12" height="8" rx="1"/>',
  eye: '<path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/>',
  eyeoff: '<path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49"/><path d="M14.084 14.158a3 3 0 0 1-4.242-4.242"/><path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143"/><path d="m2 2 20 20"/>',
  dollar: '<circle cx="12" cy="12" r="10"/><path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8"/><path d="M12 18V6"/>',
  percent: '<path d="M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76Z"/><path d="m15 9-6 6"/><path d="M9 9h.01"/><path d="M15 15h.01"/>',
  rtext: '<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"/><path d="M14 8H8"/><path d="M16 12H8"/><path d="M13 16H8"/>',
  wallet: '<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>'
};
function ico(n, c) { return '<svg class="ico ' + (c || '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[n] || '') + '</svg>'; }

/* ---- router ---- */
function route() {
  var raw=location.hash.replace(/^#/,'')||'/', split=raw.indexOf('?');
  var path=(split<0?raw:raw.slice(0,split)).replace(/(.+)\/$/,'$1');
  var q=Object.fromEntries(new URLSearchParams(split<0?'':raw.slice(split+1)));
  var storageTabs={products:'/products',catalog:'/catalog',docs:'/stock/docs',counts:'/stock/counts'};
  if(path==='/stock'&&Object.hasOwn(storageTabs,q.tab)){
    path=storageTabs[q.tab];delete q.tab;
  }
  return {path:path,q:q};
}
function mkHash(path, q) { var s = Object.keys(q || {}).filter(function (k) { return q[k] !== '' && q[k] != null; }).map(function (k) { return k + '=' + encodeURIComponent(q[k]); }).join('&'); return '#' + path + (s ? '?' + s : ''); }
function go(path, q) { location.hash = mkHash(path, q); }
function setQ(patch) { var r = route(); var q = Object.assign({}, r.q, patch); history.replaceState(null, '', mkHash(r.path, q)); render(); }

/* ---- thông báo, hộp thoại, sheet, menu ---- */
function toast(msg, err) {
  var el = document.createElement('div'); el.className = 'toast' + (err ? ' err' : ''); el.textContent = msg; el.setAttribute('role', 'status');
  $('#toasts').appendChild(el); setTimeout(function () { el.remove(); }, 3200);
}
function openDialog(o) { // {title, desc, ok, danger, input, html, wide, buttons:[{label, primary, danger, run}], onOk(val) -> false giữ mở}
  ui.dlg = o; var r = $('#dialog-root');
  var btns;
  if (o.buttons) btns = o.buttons.map(function (b, i) { return '<button class="btn ' + (b.primary ? 'primary' : b.danger ? 'danger' : '') + '" data-act="dlgBtn" data-i="' + i + '">' + esc(b.label) + '</button>'; }).join('');
  else btns = (o.noCancel ? '' : '<button class="btn" data-act="dlgCancel">' + esc(o.cancel || 'Huỷ') + '</button>') + (o.ok === null ? '' : '<button class="btn ' + (o.danger ? 'danger' : 'primary') + '" data-act="dlgOk">' + esc(o.ok || 'Đồng ý') + '</button>');
  r.innerHTML = '<div class="overlay d" data-act="dlgCancel"></div><div class="dialog ' + (o.wide ? 'wide' : '') + '" role="dialog" aria-modal="true" aria-label="' + esc(o.title) + '"><h3>' + esc(o.title) + '</h3>' +
    (o.desc ? '<p class="muted" style="margin:0">' + o.desc + '</p>' : '') + (o.html || '') +
    (o.input ? '<div class="field" style="margin-top:16px"><label for="dlg-in">' + esc(o.input.label) + '</label><textarea class="input" id="dlg-in" placeholder="' + esc(o.input.placeholder || '') + '"></textarea><p class="err" id="dlg-err"></p></div>' : '') +
    '<div class="btns">' + btns + '</div></div>';
  var i = $('#dlg-in'); if (i) i.focus();
}
function closeDialog() { ui.dlg = null; $('#dialog-root').innerHTML = ''; }
A.dlgCancel = function () { var d = ui.dlg; closeDialog(); if (d && d.onCancel) d.onCancel(); };
A.dlgBtn = function (el) { var d = ui.dlg; if (!d) return; var b = d.buttons[+el.dataset.i]; var r = b.run ? b.run() : null; if (r !== false) closeDialog(); };
A.dlgOk = function () {
  var d = ui.dlg; if (!d) return; var v = null;
  if (d.input) { v = $('#dlg-in').value.trim(); if (!v) { $('#dlg-err').textContent = d.input.error || 'Hãy nhập lý do.'; return; } }
  var r = d.onOk ? d.onOk(v) : null; if (r !== false) closeDialog();
};

var sheetKey = '';
function openForm(o) { ui.form = o; sheetKey = ''; syncSheet(); var f = $('#sheet-root input:not([type=hidden]), #sheet-root select'); if (f) f.focus(); }
function closeForm() { ui.form = null; sheetKey = ''; syncSheet(); }
function closeSheet() { if (ui.form) { closeForm(); return; } var r = route(); var q = Object.assign({}, r.q); delete q.id; delete q.p; history.pushState(null, '', mkHash(r.path, q)); render(); }
A.closeSheet = closeSheet;
function syncSheet() {
  var root = $('#sheet-root');
  var s = ui.form ? { key: 'form:' + ui.form.key, o: ui.form } : routeSheet();
  if (!s) { root.innerHTML = ''; sheetKey = ''; return; }
  if (ui.form && sheetKey === s.key) return; // form: không vẽ lại khi đang nhập
  var o = s.o, inner = '<div class="sheet-h"><div class="sp"><h3>' + esc(o.title) + '</h3>' + (o.desc ? '<p>' + o.desc + '</p>' : '') + '</div><button class="btn ghost icon sm" data-act="closeSheet" aria-label="Đóng">' + ico('x') + '</button></div><div class="sheet-b">' + o.body + '</div>' + (o.foot ? '<div class="sheet-f">' + o.foot + '</div>' : '');
  if (sheetKey === s.key && root.firstChild) { var panel = $('.sheet', root); var sc = $('.sheet-b', root).scrollTop; panel.innerHTML = inner; $('.sheet-b', root).scrollTop = sc; return; }
  sheetKey = s.key;
  root.innerHTML = '<div class="overlay" data-act="closeSheet"></div><aside class="sheet ' + (o.wide ? 'wide' : '') + '" role="dialog" aria-modal="true" aria-label="' + esc(o.title) + '">' + inner + '</aside>';
}
function routeSheet() {
  var r = route(), q = r.q;
  if (r.path === '/sales' && q.id) { var o = byId(DB.orders, q.id); if (o) return { key: 'order:' + o.id, o: orderSheet(o) }; }
  if (r.path === '/customers' && q.id) { var c = cust(+q.id); if (c) return { key: 'cust:' + c.id, o: custSheet(c) }; }
  if (r.path === '/stock/docs' && q.id) { var d = byId(DB.docs, q.id); if (d) return { key: 'doc:' + d.id, o: docSheet(d) }; }
  if ((r.path === '/stock' || r.path === '/products') && q.p) { var p = prod(+q.p); if (p) return { key: 'prod:' + p.id, o: productSheet(p) }; }
  return null;
}
function showMenu(btn, items, opt) { var b = btn.getBoundingClientRect(); opt = opt || {}; ui.menu = { items: items, x: opt.right ? Math.min(b.right + 8, window.innerWidth - 208) : Math.max(8, Math.min(b.right - 192, window.innerWidth - 208)), y: opt.right ? b.top : b.bottom + 4 }; renderMenu(); }
function renderMenu() {
  var r = $('#menu-root'); if (!ui.menu) { r.innerHTML = ''; return; }
  var m = ui.menu; var top = m.y; if (top + m.items.length * 40 + 12 > window.innerHeight) top = Math.max(8, top - m.items.length * 40 - 48);
  r.innerHTML = '<div class="menu" style="left:' + m.x + 'px;top:' + top + 'px" role="menu">' + m.items.map(function (i, ix) { return '<button role="menuitem" class="' + (i.danger ? 'dng' : '') + '" data-act="menuPick" data-i="' + ix + '">' + (i.icon ? ico(i.icon, 's') : '') + esc(i.label) + '</button>'; }).join('') + '</div>';
}
A.menuPick = function (el) { var it = ui.menu.items[+el.dataset.i]; ui.menu = null; renderMenu(); it.run(); };

/* ---- popover (tìm nhanh, chuông, khoảng ngày, chọn khách) ---- */
var POPS = {};
function openPop(kind, anchor, extra) {
  if (ui.pop && ui.pop.kind === kind && !(extra && extra.force)) { closePop(); return; }
  var b = anchor.getBoundingClientRect();
  ui.pop = Object.assign({ kind: kind, left: b.left, right: b.right, top: b.bottom + 8, w: 360 }, extra || {});
  renderPop();
  var f = $('#pop-root input'); if (f && kind !== 'gs') f.focus();
}
function closePop() { ui.pop = null; renderPop(); }
function renderPop() {
  var r = $('#pop-root'); if (!ui.pop) { r.innerHTML = ''; return; }
  var p = ui.pop, ae = document.activeElement, fid = ae && r.contains(ae) ? ae.id : '', sel = fid && ae.selectionStart != null ? ae.selectionStart : null;
  var sc = r.firstChild ? r.firstChild.scrollTop : 0;
  var html = POPS[p.kind](p);
  var w = Math.min(p.w, window.innerWidth - 16), left = p.align === 'right' ? p.right - w : p.left;
  left = Math.max(8, Math.min(left, window.innerWidth - w - 8));
  r.innerHTML = '<div class="pop" role="dialog" aria-label="' + esc(p.label || '') + '" style="left:' + left + 'px;top:' + p.top + 'px;width:' + w + 'px">' + html + '</div>';
  if (r.firstChild) r.firstChild.scrollTop = sc;
  if (fid) { var f = document.getElementById(fid); if (f) { f.focus(); try { if (sel != null) f.setSelectionRange(sel, sel); } catch (e) {} } }
}

/* ---- phân trang, bảng ---- */
var PER = 10;
function paginate(rows, key) { var pages = Math.max(1, Math.ceil(rows.length / PER)); var p = Math.min(Math.max(1, ui.page[key] || 1), pages); ui.page[key] = p; return { rows: rows.slice((p - 1) * PER, p * PER), page: p, pages: pages, total: rows.length }; }
function pager(key, pg) {
  if (!pg.total) return '';
  return '<div class="pager"><span>Hiển thị ' + ((pg.page - 1) * PER + 1) + ' đến ' + Math.min(pg.page * PER, pg.total) + ' trên ' + pg.total + '</span><span class="sp"></span><span>Trang ' + pg.page + ' / ' + pg.pages + '</span>' +
    '<button class="btn sm icon" data-act="page" data-key="' + key + '" data-d="-1" ' + (pg.page <= 1 ? 'disabled' : '') + ' aria-label="Trang trước">' + ico('left', 's') + '</button><button class="btn sm icon" data-act="page" data-key="' + key + '" data-d="1" ' + (pg.page >= pg.pages ? 'disabled' : '') + ' aria-label="Trang sau">' + ico('right', 's') + '</button></div>';
}
A.page = function (el) { ui.page[el.dataset.key] = (ui.page[el.dataset.key] || 1) + (+el.dataset.d); render(); };
function resetPage(k) { ui.page[k] = 1; }
function skelRows(n, cols) { var h = ''; for (var i = 0; i < n; i++) { h += '<tr>'; for (var j = 0; j < cols; j++) h += '<td><div class="skel" style="width:' + (48 + (i * 8 + j * 12) % 40) + '%"></div></td>'; h += '</tr>'; } return h; }
function emptyBox(msg, icon, btn) { return '<div class="empty">' + ico(icon || 'inbox') + '<b>' + msg.t + '</b>' + (msg.d || '') + (btn ? '<div style="margin-top:16px">' + btn + '</div>' : '') + '</div>'; }
function errBox() { return '<div class="empty">' + ico('alert') + '<b>Không tải được dữ liệu</b>Kiểm tra kết nối rồi thử lại.<div style="margin-top:16px"><button class="btn" data-act="skOk">Thử lại</button></div></div>'; }
/* Cổng trạng thái cho thân bảng: trả HTML thay thế nếu đang xem trạng thái đang tải / lỗi */
function gate(cols) {
  if (SK.state === 'loading') return '<div class="tbl-wrap"><table><tbody>' + skelRows(6, cols) + '</tbody></table></div>';
  if (SK.state === 'error') return errBox();
  return null;
}
function searchBox(id, val, ph) { return '<div class="pill-wrap w">' + ico('search') + '<input class="pill-in" id="' + id + '" data-in="' + id + '" value="' + esc(val) + '" placeholder="' + esc(ph) + '" aria-label="' + esc(ph) + '"></div>'; }
function chips(list, cur, act) { return '<div class="chips">' + list.map(function (c) { return '<button class="chip ' + (cur === c[0] ? 'on' : '') + '" data-act="' + act + '" data-v="' + c[0] + '" aria-pressed="' + (cur === c[0]) + '">' + esc(c[1]) + '</button>'; }).join('') + '</div>'; }
function tabs(list, cur, key) { return '<div class="tabs" role="tablist">' + list.map(function (c) { return '<button class="tab ' + (cur === c[0] ? 'on' : '') + '" role="tab" aria-selected="' + (cur === c[0]) + '" data-act="tab" data-key="' + key + '" data-v="' + c[0] + '">' + esc(c[1]) + '</button>'; }).join('') + '</div>'; }
A.tab = function (el) { var p = {}; p[el.dataset.key] = el.dataset.v; ui.catErr = ''; setQ(Object.assign({ id: '' }, p)); };
function pageHead(t, d, right) { return '<div class="page-h"><div class="sp"><h2>' + esc(t) + '</h2>' + (d ? '<p>' + esc(d) + '</p>' : '') + '</div>' + (right ? '<div class="acts">' + right + '</div>' : '') + '</div>'; }
function field(id, label, input, hint) { return '<div class="field"><label for="' + id + '">' + label + '</label>' + input + '<p class="err" data-err="' + id + '"></p>' + (hint ? '<p class="hint">' + hint + '</p>' : '') + '</div>'; }
function setErr(id, msg) { var e = $('[data-err="' + id + '"]'); if (e) e.textContent = msg || ''; var i = document.getElementById(id); if (i) i.classList.toggle('invalid', !!msg); }
function clearErrs() { document.querySelectorAll('[data-err]').forEach(function (e) { e.textContent = ''; }); document.querySelectorAll('.input.invalid').forEach(function (i) { i.classList.remove('invalid'); }); }

/* ---- khoảng ngày ---- */
var RNG_LBL = { all: 'Mọi thời gian', today: 'Hôm nay', yesterday: 'Hôm qua', '7d': '7 ngày qua', '30d': '30 ngày qua', month: 'Tháng này', prev: 'Tháng trước', custom: 'Tuỳ chọn' };
var CMP_LBL = { today: 'hôm qua', yesterday: 'hôm kia', '7d': '7 ngày trước', '30d': '30 ngày trước', month: 'tháng trước', prev: 'tháng trước', custom: 'kỳ trước' };
function rangeOf(k, from, to) {
  var t = TODAY0, d = new Date(t);
  if (k === 'today') return [t, t + DAY_MS - 1];
  if (k === 'yesterday') return [t - DAY_MS, t - 1];
  if (k === '7d') return [t - 6 * DAY_MS, t + DAY_MS - 1];
  if (k === '30d') return [t - 29 * DAY_MS, t + DAY_MS - 1];
  if (k === 'month') return [new Date(d.getFullYear(), d.getMonth(), 1).getTime(), t + DAY_MS - 1];
  if (k === 'prev') return [new Date(d.getFullYear(), d.getMonth() - 1, 1).getTime(), new Date(d.getFullYear(), d.getMonth(), 1).getTime() - 1];
  if (k === 'custom') return [from ? parseIso(from) : 0, to ? parseIso(to) + DAY_MS - 1 : 9e15];
  return [0, 9e15];
}
function rngOf(key) { var s = ui.rng[key]; return rangeOf(s.k, s.from, s.to); }
function prevRange(r) { var len = Math.max(1, Math.round((r[1] - r[0] + 1) / DAY_MS)); return [r[0] - len * DAY_MS, r[0] - 1]; }
function rngLabel(key) {
  var s = ui.rng[key]; if (s.k === 'all') return 'Mọi thời gian';
  var r = rangeOf(s.k, s.from, s.to); return fd(r[0] || TODAY0) + ' đến ' + fd(r[1]);
}
function dateBtn(key) { return '<button class="btn pill" data-act="dateOpen" data-key="' + key + '" aria-haspopup="dialog" aria-label="Chọn khoảng ngày">' + ico('cal') + '<span>' + rngLabel(key) + '</span>' + ico('down', 's') + '</button>'; }
A.dateOpen = function (el) { var b = el.getBoundingClientRect(); openPop('date', el, { key: el.dataset.key, align: 'right', w: 320, label: 'Chọn khoảng ngày', custom: ui.rng[el.dataset.key].k === 'custom' }); };
POPS.date = function (p) {
  var s = ui.rng[p.key], list = (p.key === 'orders' ? ['all'] : []).concat(['today', 'yesterday', '7d', '30d', 'month', 'prev']);
  var h = list.map(function (k) { return '<button class="it ' + (s.k === k ? 'chk' : '') + '" data-act="dateSet" data-v="' + k + '">' + (s.k === k ? ico('check', 's') : '<span style="width:16px"></span>') + '<span class="sp">' + RNG_LBL[k] + '</span></button>'; }).join('');
  h += '<button class="it ' + (s.k === 'custom' ? 'chk' : '') + '" data-act="dateCustom">' + (s.k === 'custom' ? ico('check', 's') : '<span style="width:16px"></span>') + '<span class="sp">Tuỳ chọn</span></button>';
  if (p.custom) {
    h += '<div class="foot"><div class="fgrid" style="gap:0 8px"><div class="field" style="margin-bottom:8px"><label for="dr-from">Từ ngày</label><input type="date" class="input" id="dr-from" value="' + (s.from || isoDay(TODAY0 - 13 * DAY_MS)) + '"></div><div class="field" style="margin-bottom:8px"><label for="dr-to">Đến ngày</label><input type="date" class="input" id="dr-to" value="' + (s.to || isoDay(TODAY0)) + '"></div></div><p class="err" id="dr-err" style="margin:0 0 8px"></p><button class="btn primary" data-act="dateApply">Áp dụng</button></div>';
  }
  return h;
};
A.dateSet = function (el) { ui.rng[ui.pop.key] = { k: el.dataset.v, from: '', to: '' }; ui.page = {}; closePop(); render(); };
A.dateCustom = function () { ui.pop.custom = true; renderPop(); };
A.dateApply = function () {
  var f = $('#dr-from').value, t = $('#dr-to').value, e = $('#dr-err');
  if (!f || !t) { e.textContent = 'Hãy chọn đủ hai ngày.'; return; }
  if (f > t) { e.textContent = 'Ngày bắt đầu phải trước hoặc bằng ngày kết thúc.'; return; }
  ui.rng[ui.pop.key] = { k: 'custom', from: f, to: t }; ui.page = {}; closePop(); render();
};

/* ---- thống kê theo kỳ, so kỳ trước ---- */
function orderRevenue(list) { return list.filter(function (o) { return o.status === 'done'; }).reduce(function (a, o) { return a + o.total; }, 0); }
function orderProfit(o) { return o.total - o.lines.reduce(function (a, l) { return a + l.cost * l.qty; }, 0); }
function stockValue() { return DB.products.reduce(function (a, p) { return a + p.qty * p.cost; }, 0); }
function periodStats(r) {
  var os = SK.state === 'empty' ? [] : DB.orders.filter(function (o) { return o.status === 'done' && o.ts >= r[0] && o.ts <= r[1]; });
  var rev = 0, profit = 0, disc = 0, cash = 0, tr = 0;
  os.forEach(function (o) { rev += o.total; profit += orderProfit(o); disc += o.discount; if (o.method === 'cash') cash += o.total; else tr += o.total; });
  return { os: os, rev: rev, cnt: os.length, avg: os.length ? Math.round(rev / os.length) : 0, profit: profit, disc: disc, cash: cash, tr: tr };
}
function cmpHtml(cur, prev, k) {
  if (!prev) return '<span>Chưa có dữ liệu kỳ trước</span>';
  var p = (cur - prev) / Math.abs(prev) * 100, up = p >= 0;
  return '<span class="' + (up ? 'up' : 'down') + '">' + ico(up ? 'up' : 'dn', 's') + '<b>' + pctTxt(Math.abs(p)) + '%</b></span><span>so với ' + (CMP_LBL[k]||'kỳ trước') + '</span>';
}
function kpiCard(tone, icon, label, value, cmp, menuKey) {
  return '<div class="card kpi"><div class="kpi-top"><span class="tint ' + tone + '">' + ico(icon) + '</span><span class="t">' + esc(label) + '</span><button class="btn ghost icon sm" data-act="kpiMenu" data-to="' + menuKey + '" aria-label="Tuỳ chọn thẻ ' + esc(label) + '" aria-haspopup="menu">' + ico('more', 's') + '</button></div><div class="v">' + value + '</div><div class="s">' + cmp + '</div></div>';
}
A.kpiMenu = function (el) { var to = el.dataset.to; showMenu(el, [{ label: 'Xem chi tiết', icon: 'eye', run: function () { go(to); } }]); };

/* ---- biểu đồ SVG ---- */
var CH = {};
function chartPoints(os, r, two) {
  var start = r[0] || TODAY0 - 29 * DAY_MS, end = Math.min(r[1], TODAY0 + DAY_MS - 1), n = Math.round((end - start + 1) / DAY_MS), pts = [];
  if (n <= 62) {
    for (var t = start; t <= end; t += DAY_MS) { var ds = os.filter(function (o) { return o.ts >= t && o.ts < t + DAY_MS; }); var d = new Date(t); pts.push({ l: p2(d.getDate()) + '/' + p2(d.getMonth() + 1), full: fd(t), a: ds.reduce(function (s, o) { return s + o.total; }, 0), b: ds.reduce(function (s, o) { return s + orderProfit(o); }, 0) }); }
  } else {
    var m = {}, order = [];
    os.forEach(function (o) { var d = new Date(o.ts), k = d.getFullYear() * 100 + d.getMonth(); if (!m[k]) { m[k] = { l: p2(d.getMonth() + 1) + '/' + d.getFullYear(), full: 'Tháng ' + (d.getMonth() + 1) + '/' + d.getFullYear(), a: 0, b: 0 }; order.push(k); } m[k].a += o.total; m[k].b += orderProfit(o); });
    order.sort(); pts = order.map(function (k) { return m[k]; });
  }
  return pts;
}
function lineChart(id, pts, two) { CH[id] = { pts: pts, two: two }; return '<div class="chart" data-chart="' + id + '" role="img" aria-label="Biểu đồ đường doanh thu theo ngày"></div>'; }
function niceTop(m) { if (m <= 0) return 4; var p = Math.pow(10, Math.floor(Math.log(m) / Math.LN10)), c = [1, 1.2, 1.6, 2, 2.4, 3, 4, 5, 6, 8, 10]; for (var i = 0; i < c.length; i++) if (c[i] * p >= m) return c[i] * p; return 10 * p; }
function drawCharts() { document.querySelectorAll('.chart[data-chart]').forEach(drawChart); }
function drawChart(el) {
  var c = CH[el.dataset.chart]; if (!c) return;
  var W = el.clientWidth || 640, H = 280, pl = 56, pr = 16, pt = 16, pb = 32, iw = W - pl - pr, ih = H - pt - pb, pts = c.pts, n = pts.length;
  var max=0,min=0; pts.forEach(function (p) {max=Math.max(max,p.a,c.two?p.b:0);min=Math.min(min,c.two?p.b:0);});
  var top=max?niceTop(max):min?0:4, bottom=min?-niceTop(-min):0;
  function X(i) { return n > 1 ? pl + iw * i / (n - 1) : pl + iw / 2; }
  function Y(v) { return pt + ih * (top-v)/(top-bottom); }
  var g = '', i;
  for (i=0;i<=4;i++) {var tick=bottom+(top-bottom)*i/4, yy=Y(tick);g += '<line class="' + (tick===0?'ch-base':'ch-grid') + '" x1="' + pl + '" x2="' + (W - pr) + '" y1="' + yy + '" y2="' + yy + '"/><text class="ch-lbl" x="' + (pl - 8) + '" y="' + (yy + 4) + '" text-anchor="end">' + shortVnd(tick) + '</text>'; }
  var step = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(iw / 72))));
  for (i = 0; i < n; i += step) g += '<text class="ch-lbl" x="' + X(i) + '" y="' + (H - 8) + '" text-anchor="middle">' + esc(pts[i].l) + '</text>';
  function path(key) { return pts.map(function (p, k) { return (k ? 'L' : 'M') + X(k).toFixed(1) + ' ' + Y(p[key]).toFixed(1); }).join(' '); }
  if (n) {
    g += '<path class="ch-area" d="' + path('a') + ' L' + X(n - 1).toFixed(1) + ' ' + Y(0) + ' L' + X(0).toFixed(1) + ' ' + Y(0) + ' Z"/><path class="ch-line" d="' + path('a') + '"/>';
    if (c.two) g += '<path class="ch-line b" d="' + path('b') + '"/>';
  }
  g += '<g class="hidden" id="' + el.dataset.chart + '-act"><line class="ch-vline" y1="' + pt + '" y2="' + Y(0) + '"/><circle class="ch-dot" r="6"/>' + (c.two ? '<circle class="ch-dot b" r="6"/>' : '') + '</g>';
  el.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" aria-hidden="true">' + g + '</svg><div class="tip hidden"></div>';
  c.geo = { pl: pl, iw: iw, n: n, X: X, Y: Y, W: W };
}
function chartMove(e) {
  var el = e.target.closest ? e.target.closest('.chart[data-chart]') : null;
  if (!el) return;
  var c = CH[el.dataset.chart]; if (!c || !c.geo || !c.geo.n) return;
  var rect = el.getBoundingClientRect(), x = (e.clientX != null ? e.clientX : e.touches[0].clientX) - rect.left, g = c.geo;
  var i = g.n > 1 ? Math.round((x - g.pl) / g.iw * (g.n - 1)) : 0; i = Math.max(0, Math.min(g.n - 1, i));
  var p = c.pts[i], cx = g.X(i), cy = g.Y(p.a), act = document.getElementById(el.dataset.chart + '-act'), tip = $('.tip', el);
  act.classList.remove('hidden');
  var vl = act.querySelector('line'); vl.setAttribute('x1', cx); vl.setAttribute('x2', cx);
  var dots = act.querySelectorAll('circle'); dots[0].setAttribute('cx', cx); dots[0].setAttribute('cy', cy);
  if (dots[1]) { dots[1].setAttribute('cx', cx); dots[1].setAttribute('cy', g.Y(p.b)); }
  tip.innerHTML = '<div class="d">' + esc(p.full) + '</div><div class="v">' + vnd(p.a) + '</div>' + (c.two ? '<div class="d">Lãi gộp ' + vnd(p.b) + '</div>' : '');
  tip.classList.remove('hidden');
  tip.style.left = Math.max(60, Math.min(g.W - 60, cx)) + 'px'; tip.style.top = cy + 'px';
}
function chartLeave(e) { var el = e.target.closest ? e.target.closest('.chart[data-chart]') : null; if (!el) return; var act = document.getElementById(el.dataset.chart + '-act'); if (act) act.classList.add('hidden'); var tip = $('.tip', el); if (tip) tip.classList.add('hidden'); }
function donutChart(st) {
  var total = st.cash + st.tr, C = 2 * Math.PI * 80, gap = C * 2 / 360, svg = '';
  function seg(cls, from, v) { var len = C * v / total - (total && v && v < total ? gap : 0); return '<circle class="dn-seg ' + cls + '" cx="100" cy="100" r="80" stroke-dasharray="' + Math.max(len, 0).toFixed(2) + ' ' + C.toFixed(2) + '" stroke-dashoffset="' + (-from).toFixed(2) + '"/>'; }
  if (!total) svg = '<circle class="dn-seg" cx="100" cy="100" r="80" style="stroke:var(--color-hover)"/>';
  else { if(st.cash)svg+=seg('dn-cash',0,st.cash);if(st.tr)svg+=seg('dn-transfer',C*st.cash/total,st.tr); }
  function row(sw, name, v) { return '<div class="leg-row"><span class="legend-swatch ' + sw + '"></span><span class="sp">' + name + '</span><span class="muted" style="margin-right:12px">' + (total ? Math.round(v / total * 100) : 0) + '%</span><span class="num" style="min-width:96px">' + vnd(v) + '</span></div>'; }
  return '<div class="donut" role="img" aria-label="Biểu đồ vòng thanh toán"><svg viewBox="0 0 200 200" aria-hidden="true">' + svg + '</svg><div class="donut-c"><b>' + vnd(total) + '</b><span>Tổng thu</span></div></div>' +
    row('sw-cash', 'Tiền mặt', st.cash) + row('sw-transfer', 'Chuyển khoản', st.tr) +
    '<table class="vh"><caption>Thanh toán</caption><tr><th>Phương thức</th><th>Số tiền</th></tr><tr><td>Tiền mặt</td><td>' + vnd(st.cash) + '</td></tr><tr><td>Chuyển khoản</td><td>' + vnd(st.tr) + '</td></tr></table>';
}

/* ---- nghiệp vụ kho ---- */
function nextCode(k) { DB.counters[k]++; return k + '-' + ('000000' + DB.counters[k]).slice(-6); }
function moveStock(p, delta, type, ref, kind, refId, ts) {
  p.qty += delta; var id = DB.moves.length ? DB.moves[DB.moves.length - 1].id + 1 : 1;
  DB.moves.push({ id: id, ts: ts, pid: p.id, delta: delta, type: type, ref: ref, kind: kind, refId: refId, after: p.qty });
}
function createOrder(cart, calc) {
  var ts = nowTs(), id = DB.orders.length + 1, code = nextCode('DH');
  var lines = cart.lines.map(function (l) { var p = prod(l.pid); return { pid: p.id, name: p.name, sku: p.sku, unit: p.unit, qty: l.qty, price: p.price, cost: p.cost, disc: 0 }; });
  if (calc.disc) { var left = calc.disc, big = 0; lines.forEach(function (l, i) { l.disc = Math.floor(calc.disc * l.price * l.qty / calc.sub); left -= l.disc; if (l.price * l.qty > lines[big].price * lines[big].qty) big = i; }); lines[big].disc += left; }
  var c = cart.cust ? cust(cart.cust) : null;
  var o = { id: id, code: code, ts: ts, lines: lines, promotion:calc.promotion?{id:calc.promotion.id,name:calc.promotion.name}:null, points:c?pointsFor(calc.total):0, sub: calc.sub, discount: calc.disc, total: calc.total, method: cart.method, by: me(), status: 'done', cancelReason: '', cancelTs: 0, customerId: c ? c.id : 0, customerName: c ? c.name : '', customerPhone: c ? c.phone : '' };
  DB.orders.push(o); lines.forEach(function (l) { moveStock(prod(l.pid), -l.qty, 'sale', code, 'order', id, ts); }); return o;
}
function cancelOrder(o, reason) {
  var ts = nowTs(); o.status = 'cancelled'; o.cancelReason = reason; o.cancelTs = ts;
  o.lines.forEach(function (l) { moveStock(prod(l.pid), l.qty, 'cancel', o.code, 'order', o.id, ts); });
}
function createDoc(d) {
  var ts = nowTs(), id = DB.docs.length + 1, code = nextCode(d.kind === 'in' ? 'PN' : 'PX'), total = 0;
  var lines = d.lines.map(function (l) { var p = prod(l.pid); var cost = l.cost == null ? p.cost : l.cost; total += cost * l.qty; return { pid: p.id, name: p.name, sku: p.sku, unit: p.unit, qty: l.qty, cost: cost }; });
  var doc = { id: id, code: code, kind: d.kind, reason: d.reason, supplierId: d.supplierId || 0, note: d.note, ts: ts, lines: lines, total: total, status: 'done', by: me(), cancelReason: '', src: d.src || '', countId: d.countId || 0 };
  DB.docs.push(doc);
  lines.forEach(function (l) { var p = prod(l.pid); moveStock(p, d.kind === 'in' ? l.qty : -l.qty, d.kind === 'in' ? 'in' : 'out', code, 'doc', id, ts); if (d.kind === 'in' && d.reason === 'Nhập từ nhà cung cấp' && l.cost != null && l.cost > 0) p.cost = l.cost; });
  return doc;
}
function cancelDocCheck(d) {
  if (d.kind !== 'in') return '';
  var bad = d.lines.filter(function (l) { return prod(l.pid).qty - l.qty < 0; });
  return bad.length ? 'Không đủ hàng: ' + bad.map(function (l) { return l.name + ' chỉ còn ' + prod(l.pid).qty + ' ' + l.unit; }).join('; ') + '. Hàng đã được bán nên không thể huỷ phiếu này.' : '';
}
function cancelDoc(d) { var ts = nowTs(); d.status = 'cancelled'; d.lines.forEach(function (l) { moveStock(prod(l.pid), d.kind === 'in' ? -l.qty : l.qty, 'cancel', d.code, 'doc', d.id, ts); }); }
var MV_LABEL = { in: 'Nhập kho', out: 'Xuất kho', sale: 'Bán hàng', cancel: 'Huỷ chứng từ' };
function custStats(c) {
  var os = DB.orders.filter(function (o) { return o.customerId === c.id; }), done = os.filter(function (o) { return o.status === 'done'; });
  return { all: os, cnt: done.length, points:done.reduce(function(sum,o){return sum+(o.points||0);},0), spent: done.reduce(function (a, o) { return a + o.total; }, 0), last: done.reduce(function (a, o) { return Math.max(a, o.ts); }, 0), anyOrder: os.length > 0 };
}

/* ---- khung ---- */
var NAV = [
  {to:'/',label:'Tổng quan',icon:'dash'},
  {to:'/sales/new',label:'Bán tại quầy',icon:'cart'},
  {to:'/sales',label:'Hoá đơn',icon:'receipt'},
  {to:'/stock',label:'Kho và sản phẩm',icon:'boxes'},
  {to:'/customers',label:'Khách hàng',icon:'user'},
  {to:'/promotions',label:'Khuyến mại và tích điểm',icon:'tags'},
  {to:'/reports',label:'Báo cáo',icon:'chart'}
];
function stockSection(r) {
  if(r.path==='/stock')return r.q.tab==='ledger'?'ledger':'stock';
  if(r.path==='/products')return 'products';
  if(r.path==='/catalog')return 'catalog';
  if(r.path.startsWith('/stock/counts'))return 'counts';
  if(r.path.startsWith('/stock/'))return 'docs';
  return '';
}
function stockTabs(r) {
  var active=stockSection(r);
  return '<nav class="tabs stock-tabs" aria-label="Kho và sản phẩm">'+
    [['stock','Tồn kho','#/stock'],['products','Sản phẩm','#/stock?tab=products'],['docs','Nhập / xuất','#/stock?tab=docs'],
      ['counts','Kiểm kho','#/stock?tab=counts'],['catalog','Danh mục','#/stock?tab=catalog'],['ledger','Sổ kho','#/stock?tab=ledger']].map(function(t){
      return '<a class="tab '+(active===t[0]?'on':'')+'" href="'+t[2]+'" '+(active===t[0]?'aria-current="page"':'')+'>'+t[1]+'</a>';
    }).join('')+'</nav>';
}
function navLink(item,active) {
  var current=active===item.to;
  return '<a class="nav-item '+(current?'active':'')+'" href="#'+item.to+'" data-tip="'+esc(item.label)+'" data-act="navTap" '+(current?'aria-current="page"':'')+'>'+
    ico(item.icon)+'<span class="nav-label">'+esc(item.label)+'</span></a>';
}
function renderShell(r) {
  var act=stockSection(r)?'/stock':r.path, app=$('#app');
  app.classList.toggle('collapsed',!!SK.collapsed);app.classList.toggle('drawer',ui.sbOpen);
  var sbh='<div class="sb-head"><div class="sb-logo">'+ico('pkg')+'</div><span class="sb-name">Quản lý bán hàng</span></div>'+
    '<div class="sb-shop"><span class="sp"><b>'+esc(DB.shop)+'</b></span></div>'+
    '<nav class="sb-nav" aria-label="Menu chính">'+NAV.map(function(item){return navLink(item,act);}).join('')+'</nav>'+
    '<div class="sb-foot">'+navLink({to:'/settings',label:'Cài đặt',icon:'gear'},act)+
    '<button class="nav-item out" data-act="logout" data-tip="Đăng xuất">'+ico('logout')+'<span class="nav-label">Đăng xuất</span></button></div>';
  var sbEl = $('#sidebar'); if (sbEl.dataset.sig !== sbh) { sbEl.innerHTML = sbh; sbEl.dataset.sig = sbh; }
  var bell = lowCount();
  var tb = '<button class="btn ghost icon" data-act="toggleSb" aria-label="Thu gọn hoặc mở thanh bên">' + ico('panel') + '</button>' +
    '<div class="tb-search">' + ico('search') + '<input class="pill-in" id="gs-q" data-in="gsq" value="' + esc(ui.gs.q) + '" placeholder="Tìm sản phẩm, hoá đơn, khách hàng" aria-label="Tìm sản phẩm, hoá đơn, khách hàng" autocomplete="off" role="combobox" aria-expanded="' + (ui.pop && ui.pop.kind === 'gs') + '"></div>' +
    '<button class="round tb-search-btn" data-act="gsMobile" aria-label="Tìm kiếm">' + ico('search') + '</button>' +
    '<div class="tb-right"><a class="btn primary" href="#/sales/new">' + ico('cart') + '<span class="tb-cta-l">Bán tại quầy</span></a>' +
    '<button class="round" data-act="toggleMode" aria-label="Đổi sáng tối">' + ico(SK.mode === 'dark' ? 'sun' : 'moon') + '</button>' +
    '<button class="round" data-act="bell" aria-label="Cảnh báo kho" aria-haspopup="dialog">' + ico('bell') + (bell ? '<span class="bell-n">' + bell + '</span>' : '') + '</button>' +
    '</div>';
  var el = $('#topbar'); if (el.dataset.sig !== tb) { el.innerHTML = tb; el.dataset.sig = tb; }
  el.classList.toggle('gs-m', ui.gsMobile);
}
A.navTap = function () { ui.sbOpen = false; ui.pop = null; render(); };
A.logout = function () { SK.signedIn = false; ui.pop = null; save(); go('/sign-in'); };
A.toggleSb = function () { if (window.innerWidth <= 1023) ui.sbOpen = !ui.sbOpen; else SK.collapsed = !SK.collapsed; save(); render(); };
A.closeDrawer = function () { ui.sbOpen = false; render(); };
A.toggleMode = function () { SK.mode = SK.mode === 'dark' ? 'light' : 'dark'; applyMode(); save(); render(); };
function applyMode() { document.documentElement.dataset.mode = SK.mode; }

/* ---- chuông cảnh báo kho ---- */
A.bell = function (el) { openPop('bell', el, { align: 'right', w: 360, label: 'Cảnh báo kho' }); };
POPS.bell = function () {
  var list = DB.products.filter(function (p) { return p.active && stStatus(p) !== 'ok'; }).sort(function (a, b) { return a.qty - b.qty; });
  if (!list.length) return '<h4>Cảnh báo kho</h4><p class="muted" style="padding:8px">Tất cả sản phẩm đều đủ hàng.</p>';
  return '<h4>Cảnh báo kho (' + list.length + ')</h4>' + list.map(function (p) { return '<a class="it" href="#/stock?p=' + p.id + '" data-act="popClose">' + lav(p.name, p.cat) + '<span class="sp"><b style="font-weight:500">' + esc(p.name) + '</b><span class="sub">' + (p.qty <= 0 ? 'Hết hàng' : 'Còn ' + p.qty + ' ' + esc(p.unit)) + '</span></span>' + stBadge(p) + '</a>'; }).join('') +
    '<div class="foot"><a class="btn" href="#/stock/new?type=in&low=1" data-act="popClose">Tạo phiếu nhập cho các mặt hàng này</a><a class="btn ghost" href="#/stock?f=low" data-act="popClose">Xem tồn kho</a></div>';
};
A.popClose = function () { closePop(); };

/* ---- tìm nhanh ---- */
function gsResults(q) {
  var n = norm(q), out = [];
  if (!n) return out;
  DB.products.filter(function (p) { return norm(p.name + ' ' + p.sku).indexOf(n) >= 0; }).slice(0, 5).forEach(function (p) { out.push({ g: 'Sản phẩm', t: p.name, s: p.sku + ', tồn ' + p.qty + ' ' + p.unit, href: '#/products?p=' + p.id, av: lav(p.name, p.cat) }); });
  DB.orders.slice().reverse().filter(function (o) { return norm(o.code + ' ' + o.customerName + ' ' + o.customerPhone).indexOf(n) >= 0; }).slice(0, 5).forEach(function (o) { out.push({ g: 'Hoá đơn', t: o.code, s: fdt(o.ts) + ', ' + vnd(o.total), href: '#/sales?id=' + o.id, av: '<span class="lav av1">' + ico('receipt', 's') + '</span>' }); });
  DB.customers.filter(function (c) { return norm(c.name + ' ' + c.phone).indexOf(n.replace(/\s/g, '')) >= 0 || norm(c.name).indexOf(n) >= 0; }).slice(0, 5).forEach(function (c) { out.push({ g: 'Khách hàng', t: c.name, s: c.phone ? fmtPhone(c.phone) : 'Chưa có số điện thoại', href: '#/customers?id=' + c.id, av: lav(c.name, c.id, 'round') }); });
  return out;
}
POPS.gs = function (p) {
  var q = ui.gs.q, res = gsResults(q), h = '', last = '';
  if (!q.trim()) return '<p class="muted" style="padding:8px;margin:0">Gõ tên sản phẩm, mã hoá đơn hoặc tên khách để tìm.</p>';
  if (!res.length) return '<p class="muted" style="padding:8px;margin:0">Không tìm thấy "' + esc(q.trim()) + '".</p>';
  res.forEach(function (r, i) { if (r.g !== last) { h += '<div class="grp">' + r.g + '</div>'; last = r.g; } h += '<a class="it ' + (i === ui.gs.idx ? 'on' : '') + '" href="' + r.href + '" data-act="gsPick">' + r.av + '<span class="sp"><b style="font-weight:500">' + esc(r.t) + '</b><span class="sub">' + esc(r.s) + '</span></span></a>'; });
  return h;
};
A.gsPick = function () { ui.gs = { q: '', idx: 0 }; var i = $('#gs-q'); if (i) i.value = ''; ui.gsMobile = false; closePop(); render(); };
A['in:gsq'] = function (el) {
  ui.gs.q = el.value; ui.gs.idx = 0;
  if (!ui.pop || ui.pop.kind !== 'gs') { var b = el.getBoundingClientRect(); ui.pop = { kind: 'gs', left: b.left, right: b.right, top: b.bottom + 8, w: Math.max(b.width, 360), label: 'Kết quả tìm kiếm' }; }
  renderPop();
};
A.gsMobile = function () { ui.gsMobile = !ui.gsMobile; render(); if (ui.gsMobile) { var i = $('#gs-q'); if (i) i.focus(); } };
function gsKey(e) {
  var res = gsResults(ui.gs.q);
  if (e.key === 'ArrowDown') { e.preventDefault(); ui.gs.idx = Math.min(res.length - 1, ui.gs.idx + 1); renderPop(); }
  else if (e.key === 'ArrowUp') { e.preventDefault(); ui.gs.idx = Math.max(0, ui.gs.idx - 1); renderPop(); }
  else if (e.key === 'Enter') { e.preventDefault(); var r = res[ui.gs.idx]; if (r) { location.hash = r.href.slice(1); A.gsPick(); } }
  else if (e.key === 'Escape') { ui.gs = { q: '', idx: 0 }; e.target.value = ''; ui.gsMobile = false; closePop(); render(); }
}

/* ---- thanh công cụ sketch (không thuộc sản phẩm) ---- */
function renderBar() {
  var el = $('#sketchbar');
  if (!SK.barOpen) { el.innerHTML = '<button class="fab" data-act="barToggle">' + ico('sliders') + ' Công cụ sketch</button>'; return; }
  var st = [['ok', 'Bình thường'], ['loading', 'Đang tải'], ['empty', 'Rỗng'], ['error', 'Lỗi']];
  el.innerHTML = '<div class="sk"><b><span>Công cụ sketch, chỉ có trong bản phác</span><button data-act="barToggle" aria-label="Gấp lại">Gấp</button></b>' +
    '<label>Giao diện</label><div class="r">' + [['light', 'Sáng'], ['dark', 'Tối']].map(function (x) { return '<button class="' + (SK.mode === x[0] ? 'on' : '') + '" data-act="skMode" data-v="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>' +
    '<label>Trạng thái màn hiện tại</label><div class="r">' + st.map(function (x) { return '<button class="' + (SK.state === x[0] ? 'on' : '') + '" data-act="skState" data-v="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>' +
    '<div class="r"><button data-act="skReset">Đặt lại dữ liệu mẫu</button></div></div>';
}
A.barToggle = function () { SK.barOpen = !SK.barOpen; save(); renderBar(); };
A.skMode = function (el) { SK.mode = el.dataset.v; applyMode(); save(); render(); };
A.skState = function (el) { SK.state = el.dataset.v; render(); };
A.skOk = function () { SK.state = 'ok'; render(); };
A.skReset = function () { resetData(); toast('Đã đặt lại dữ liệu mẫu.'); closeDialog(); go('/'); render(); };

/* ---- vòng vẽ ---- */
var lastPath = '';
function render() {
  var r = route();
  if (!SK.signedIn && AUTH.indexOf(r.path) < 0) { location.replace('#/sign-in'); return; }
  if (r.path !== lastPath) { lastPath = r.path; SK.state = 'ok'; ui.menu = null; ui.pop = null; ui.sbOpen = false; ui.form = null; sheetKey = ''; ui.catErr = ''; ui.cat = { edit: 0, add: false }; ui.gsMobile = false; if (r.path !== '/stock/counts/edit') ui.count = null; window.scrollTo(0, 0); }
  var auth = AUTH.indexOf(r.path) >= 0;
  var app = $('#app'); app.classList.toggle('is-auth', auth);
  $('#sidebar').classList.toggle('hidden', auth); $('#topbar').classList.toggle('hidden', auth); $('#scrim').classList.toggle('hidden', auth);
  var main = $('#main');
  var ae = document.activeElement, fid = ae && main.contains(ae) ? ae.id : '', sel = fid && ae.selectionStart != null ? ae.selectionStart : null;
  var keep = {}; main.querySelectorAll('[data-keep]').forEach(function (e) { keep[e.id] = e.scrollTop; });
  var view = V[r.path], html;
  try { html = view ? view(r) : '<div class="card"><div class="empty">' + ico('alert') + '<b>Không tìm thấy trang</b><a href="#/">Về Tổng quan</a></div></div>'; } catch (e) { console.error(e); html = '<div class="alert">' + ico('alert') + 'Lỗi hiển thị: ' + esc(e.message) + '</div>'; }
  main.innerHTML=(stockSection(r)?stockTabs(r):'')+html;
  Object.keys(keep).forEach(function (k) { var e = document.getElementById(k); if (e) e.scrollTop = keep[k]; });
  if (fid) { var f = document.getElementById(fid); if (f) { f.focus(); try { if (sel != null) f.setSelectionRange(sel, sel); } catch (e) {} } }
  if (!auth) renderShell(r);
  if (V.after) V.after(r);
  syncSheet(); renderMenu(); renderPop(); renderBar(); applyMode(); drawCharts();
}
