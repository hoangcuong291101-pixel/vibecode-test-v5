/* Lõi: trạng thái, tiện ích, quyền, truy vấn, thao tác dữ liệu. Không thuộc sản phẩm thật.
   Luật quyền và câu chữ lấy từ web-app-frontend/modules/team-workspace/roles.ts và các service trong backend/modules/. */
(function () {
  var KEY = 'team-checklist-sketch-v4';
  var TC = window.TC = {};
  TC.APP_NAME = 'Việc nhóm';
  TC.PAGE_SIZE = 20;

  /* ---------- trạng thái ---------- */
  TC.S = null;
  TC.ui = {
    menu: null, dialog: null, drawer: false, sk: false, force: 'normal', sheet: null, edit: null, lightbox: null,
    auth: { displayName: '', username: '', password: '', errors: {} }, show: {}, forms: {}, lastPath: null, lastSheet: false
  };
  function fresh() { return { db: makeSeed(), session: null, mode: 'light' }; }
  function load() {
    var raw = null;
    try { raw = JSON.parse(localStorage.getItem(KEY)); } catch (e) { raw = null; }
    TC.S = raw && raw.db && raw.db.tasks ? raw : fresh();
  }
  TC.save = function () { try { localStorage.setItem(KEY, JSON.stringify(TC.S)); } catch (e) { /* hết chỗ lưu: bỏ qua */ } };
  TC.reset = function () { var mode = TC.S.mode; TC.S = fresh(); TC.S.mode = mode; TC.save(); };
  load();
  var db = function () { return TC.S.db; };

  /* ---------- tiện ích ---------- */
  TC.esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  TC.norm = function (s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase(); };
  TC.len = function (s) { return Array.from(String(s)).length; };
  TC.normaliseUsername = function (name) { return name.trim().replace(/[A-Z]/g, function (letter) { return letter.toLowerCase(); }); };
  TC.usernameProblem = function (name) {
    var length = TC.len(name);
    if (length === 0) return 'Vui lòng nhập tên đăng nhập.';
    if (length < 3) return 'Tên đăng nhập cần ít nhất 3 ký tự.';
    if (length > 30) return 'Tên đăng nhập tối đa 30 ký tự.';
    return /^[a-z0-9]+$/.test(name) ? '' : 'Tên đăng nhập không đúng định dạng (ví dụ: abc123).';
  };
  TC.nextId = function () { return db().nextId++; };
  TC.initials = function (name) {
    var w = String(name).trim().split(/\s+/).filter(Boolean);
    if (!w.length) return '?';
    return (Array.from(w[0])[0] + (w.length > 1 ? Array.from(w[w.length - 1])[0] : '')).toLocaleUpperCase('vi');
  };
  TC.COLORS = ['gray', 'red', 'orange', 'yellow', 'green', 'teal', 'blue', 'purple'];
  TC.COLOR_NAMES = { gray: 'Xám', red: 'Đỏ', orange: 'Cam', yellow: 'Vàng', green: 'Xanh lá', teal: 'Xanh ngọc', blue: 'Xanh dương', purple: 'Tím' };
  TC.ROLE_LABEL = { owner: 'Chủ nhóm', manager: 'Quản lý', member: 'Thành viên' };

  var P = {
    'list-checks': '<path d="m3 17 2 2 4-4"/><path d="m3 7 2 2 4-4"/><path d="M13 6h8"/><path d="M13 12h8"/><path d="M13 18h8"/>',
    'file-text': '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8m-8 4h8"/>',
    'bell': '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9m-8 12a2 2 0 0 0 4 0"/>',
    'plus': '<path d="M5 12h14"/><path d="M12 5v14"/>', 'check': '<path d="M20 6 9 17l-5-5"/>', 'x': '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    'chevron-down': '<path d="m6 9 6 6 6-6"/>', 'chevron-right': '<path d="m9 18 6-6-6-6"/>', 'chevron-left': '<path d="m15 18-6-6 6-6"/>',
    'ellipsis': '<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>',
    'link': '<path d="M10 13a4 4 0 0 0 6 0l4-4a4 4 0 0 0-6-6l-2 2"/><path d="M14 11a4 4 0 0 0-6 0l-4 4a4 4 0 0 0 6 6l2-2"/>',
    'ban': '<circle cx="12" cy="12" r="9"/><path d="m6 6 12 12"/>',
    'crown': '<path d="m2 8 5 4 5-6 5 6 5-4-2 9H4L2 8Z"/><path d="M5 21h14"/>',
    'info': '<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/>',
    'grip': '<circle cx="9" cy="5" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="9" cy="19" r="1"/><circle cx="15" cy="5" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="15" cy="19" r="1"/>',
    'message': '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
    'calendar': '<path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/>',
    'menu': '<path d="M4 12h16"/><path d="M4 6h16"/><path d="M4 18h16"/>',
    'sun': '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
    'moon': '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
    'log-out': '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>',
    'trash': '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><path d="M10 11v6"/><path d="M14 11v6"/>',
    'pencil': '<path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/>',
    'search': '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    'user-plus': '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><line x1="19" x2="19" y1="8" y2="14"/><line x1="22" x2="16" y1="11" y2="11"/>',
    'user-round': '<circle cx="12" cy="8" r="5"/><path d="M20 21a8 8 0 0 0-16 0"/>',
    'flag': '<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" x2="4" y1="22" y2="15"/>',
    'refresh': '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
    'circle': '<circle cx="12" cy="12" r="10"/>',
    'clock': '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
    'circle-check': '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
    'circle-alert': '<circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/>',
    'camera': '<path d="M13.997 4a2 2 0 0 1 1.76 1.05l.486.9A2 2 0 0 0 18.003 7H20a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h1.997a2 2 0 0 0 1.759-1.048l.489-.904A2 2 0 0 1 10.004 4z"/><circle cx="12" cy="13" r="3"/>',
    'image-plus': '<path d="M16 5h6"/><path d="M19 2v6"/><path d="M21 11.5V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7.5"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/><circle cx="9" cy="9" r="2"/>',
    'eye': '<path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/>',
    'eye-off': '<path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49"/><path d="M14.084 14.158a3 3 0 0 1-4.242-4.242"/><path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143"/><path d="m2 2 20 20"/>',
    'loader': '<path d="M21 12a9 9 0 1 1-6.219-8.56"/>'
  };
  TC.icon = function (n, cls) { return '<svg class="i ' + (cls || '') + '" viewBox="0 0 24 24" aria-hidden="true">' + (P[n] || '') + '</svg>'; };

  /* ---------- ngày giờ ---------- */
  var WD = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
  function p2(n) { return String(n).padStart(2, '0'); }
  TC.parseISO = function (s) { var p = s.split('-'); return new Date(Date.UTC(+p[0], +p[1] - 1, +p[2])); };
  TC.fmtShort = function (s) { var p = s.split('-'); return p[2] + '/' + p[1]; };
  TC.fmtFull = function (s) { var p = s.split('-'); return p[2] + '/' + p[1] + '/' + p[0]; };
  TC.diffDays = function (s) { return Math.round((TC.parseISO(s) - TC.parseISO(todayISO())) / 86400000); };
  TC.dueInfo = function (due, done) {
    var d = TC.diffDays(due);
    if (done) return { text: TC.fmtShort(due), tone: 'normal' };
    if (d < 0) return { text: 'Quá hạn ' + (-d) + ' ngày', tone: 'overdue' };
    if (d === 0) return { text: 'Hôm nay', tone: 'today' };
    if (d === 1) return { text: 'Ngày mai', tone: 'normal' };
    if (d < 7) return { text: WD[TC.parseISO(due).getUTCDay()], tone: 'normal' };
    return { text: TC.fmtShort(due), tone: 'normal' };
  };
  TC.todayText = function () { var d = TC.parseISO(todayISO()); return WD[d.getUTCDay()] + ', ngày ' + d.getUTCDate() + ' tháng ' + (d.getUTCMonth() + 1) + ' năm ' + d.getUTCFullYear(); };
  TC.fmtTime = function (ts) { var d = new Date(ts); return p2(d.getDate()) + '/' + p2(d.getMonth() + 1) + '/' + d.getFullYear() + ' ' + p2(d.getHours()) + ':' + p2(d.getMinutes()); };
  TC.relTime = function (ts) {
    var m = Math.floor((Date.now() - ts) / 60000);
    if (m < 1) return 'Vừa xong';
    if (m < 60) return m + ' phút trước';
    if (m < 1440) return Math.floor(m / 60) + ' giờ trước';
    return TC.fmtTime(ts);
  };
  TC.groupOf = function (t) {
    if (!TC.isOpen(t)) return 'done';
    if (!t.due) return 'noDate';
    var d = TC.diffDays(t.due);
    return d < 0 ? 'overdue' : d === 0 ? 'today' : d === 1 ? 'tomorrow' : d <= 6 ? 'thisWeek' : 'later';
  };

  /* ---------- quyền (web-app-frontend/modules/team-workspace/roles.ts) ---------- */
  var MEMBER_P = ['task.edit', 'subtask.edit', 'task.delete'];
  var MANAGER_P = MEMBER_P.concat(['team.view', 'label.create', 'label.edit', 'label.delete', 'comment.delete_any', 'invite.manage', 'status.manage']);
  var ROLE_P = { owner: MANAGER_P.concat(['workspace.edit', 'member.manage', 'ownership.transfer']), manager: MANAGER_P, member: MEMBER_P };
  TC.can = function (role, perm) { return !!role && ROLE_P[role].indexOf(perm) >= 0; };
  TC.PERMISSION_TABLE = [
    ['Tạo việc, xem việc được giao cho mình, sửa và xoá việc, thêm, sửa, xoá việc con, bình luận, sửa và xoá bình luận của mình', 'task.edit, subtask.edit, task.delete', true, true, true],
    ['Xem trang nhóm và mọi việc của nhóm', 'team.view', true, true, false],
    ['Tạo, sửa, xoá nhãn', 'label.create, label.edit, label.delete', true, true, false],
    ['Xoá bình luận của người khác', 'comment.delete_any', true, true, false],
    ['Mời bằng tên đăng nhập và thu hồi lời mời', 'invite.manage', true, true, false],
    ['Đổi tên, đổi màu nhóm', 'workspace.edit', true, false, false],
    ['Đổi vai trò, xoá thành viên', 'member.manage', true, false, false],
    ['Chuyển quyền chủ nhóm', 'ownership.transfer', true, false, false],
    ['Quản lý trạng thái công việc', 'status.manage', true, true, false],
    ['Xoá nhóm', '', true, false, false],
    ['Rời nhóm (chủ nhóm cần chuyển quyền trước)', '', false, true, true]
  ];

  /* ---------- truy vấn ---------- */
  TC.me = function () { return TC.user(TC.S.session); };
  TC.user = function (id) { return db().users.filter(function (u) { return u.id === id; })[0] || null; };
  TC.ws = function (id) { return db().workspaces.filter(function (w) { return w.id === id; })[0] || null; };
  TC.membership = function (wsId, uid) { return db().members.filter(function (m) { return m.ws === wsId && m.user === (uid || TC.S.session); })[0] || null; };
  TC.roleIn = function (wsId, uid) { var m = TC.membership(wsId, uid); return m ? m.role : null; };
  TC.membersOf = function (wsId) { return db().members.filter(function (m) { return m.ws === wsId; }); };
  TC.labelsOf = function (wsId) { return db().labels.filter(function (l) { return l.ws === wsId; }).sort(function (a, b) { return a.name.localeCompare(b.name, 'vi') || a.id - b.id; }); };
  TC.label = function (id) { return db().labels.filter(function (l) { return l.id === id; })[0] || null; };
  TC.status = function (id) { return db().statuses.find(function (entry) { return entry.id === id; }); };
  TC.statusesOf = function (ws) { return db().statuses.filter(function (entry) { return entry.ws === ws; }); };
  TC.defaultStatus = function (ws) { return TC.status(TC.ws(ws).defaultStatus); };
  TC.statusOptions = function (ws) {
    return (ws ? TC.statusesOf(ws) : db().statuses.filter(function (entry) { return TC.membership(entry.ws); }))
      .map(function (entry) { return [String(entry.id), ws ? entry.name : entry.name + ' (' + TC.ws(entry.ws).name + ')']; });
  };
  TC.statusUsage = function (id) { return db().tasks.filter(function (t) { return t.status === id; }).length; };
  TC.inviteFromLink = function (token) {
    return db().invitations.find(function (invite) {
      return invite.token === token && invite.status === 'pending' && !invite.to && invite.expiresAt > Date.now()
        && !TC.usernameProblem(invite.username) && !db().users.some(function (u) { return u.username === invite.username; });
    });
  };
  TC.byName = function (a, b) { return a.name.localeCompare(b.name, 'vi') || a.id - b.id; };
  /* nhóm của tôi theo tên, kèm vai trò */
  TC.myTeams = function () {
    return db().members.filter(function (m) { return m.user === TC.S.session; }).map(function (m) {
      var w = TC.ws(m.ws); return w && { id: w.id, name: w.name, color: w.color, role: m.role };
    }).filter(Boolean).sort(TC.byName);
  };
  TC.managedTeams = function () { return TC.myTeams().filter(function (t) { return t.role !== 'member'; }); };
  TC.canSee = function (t) {
    var r = TC.roleIn(t.ws);
    if (!r) return false;
    return r === 'member' ? t.assignee === TC.S.session : true;
  };
  TC.task = function (id) { var t = db().tasks.filter(function (x) { return x.id === id; })[0]; return t && TC.canSee(t) ? t : null; };
  TC.visibleTasks = function () { return db().tasks.filter(TC.canSee); };
  TC.isOpen = function (t) { return !TC.status(t.status).isComplete; };
  TC.openCountOf = function (wsId) {
    var r = TC.roleIn(wsId);
    return db().tasks.filter(function (t) { return t.ws === wsId && TC.isOpen(t) && (r !== 'member' || t.assignee === TC.S.session); }).length;
  };
  TC.commentsOf = function (tid) { return db().comments.filter(function (c) { return c.task === tid; }).sort(function (a, b) { return a.at - b.at || a.id - b.id; }); };
  TC.myOpenCount = function () { return db().tasks.filter(function (t) { return t.assignee === TC.S.session && TC.isOpen(t) && TC.membership(t.ws); }).length; };
  TC.myTasks = function () { return db().tasks.filter(function (t) { return t.assignee === TC.S.session && TC.membership(t.ws); }); };
  /* thứ tự: hạn tăng dần (không hạn cuối), ưu tiên, mới nhất */
  TC.cmpTask = function (a, b, sort) {
    if (sort === 'newest') return b.createdAt - a.createdAt || b.id - a.id;
    function dueCmp() { if (a.due && b.due) return a.due === b.due ? 0 : (a.due < b.due ? -1 : 1); return a.due ? -1 : (b.due ? 1 : 0); }
    return dueCmp() || (b.id - a.id);
  };
  TC.matchStatus = function (t, status) { return status === 'all' || t.status === Number(status); };
  TC.matchQuery = function (t, q) { var n = TC.norm(q).trim(); return !n || TC.norm(t.title + ' ' + t.description).indexOf(n) >= 0; };
  TC.usageOfLabel = function (id) { return db().tasks.filter(function (t) { return t.labels.indexOf(id) >= 0; }).length; };
  TC.unreadCount = function () { return TC.inbox().filter(function (n) { return !n.read; }).length; };
  TC.inbox = function () {
    return db().notifications.filter(function (n) {
      if (n.to !== TC.S.session) return false;
      if (n.task && !TC.task(n.task)) return false;
      return true;
    }).sort(function (a, b) { return b.at - a.at || b.id - a.id; });
  };
  TC.teamStats = function (wsId) {
    var r = TC.roleIn(wsId), mine = TC.S.session, today = todayISO();
    var open = db().tasks.filter(function (t) { return t.ws === wsId && TC.isOpen(t) && (r !== 'member' || t.assignee === mine); });
    return { open: open.length, overdue: open.filter(function (t) { return t.due && t.due < today; }).length, unassigned: r === 'member' ? 0 : open.filter(function (t) { return !t.assignee; }).length };
  };
  TC.memberStats = function (wsId, uid) {
    var open = db().tasks.filter(function (t) { return t.ws === wsId && t.assignee === uid && TC.isOpen(t); });
    return { open: open.length, overdue: open.filter(function (t) { return t.due && t.due < todayISO(); }).length };
  };

  /* ---------- thông báo (đọc trong backend/modules) ---------- */
  TC.notify = function (users, type, ws, task, invitation) {
    var seen = {};
    users.forEach(function (uid) {
      if (!uid || uid === TC.S.session || seen[uid]) return;
      seen[uid] = 1;
      db().notifications.push({ id: TC.nextId(), to: uid, actor: TC.S.session, type: type, ws: ws, task: task || null, invitation: invitation || null, at: Date.now(), read: false });
    });
  };
  /* người tạo, người làm và người từng bình luận, nếu còn thấy được việc */
  TC.notifyParticipants = function (t, type) {
    var cand = [t.createdBy, t.assignee].concat(TC.commentsOf(t.id).map(function (c) { return c.user; }));
    TC.notify(cand.filter(function (uid) {
      var role = uid && TC.roleIn(t.ws, uid);
      return role && (role !== 'member' || t.assignee === uid);
    }), type, t.ws, t.id);
  };

  /* ---------- thao tác dữ liệu ---------- */
  TC.createTask = function (ws, f, subs) {
    var initialStatus = TC.defaultStatus(ws), now = Date.now();
    var t = { id: TC.nextId(), ws: ws, title: f.title.trim(), description: f.description.trim(), status: initialStatus.id, due: f.due || null,
      assignee: f.assignee, createdBy: TC.S.session, completedAt: initialStatus.isComplete ? now : null, createdAt: now, labels: f.labels.slice(),
      subtasks: subs.map(function (s) { return { id: TC.nextId(), title: s.title, done: s.done }; }) };
    db().tasks.push(t);
    if (t.assignee) TC.notify([t.assignee], 'assigned', ws, t.id);
    TC.save(); return t;
  };
  TC.updateTask = function (t, f) {
    var before = { assignee: t.assignee, status: t.status };
    t.title = f.title.trim(); t.description = f.description.trim(); t.due = f.due || null; t.assignee = f.assignee; t.labels = f.labels.slice();
    if (f.status !== t.status) { t.status = f.status; t.completedAt = TC.status(f.status).isComplete ? (t.completedAt || Date.now()) : null; }
    if (t.assignee && t.assignee !== before.assignee) TC.notify([t.assignee], 'assigned', t.ws, t.id);
    if (t.status !== before.status) TC.notifyParticipants(t, 'status_changed');
    TC.save();
  };
  TC.setStatus = function (t, status) {
    status = Number(status);
    if (t.status === status || !TC.statusesOf(t.ws).some(function (entry) { return entry.id === status; })) return;
    t.status = status; t.completedAt = TC.status(status).isComplete ? (t.completedAt || Date.now()) : null;
    TC.notifyParticipants(t, 'status_changed'); TC.save();
  };
  TC.deleteTask = function (id) {
    db().tasks = db().tasks.filter(function (t) { return t.id !== id; });
    db().comments = db().comments.filter(function (c) { return c.task !== id; });
    db().notifications = db().notifications.filter(function (n) { return n.task !== id; });
    TC.save();
  };
  TC.removeMember = function (wsId, uid) {
    db().tasks.forEach(function (t) { if (t.ws === wsId && t.assignee === uid && TC.isOpen(t)) t.assignee = null; });
    db().members = db().members.filter(function (m) { return !(m.ws === wsId && m.user === uid); });
    TC.save();
  };
  TC.createTeam = function (name, color) {
    var w = { id: TC.nextId(), name: name, color: color, defaultStatus: TC.nextId() };
    db().workspaces.push(w);
    db().statuses.push({ id: w.defaultStatus, ws: w.id, name: 'Chưa bắt đầu', color: 'gray', isComplete: false });
    db().members.push({ ws: w.id, user: TC.S.session, role: 'owner', joined: todayISO() });
    TC.save(); return w;
  };
  TC.deleteTeam = function (id) {
    var d = db(), tids = d.tasks.filter(function (t) { return t.ws === id; }).map(function (t) { return t.id; });
    d.tasks = d.tasks.filter(function (t) { return t.ws !== id; });
    d.comments = d.comments.filter(function (c) { return tids.indexOf(c.task) < 0; });
    d.labels = d.labels.filter(function (l) { return l.ws !== id; });
    d.statuses = d.statuses.filter(function (entry) { return entry.ws !== id; });
    d.members = d.members.filter(function (m) { return m.ws !== id; });
    d.invitations = d.invitations.filter(function (i) { return i.ws !== id; });
    d.notifications = d.notifications.filter(function (n) { return n.ws !== id; });
    d.workspaces = d.workspaces.filter(function (w) { return w.id !== id; });
    TC.save();
  };
  TC.setMode = function (m) { TC.S.mode = m; document.documentElement.setAttribute('data-mode', m); TC.save(); };

  /* ---------- toast (sonner, góc dưới phải) ---------- */
  TC.toast = function (msg, err) {
    var box = document.getElementById('toasts'), el = document.createElement('div');
    el.className = 'toast' + (err ? ' err' : ' ok'); el.setAttribute('role', 'status');
    el.innerHTML = TC.icon(err ? 'circle-alert' : 'circle-check') + '<span class="toast-t"></span>';
    el.querySelector('.toast-t').textContent = msg;
    box.appendChild(el);
    setTimeout(function () { el.classList.add('out'); setTimeout(function () { el.remove(); }, 200); }, 3600);
  };

  /* ---------- route (hash như web-app-frontend/core/router.ts) ---------- */
  TC.route = function () {
    var h = location.hash.replace(/^#/, ''), i = h.indexOf('?'), path = (i < 0 ? h : h.slice(0, i)) || '/';
    return { path: path, query: new URLSearchParams(i < 0 ? '' : h.slice(i + 1)) };
  };
  TC.buildHash = function (path, params) {
    var qs = new URLSearchParams();
    Object.keys(params || {}).forEach(function (k) { var v = params[k]; if (v !== null && v !== undefined && v !== '') qs.set(k, String(v)); });
    var s = qs.toString();
    return '#' + path + (s ? '?' + s : '');
  };
  TC.navigate = function (path, params, replace) {
    var h = TC.buildHash(path, params);
    if (location.hash === h) { TC.render(); return; }
    if (replace) location.replace(h); else location.hash = h;
  };
  TC.setQuery = function (updates, replace) {
    var r = TC.route(), q = new URLSearchParams(r.query.toString());
    Object.keys(updates).forEach(function (k) { var v = updates[k]; if (v === null || v === undefined || v === '') q.delete(k); else q.set(k, String(v)); });
    var s = q.toString(), h = '#' + r.path + (s ? '?' + s : '');
    if (location.hash === h) { TC.render(); return; }
    if (replace) location.replace(h); else location.hash = h;
  };
  TC.teamId = function (path) { var m = /^\/teams\/(\d+)\/?$/.exec(path); return m ? +m[1] : null; };
})();
