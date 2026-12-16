(function () {
  var KEY = 'crm-mini-sketch-v1';
  var CRM = (window.CRM = {});
  CRM.LABEL_COLORS = ['gray', 'red', 'orange', 'yellow', 'green', 'teal', 'blue', 'purple'];
  CRM.ROLE_LABEL = { owner: 'Chủ nhóm', manager: 'Quản lý', member: 'Nhân viên' };

  function load() {
    var raw = null;
    try { raw = JSON.parse(localStorage.getItem(KEY)); } catch (e) { raw = null; }
    if (raw && raw.db && Array.isArray(raw.db.contacts) && Array.isArray(raw.db.deals)) return raw;
    return { db: window.makeCrmSeed(), mode: 'light', currentUserId: 1 };
  }

  CRM.S = load();
  CRM.save = function () {
    try { localStorage.setItem(KEY, JSON.stringify(CRM.S)); } catch (e) { /* bỏ qua nếu đầy bộ nhớ */ }
  };
  CRM.reset = function () {
    CRM.S = { db: window.makeCrmSeed(), mode: CRM.S.mode || 'light', currentUserId: 1 };
    CRM.save();
  };

  CRM.ui = {
    route: (window.location.hash && window.location.hash.slice(1)) || '/deals',
    device: 'desktop',
    uiState: 'normal',
    mobileMenu: false,
    onlyMine: false,
    dealOwnerFilter: '',
    search: '',
    contactView: 'table',
    contactTypeFilter: '',
    contactLabelFilter: '',
    contactOwnerFilter: '',
    contactPage: 1,
    contactPageSize: 5,
    fuTab: 'today',
    fuOwnerFilter: '1',
    overviewScope: 'team',
    settingsOpen: false,
    sheet: null,
    sheetEditId: null,
    selectedContactId: 1,
    selectedDealId: 1,
    editingNoteId: null,
    editingDealCommentId: null,
    dragDealId: null,
    selectedLabelColor: 'teal',
    errors: {},
  };

  var ICONS = {
    overview: '<path d="M3 3v18h18"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/>',
    deals: '<rect width="18" height="14" x="3" y="5" rx="2"/><path d="M3 10h18"/>',
    contacts: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    followups: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
    pipeline: '<line x1="4" x2="20" y1="21" y2="21"/><line x1="4" x2="20" y1="14" y2="14"/><line x1="4" x2="20" y1="7" y2="7"/><circle cx="9" cy="7" r="2"/><circle cx="15" cy="14" r="2"/><circle cx="10" cy="21" r="2"/>',
    team: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    account: '<circle cx="12" cy="8" r="4"/><path d="M20 21a8 8 0 1 0-16 0"/>',
    plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
    search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    phone: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/>',
    building: '<rect width="16" height="20" x="4" y="2" rx="2"/><path d="M9 22v-4h6v4"/><path d="M8 6h.01"/><path d="M16 6h.01"/><path d="M12 6h.01"/><path d="M12 10h.01"/><path d="M12 14h.01"/><path d="M16 10h.01"/><path d="M16 14h.01"/><path d="M8 10h.01"/><path d="M8 14h.01"/>',
    calendar: '<rect width="18" height="18" x="3" y="4" rx="2"/><line x1="16" x2="16" y1="2" y2="6"/><line x1="8" x2="8" y1="2" y2="6"/><line x1="3" x2="21" y1="10" y2="10"/>',
    edit: '<path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/>',
    trash: '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
    moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
    menu: '<line x1="4" x2="20" y1="12" y2="12"/><line x1="4" x2="20" y1="6" y2="6"/><line x1="4" x2="20" y1="18" y2="18"/>',
    back: '<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>',
    x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    up: '<path d="m18 15-6-6-6 6"/>',
    down: '<path d="m6 9 6 6 6-6"/>',
    trophy: '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>',
    table: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M3 9h18"/><path d="M9 21V9"/>',
    grid: '<rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/>',
    settings: '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" x2="9" y1="12" y2="12"/>',
  };

  CRM.ico = function (name, cls) {
    return '<svg class="ico ' + (cls || '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[name] || '') + '</svg>';
  };
  CRM.esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (m) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m];
    });
  };
  CRM.norm = function (s) {
    return String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
  };
  CRM.vnd = function (n) {
    return new Intl.NumberFormat('vi-VN').format(Number(n || 0)) + ' ₫';
  };
  CRM.parseMoney = function (raw) {
    var s = String(raw || '').trim().toLowerCase().replace(/\s+/g, '');
    var m = s.match(/^([0-9]+(?:[.,][0-9]+)?)(ty|t|tr|trieu|k)?$/);
    if (!m) return Math.max(0, Number(s.replace(/[^0-9]/g, '')) || 0);
    var num = Number(m[1].replace(',', '.'));
    var u = m[2] || '';
    if (u === 'k') return Math.round(num * 1000);
    if (u === 'tr' || u === 'trieu' || u === 't') return Math.round(num * 1000000);
    if (u === 'ty') return Math.round(num * 1000000000);
    return Math.round(num);
  };
  CRM.me = function () {
    return CRM.S.db.members.find(function (m) { return m.id === CRM.S.currentUserId; }) || CRM.S.db.members[0];
  };
  CRM.isManager = function () {
    var r = CRM.me().role;
    return r === 'owner' || r === 'manager';
  };
  CRM.canEditOwned = function (ownerId) {
    return CRM.isManager() || ownerId === CRM.me().id;
  };
  CRM.memberOf = function (id) { return CRM.S.db.members.find(function (m) { return m.id === id; }) || CRM.S.db.members[0]; };
  CRM.contactOf = function (id) { return CRM.S.db.contacts.find(function (c) { return c.id === id; }) || CRM.S.db.contacts[0]; };
  CRM.stageOf = function (id) { return CRM.S.db.stages.find(function (s) { return s.id === id; }) || CRM.S.db.stages[0]; };
  CRM.labelOf = function (id) { return CRM.S.db.labels.find(function (l) { return l.id === id; }); };
  CRM.openStageIds = function () { return CRM.S.db.stages.filter(function (s) { return s.type === 'open'; }).map(function (s) { return s.id; }); };

  CRM.toast = function (msg) {
    var el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    document.getElementById('toasts').appendChild(el);
    setTimeout(function () { el.remove(); }, 2500);
  };

  CRM.nav = function (route, extra) {
    var isSetting = ['/settings/pipeline', '/teams/1', '/account'].indexOf(route) !== -1;
    Object.assign(CRM.ui, extra || {}, {
      route: route,
      mobileMenu: false,
      editingNoteId: null,
      editingDealCommentId: null,
      errors: {},
      settingsOpen: isSetting ? true : CRM.ui.settingsOpen,
    });
    if (window.location.hash !== '#' + route) window.location.hash = '#' + route;
    if (CRM.render) CRM.render();
  };
})();
