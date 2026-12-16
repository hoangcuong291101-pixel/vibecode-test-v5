/* Giao diện (1/3): phần tử chung, đăng nhập, thanh bên, thẻ việc, Việc của tôi, Tìm kiếm, Ghi chú, Thông báo.
   Chữ hiển thị lấy từ web-app-frontend (không từ tài liệu cũ). Không thuộc sản phẩm thật. */
(function () {
  var TC = window.TC, E = TC.esc, I = TC.icon, V = TC.V = {};

  /* ---------- phần tử nhỏ ---------- */
  function test(name) { return name ? ' data-test="' + E(name) + '"' : ''; }
  V.test = test;
  function part(prefix, suffix) { return prefix ? prefix + '-' + suffix : null; }
  V.swatch = function (color, size) { return '<span class="team-swatch c-' + color + (size ? ' ' + size : '') + '" aria-hidden="true"></span>'; };
  V.avatar = function (u, size) {
    size = size || 'md';
    if (!u) return '<span class="avatar ' + size + ' unassigned" role="img" aria-label="Chưa giao" title="Chưa giao">' + I('user-round') + '</span>';
    if (u.avatar) return '<img class="avatar ' + size + '" src="' + E(u.avatar) + '" alt="" aria-label="' + E(u.displayName) + '" title="' + E(u.displayName) + '">';
    return '<span class="avatar ' + size + ' tone-' + TC.COLORS[u.id % TC.COLORS.length] + '" title="' + E(u.displayName) + '"><span aria-hidden="true">' + E(TC.initials(u.displayName)) + '</span><span class="sr">' + E(u.displayName) + '</span></span>';
  };
  V.chip = function (l) { return '<span class="chip tone-' + l.color + '">' + E(l.name) + '</span>'; };
  V.btn = function (label, act, o) {
    o = o || {};
    return '<button type="button" class="btn ' + (o.cls || 'btn-outline') + '" data-act="' + act + '"' + test(o.testId) + (o.attrs ? ' ' + o.attrs : '') + (o.disabled ? ' disabled' : '') + '>' + (o.icon ? I(o.icon) : '') + E(label) + '</button>';
  };
  V.iconBtn = function (icon, label, act, o) {
    o = o || {};
    return '<button type="button" class="btn btn-ghost btn-icon ' + (o.cls || '') + '" data-act="' + act + '" aria-label="' + E(label) + '" title="' + E(label) + '"' + test(o.testId) + (o.attrs ? ' ' + o.attrs : '') + '>' + I(icon) + '</button>';
  };
  V.errText = function (text, field, testId) { return text ? '<p class="err' + (field ? ' field' : '') + '" role="alert"' + test(testId) + '>' + E(text) + '</p>' : ''; };
  var USERNAME_RULES = ['Từ 3 đến 30 ký tự', 'Chỉ gồm chữ thường không dấu và số'];
  var PASSWORD_RULES = ['Từ 6 đến 125 ký tự', 'Có cả chữ và số. Chữ có thể viết hoa hoặc viết thường', 'Không dùng dấu, khoảng trắng hoặc ký tự đặc biệt'];

  function rulesList(rules, ticks) {
    return '<ul class="auth-rules">' + rules.map(function (rule) {
      return '<li>' + (ticks ? I('check') : '') + '<span>' + E(rule) + '</span></li>';
    }).join('') + '</ul>';
  }
  function fieldLabel(o) {
    var label = '<label for="' + o.id + '">' + E(o.label) + '</label>';
    if (!o.help) return label;
    return '<div class="auth-field-label">' + label +
      '<details class="auth-help"><summary aria-label="Định dạng ' + E(o.label.toLowerCase()) + '"' + test(part(o.testId, 'help')) + '>' + I('info') +
      '</summary><div class="auth-help-tip">' + rulesList(o.help, false) + '</div></details></div>';
  }
  function fieldHint(o) {
    return o.rules ? '<div id="' + o.id + '-hint"' + test(part(o.testId, 'hint')) + '>' + rulesList(o.rules, true) + '</div>' : '';
  }
  V.textField = function (o) {
    var ctl = o.multiline
      ? '<textarea class="input" id="' + o.id + '" data-m="' + o.model + '"' + test(o.testId) + ' rows="' + (o.rows || 4) + '"' + (o.max ? ' maxlength="' + o.max + '"' : '') + (o.ph ? ' placeholder="' + E(o.ph) + '"' : '') + (o.invalid ? ' aria-invalid="true"' : '') + '>' + E(o.value) + '</textarea>'
      : '<input class="input" id="' + o.id + '" data-m="' + o.model + '"' + test(o.testId) + ' value="' + E(o.value) + '"' + (o.readOnly ? ' readonly' : '') + (o.type ? ' type="' + o.type + '"' : '') + (o.max ? ' maxlength="' + o.max + '"' : '') + (o.ph ? ' placeholder="' + E(o.ph) + '"' : '') + ' autocomplete="' + (o.auto || 'off') + '"' + (o.invalid || o.error ? ' aria-invalid="true"' : '') + (o.rules ? ' aria-describedby="' + o.id + '-hint"' : '') + '>';
    return '<div class="tf">' + fieldLabel(o) + ctl + V.errText(o.error, true, part(o.testId, 'error')) + fieldHint(o) + '</div>';
  };
  V.passwordField = function (o) {
    var show = !!TC.ui.show[o.id];
    return '<div class="tf">' + fieldLabel(o) + '<div class="pw"><input class="input" id="' + o.id + '" data-m="' + o.model + '"' + test(o.testId) + ' type="' + (show ? 'text' : 'password') + '" value="' + E(o.value) + '" autocomplete="' + o.auto + '"' + (o.ph ? ' placeholder="' + E(o.ph) + '"' : '') + (o.error ? ' aria-invalid="true"' : '') + (o.rules ? ' aria-describedby="' + o.id + '-hint"' : '') + '>' +
      '<button type="button" class="btn btn-ghost btn-icon pw-btn" data-act="pw-toggle" data-id="' + o.id + '" aria-label="' + (show ? 'Ẩn mật khẩu' : 'Hiện mật khẩu') + '" aria-pressed="' + show + '"' + test(part(o.testId, 'toggle')) + '>' + I(show ? 'eye-off' : 'eye') + '</button></div>' +
      (o.hint ? '<p class="muted small-t"' + test(part(o.testId, 'hint')) + '>' + E(o.hint) + '</p>' : '') + V.errText(o.error, true, part(o.testId, 'error')) + fieldHint(o) + '</div>';
  };
  /* Select kiểu shadcn: o = {value, options [[v,label]], label, cls, attrs, icon} */
  V.select = function (o) {
    return '<span class="sel ' + (o.cls || '') + '">' + (o.icon ? '<span class="sel-icon">' + o.icon + '</span>' : '') + '<select aria-label="' + E(o.label || '') + '"' + (o.id ? ' id="' + o.id + '"' : '') + test(o.testId) + ' ' + (o.attrs || '') + (o.disabled ? ' disabled' : '') + '>' +
      o.options.map(function (p) { return '<option value="' + E(p[0]) + '"' + (String(p[0]) === String(o.value) ? ' selected' : '') + '>' + E(p[1]) + '</option>'; }).join('') +
      '</select>' + I('chevron-down', 'sel-caret') + '</span>';
  };
  V.qSelect = function (key, label, options, value, cls, testId) { return V.select({ options: options, value: value, label: label, cls: cls, testId: testId, attrs: 'data-q="' + key + '"' }); };
  V.statusOptions = [['all', 'Mọi trạng thái']];
  V.statusFilter = function (value, testId, ws) { return V.qSelect('status', 'Lọc theo trạng thái', V.statusOptions.concat(TC.statusOptions(ws)), value, 'w44', testId); };
  V.statusSelect = function (task) {
    return V.select({ options: TC.statusOptions(task.ws), value: task.status, testId: 'task-status', label: 'Trạng thái: ' + task.title, cls: 'status-sel tone-' + TC.status(task.status).color + ' w40', attrs: 'data-status-task="' + task.id + '"' });
  };
  V.pageTitle = function (title, count, actions, lead, testPrefix) {
    return '<header class="page-title">' + '<div class="pt-l">' + (lead || '') + '<h1' + test(part(testPrefix, 'title')) + '>' + E(title) + '</h1>' +
      (count !== undefined && count !== null ? '<span class="count-box"' + test(part(testPrefix, 'count')) + '>' + count + '</span>' : '') + '</div>' + (actions ? '<div class="pt-r">' + actions + '</div>' : '') + '</header>';
  };
  V.empty = function (title, hint, action, testId) {
    return '<div class="empty"' + test(testId) + '><p class="empty-t">' + E(title) + '</p>' + (hint ? '<p>' + E(hint) + '</p>' : '') + (action ? '<div class="empty-a">' + action + '</div>' : '') + '</div>';
  };
  V.skeleton = function (rows, testId) {
    var s = '';
    for (var i = 0; i < (rows || 3); i++) s += '<div class="skel-row"><span class="skel grow h10"></span><span class="skel w36 h9"></span></div>';
    return '<div class="skel-wrap" aria-busy="true" aria-label="Đang tải"' + test(testId) + '>' + s + '</div>';
  };
  V.loadError = function (msg, testPrefix) {
    return '<div class="load-error" role="alert"' + test(part(testPrefix, 'error')) + '><p>' + E(msg || 'Không tải được danh sách việc.') + '</p>' + V.btn('Thử lại', 'sk-normal', { icon: 'refresh', testId: part(testPrefix, 'retry') }) + '</div>';
  };
  V.pager = function (page, pages, act, testPrefix) {
    if (pages <= 1) return '';
    return '<nav class="pager" aria-label="Phân trang"' + test(part(testPrefix, 'pagination')) + '><button type="button" class="btn btn-outline"' + test(part(testPrefix, 'previous')) + ' data-act="' + act + '" data-v="' + (page - 1) + '" aria-label="Trang trước"' + (page <= 1 ? ' disabled' : '') + '>' + I('chevron-left') + 'Trước</button>' +
      '<span class="muted" aria-live="polite">Trang ' + page + ' / ' + pages + '</span>' +
      '<button type="button" class="btn btn-outline"' + test(part(testPrefix, 'next')) + ' data-act="' + act + '" data-v="' + (page + 1) + '" aria-label="Trang sau"' + (page >= pages ? ' disabled' : '') + '>Sau' + I('chevron-right') + '</button></nav>';
  };
  V.menu = function (key, items, label, testId) {
    var open = TC.ui.menu === key;
    return '<span class="menu-wrap"><button type="button" class="btn btn-ghost btn-icon" data-act="menu"' + test(testId) + ' data-key="' + key + '" aria-haspopup="menu" aria-expanded="' + open + '" aria-label="' + E(label) + '">' + I('ellipsis') + '</button>' +
      (open ? '<div class="menu" role="menu">' + items.map(function (it) {
        return '<button type="button" role="menuitem" class="menu-item' + (it.danger ? ' danger' : '') + '" data-act="' + it.act + '" ' + (it.attrs || '') + test(it.testId) + '>' + I(it.icon) + it.label + '</button>';
      }).join('') + '</div>' : '') + '</span>';
  };
  V.colorPicker = function (model, value, label, testId) {
    return '<div class="colors" role="group" aria-label="' + E(label) + '"' + test(testId) + '>' + TC.COLORS.map(function (c) {
      return '<button type="button" class="color-opt c-' + c + '" aria-pressed="' + (c === value) + '" aria-label="' + TC.COLOR_NAMES[c] + '" title="' + TC.COLOR_NAMES[c] + '" data-act="color" data-model="' + model + '" data-v="' + c + '" data-id="' + c + '"' + test(part(testId, 'option')) + '>' + (c === value ? I('check') : '') + '</button>';
    }).join('') + '</div>';
  };

  /* ---------- thẻ việc (ItemCard + TaskCard) ---------- */
  V.taskCard = function (t, o) {
    o = o || {};
    var done = !TC.isOpen(t), w = TC.ws(t.ws), meta = [], sel = String(t.id) === TC.route().query.get('task');
    if (t.due) { var d = TC.dueInfo(t.due, done); meta.push('<span data-test="task-due" class="due ' + d.tone + '">' + I('calendar', 's') + E(d.text) + '</span>'); }
    if (t.subtasks.length) meta.push('<span data-test="task-subtasks-count" class="tab-n" title="Việc con đã xong">' + t.subtasks.filter(function (s) { return s.done; }).length + '/' + t.subtasks.length + '</span>');
    if (t.labels.length) {
      var ls = t.labels.map(TC.label).filter(Boolean);
      meta.push('<span data-test="task-labels" class="meta-labels">' + ls.slice(0, 2).map(V.chip).join('') + (ls.length > 2 ? '<span>+' + (ls.length - 2) + '</span>' : '') + '</span>');
    }
    var cc = TC.S.db.comments.filter(function (c) { return c.task === t.id; }).length;
    if (cc) meta.push('<span data-test="task-comments-count" class="cmt" title="Bình luận">' + I('message', 's') + '<span class="tab-n">' + cc + '</span></span>');
    if (o.assignee) meta.push(V.avatar(TC.user(t.assignee), 'sm'));
    var facts = meta.length ? '<span class="item-meta">' + meta.map(function (m, i) { return '<span class="item-fact">' + (i ? '<span class="vbar" aria-hidden="true"></span>' : '') + m + '</span>'; }).join('') + '</span>' : '';
    var desc = t.description.trim();
    var rowTest = o.kanban ? 'my-tasks-kanban-card' : 'task-row';
    var openTest = o.kanban ? 'my-tasks-kanban-open' : 'task-open';
    var drag = o.kanban ? ' draggable="true" data-kanban-task="' + t.id + '"' : '';
    return '<div' + test(rowTest) + ' data-id="' + t.id + '" class="item-card' + (o.kanban ? ' kanban-card' : '') + (sel ? ' selected' : '') + '"' + drag + '>' +
      '<button type="button" class="item-body"' + test(openTest) + ' data-act="open-task" data-id="' + t.id + '" data-ws="' + t.ws + '">' +
      '<span class="item-l1"><span class="item-title' + (done ? ' muted' : '') + '">' + E(t.title) + '</span>' + (o.team ? '<span class="item-aside" data-test="task-team">' + V.swatch(w.color) + E(w.name) + '</span>' : '') + '</span>' +
      (desc ? '<span class="item-desc" data-test="task-description">' + E(desc) + '</span>' : '') + facts + '</button>' +
      (o.kanban ? '<span class="kanban-handle" data-kanban-handle aria-hidden="true">' + I('grip') + '</span>' : '') +
      '<div class="item-actions">' + V.statusSelect(t) +
      (o.kanban ? '' : V.iconBtn('pencil', 'Sửa việc', 'open-task', { testId: 'task-edit', attrs: 'data-id="' + t.id + '" data-ws="' + t.ws + '"' }) +
        V.iconBtn('trash', 'Xoá việc', 'task-delete', { testId: 'task-delete', cls: 'btn-danger-ghost', attrs: 'data-id="' + t.id + '"' })) + '</div></div>';
  };
  V.cardList = function (label, tasks, o, testId) { return '<section aria-label="' + label + '" class="card-list enter-list"' + test(testId) + '>' + tasks.map(function (t) { return V.taskCard(t, o); }).join('') + '</section>'; };

  /* ---------- đăng nhập (AuthLayout) ---------- */
  V.authLayout = function (title, body) {
    var wave = '<svg class="curve curve-r" viewBox="0 0 64 100" preserveAspectRatio="none" aria-hidden="true"><path d="M64 0H40C14 10 4 22 20 34C34 46 8 58 16 72C22 84 34 92 26 100H64Z"/></svg>' +
      '<svg class="curve curve-b" viewBox="0 0 100 24" preserveAspectRatio="none" aria-hidden="true"><path d="M0 24V14C10 4 20 6 28 12C38 18 46 8 58 6C72 4 80 14 90 10C94 8 98 6 100 4V24Z"/></svg>';
    return '<div class="auth"><section data-test="auth-brand" class="auth-hero"><div class="brand"><span class="brand-logo">' + I('list-checks') + '</span><span class="brand-name">' + TC.APP_NAME + '</span></div>' +
      '<div class="hero-body"><h2>Việc của cả nhóm, gọn trong một danh sách</h2><ul class="benefits">' +
      '<li>' + I('calendar') + '<span>Giao việc và đặt hạn cho từng người</span></li><li>' + I('list-checks') + '<span>Ai cũng thấy ngay việc của mình hôm nay</span></li><li>' + I('user-plus') + '<span>Mời đồng nghiệp bằng tên đăng nhập</span></li></ul></div>' + wave + '</section>' +
      '<main class="auth-pane"><div class="auth-box"><h1 data-test="auth-title">' + E(title) + '</h1><div class="auth-body">' + body + '</div></div></main></div>';
  };
  V.signIn = function () {
    var a = TC.ui.auth, er = a.errors;
    return V.authLayout('Đăng nhập', '<form data-test="sign-in-form" data-submit="sign-in" novalidate class="stack">' +
      V.textField({ id: 'auth-username', testId: 'sign-in-username', ph: 'Ví dụ: abc123', label: 'Tên đăng nhập', help: USERNAME_RULES, model: 'auth.username', value: a.username, auto: 'username', error: er.username }) +
      V.passwordField({ id: 'auth-password', testId: 'sign-in-password', ph: 'Nhập mật khẩu', label: 'Mật khẩu', model: 'auth.password', value: a.password, auto: 'current-password', help: PASSWORD_RULES, error: er.password }) +
      V.errText(er.form, false, 'sign-in-error') + '<div class="auth-actions"><button data-test="sign-in-submit" type="submit" class="btn btn-primary btn-lg">Đăng nhập</button><a class="btn btn-outline btn-lg" data-test="sign-in-to-sign-up" href="#/sign-up">Tạo tài khoản</a></div></form>' +
      '<p data-test="sign-in-demo" class="muted small-t">Tài khoản dùng thử: demo / demo123.</p>');
  };
  V.signUp = function () {
    var a = TC.ui.auth, er = a.errors;
    var token = TC.route().query.get('invite'), invite = token && TC.inviteFromLink(token);
    if (token && !invite) return V.authLayout('Tạo tài khoản', V.errText('Liên kết mời không còn hiệu lực.', false, 'sign-up-invite-error') +
      '<a class="btn btn-outline" data-test="sign-up-invite-clear" href="#/sign-up">Đăng ký tài khoản khác</a>');
    return V.authLayout('Tạo tài khoản', (invite ? '<p data-test="sign-up-invite-team">Lời mời vào nhóm <strong>' + E(TC.ws(invite.ws).name) + '</strong></p>' : '') +
      '<form data-test="sign-up-form" data-submit="sign-up" novalidate class="stack">' +
      V.textField({ id: 'auth-display-name', testId: 'sign-up-display-name', ph: 'Ví dụ: Nguyễn Minh Anh', label: 'Tên hiển thị', rules: ['Từ 1 đến 50 ký tự. Có thể dùng tiếng Việt có dấu'], model: 'auth.displayName', value: a.displayName, auto: 'name', error: er.displayName }) +
      V.textField({ id: 'auth-username', testId: 'sign-up-username', ph: 'Ví dụ: abc123', label: 'Tên đăng nhập', rules: USERNAME_RULES, model: 'auth.username', value: invite ? invite.username : a.username, readOnly: !!invite, auto: 'username', error: er.username }) +
      V.passwordField({ id: 'auth-password', testId: 'sign-up-password', ph: 'Tạo mật khẩu', label: 'Mật khẩu', model: 'auth.password', value: a.password, auto: 'new-password', rules: PASSWORD_RULES, error: er.password }) +
      V.errText(er.form, false, 'sign-up-error') + '<div class="auth-actions"><button data-test="sign-up-submit" type="submit" class="btn btn-primary btn-lg">Tạo tài khoản</button><a class="btn btn-outline btn-lg" data-test="sign-up-to-sign-in" href="#/sign-in">Đăng nhập</a></div></form>');
  };

  /* ---------- thanh bên (SidebarContent) ---------- */
  V.sidebar = function (r) {
    var me = TC.me(), teams = TC.myTeams(), managed = TC.managedTeams(), activeTeam = TC.teamId(r.path), unread = TC.unreadCount();
    function badge(n, testId) { return n > 0 ? '<span class="nb"' + test(testId) + '>' + n + '</span>' : ''; }
    function nav(href, path, label, icon, count, testId) {
      return '<a class="nav-item"' + test(testId) + ' href="#' + href + '" ' + (r.path === path ? 'aria-current="page"' : '') + ' aria-label="' + label + (count > 0 ? ', ' + count : '') + '" title="' + label + '" data-close-drawer><span class="nav-i">' + I(icon) + '</span><span class="nav-t">' + label + '</span>' + badge(count, testId + '-count') + '</a>';
    }
    var h = '<div class="sb-brand">' + TC.APP_NAME + '</div>' +
      '<form class="sb-search" role="search" data-submit="search">' + I('search') + '<input name="q" type="search" placeholder="Tìm việc" aria-label="Tìm việc" data-test="sidebar-search" autocomplete="off" value="' + E(r.path === '/search' ? (r.query.get('q') || '') : '') + '"></form>' +
      '<nav aria-label="Menu chính" class="sb-nav">' +
      (teams.length ? '<button type="button" class="nav-create" data-test="sidebar-create-task" data-act="sheet-task" data-close-drawer>' + I('plus') + 'Tạo việc</button>' : '') +
      nav('/', '/', 'Việc của tôi', 'list-checks', TC.myOpenCount(), 'sidebar-my-tasks') + nav('/notes', '/notes', 'Ghi chú', 'file-text', 0, 'sidebar-notes') + nav('/notifications', '/notifications', 'Thông báo', 'bell', unread, 'sidebar-notifications') +
      '<p class="nav-group">Quản lý nhóm</p>' + (managed.length ? '' : '<p data-test="sidebar-teams-empty" class="nav-empty">Chưa có nhóm.</p>') +
      managed.map(function (t) {
        return '<a class="nav-item" data-test="sidebar-team" data-id="' + t.id + '" href="#/teams/' + t.id + '" ' + (activeTeam === t.id ? 'aria-current="page"' : '') + ' title="' + E(t.name) + '" data-close-drawer><span class="nav-i">' + V.swatch(t.color) + '</span><span class="nav-t">' + E(t.name) + '</span>' + badge(TC.openCountOf(t.id), 'sidebar-team-count') + '</a>';
      }).join('') +
      '<button type="button" class="nav-item nav-muted" data-test="sidebar-create-team" data-act="sheet-team" data-close-drawer><span class="nav-i">' + I('plus') + '</span><span class="nav-t">Tạo nhóm</span></button></nav>' +
      '<div class="sb-foot"><a class="nav-item nav-user" data-test="sidebar-account" href="#/account" ' + (r.path === '/account' ? 'aria-current="page"' : '') + ' aria-label="Tài khoản: ' + E(me.displayName) + '" title="Tài khoản" data-close-drawer>' + V.avatar(me) +
      '<span class="nu-t"><span class="nu-n">' + E(me.displayName) + '</span><span class="nu-u">@' + E(me.username) + '</span></span></a>' +
      '<button type="button" class="nav-item" data-test="sidebar-sign-out" data-act="sign-out"><span class="nav-i">' + I('log-out') + '</span><span class="nav-t">Đăng xuất</span></button></div>';
    return h;
  };

  /* ---------- Việc của tôi ---------- */
  var BLOCKS = [['overdue', 'Quá hạn', true], ['today', 'Hôm nay', true], ['tomorrow', 'Ngày mai'], ['thisWeek', 'Tuần này'], ['later', 'Sau này'], ['noDate', 'Không có hạn'], ['done', 'Hoàn thành', true]];
  function idParam(v) { var n = Number(v); return Number.isInteger(n) && n > 0 ? n : null; }
  function statusParam(v) { return TC.statusOptions().some(function (option) { return option[0] === v; }) ? v : 'all'; }
  V.statusParam = statusParam;
  V.pageParam = function (v) { var n = Number(v); return Number.isInteger(n) && n >= 1 ? n : 1; };

  V.myTasks = function (r) {
    var force = TC.ui.force, teams = TC.myTeams();
    var q = r.query, view = q.get('view'), teamId = idParam(q.get('team')), labelId = idParam(q.get('label'));
    if (view !== 'due' && view !== 'kanban') view = 'list';
    if (!teams.some(function (team) { return team.id === teamId; })) teamId = null;
    if (view === 'kanban' && !teamId && teams.length) teamId = teams[0].id;
    var status = view === 'kanban' ? 'all' : statusParam(q.get('status'));
    if (status !== 'all' && teamId && TC.status(+status).ws !== teamId) status = 'all';
    var filtered = status !== 'all' || (view !== 'kanban' && teamId !== null) || labelId !== null;
    var list = TC.myTasks().filter(function (t) {
      return TC.matchStatus(t, status) && (!teamId || t.ws === teamId) && (!labelId || t.labels.indexOf(labelId) >= 0);
    }).sort(function (a, b) { return TC.cmpTask(a, b, 'due'); });
    if (force === 'empty') list = [];
    var total = list.length, nothingAtAll = force === 'empty' ? !filtered : (total === 0 && !filtered);
    var head = V.pageTitle('Việc của tôi', force === 'loading' || force === 'error' ? null : total, null, null, 'my-tasks') + '<p data-test="my-tasks-today" class="muted">' + E(TC.todayText()) + '</p>';
    var teamVal = teamId && teams.some(function (t) { return t.id === teamId; }) ? String(teamId) : 'all';
    var labels = [];
    teams.forEach(function (t) { if (teamId && t.id !== teamId) return; TC.labelsOf(t.id).forEach(function (l) { labels.push([String(l.id), teamId ? l.name : l.name + ' (' + t.name + ')']); }); });
    var labelVal = labelId && labels.some(function (l) { return l[0] === String(labelId); }) ? String(labelId) : 'all';
    var tm = teams.filter(function (t) { return String(t.id) === teamVal; })[0];
    var filters = '';
    if (!nothingAtAll || teams.length) {
      filters = '<div role="group" aria-label="Lọc việc" class="filters"><div role="group" aria-label="Kiểu hiển thị" class="vswitch">' +
        [['list', 'Danh sách'], ['due', 'Theo hạn'], ['kanban', 'Kanban']].map(function (it) { return '<button type="button" class="btn btn-ghost btn-sm' + (view === it[0] ? ' on' : '') + '" aria-pressed="' + (view === it[0]) + '" data-act="my-view" data-test="my-tasks-view-' + it[0] + '" data-v="' + it[0] + '">' + it[1] + '</button>'; }).join('') + '</div>' +
        (view === 'kanban' ? '' : V.statusFilter(status, 'my-tasks-filter-status', teamId)) +
        V.select({ value: teamVal, testId: 'my-tasks-filter-team', label: 'Lọc theo nhóm', cls: 'w44', attrs: 'data-q="team" data-reset="label,status"', icon: tm ? V.swatch(tm.color) : '', options: (view === 'kanban' ? [] : [['all', 'Mọi nhóm']]).concat(teams.map(function (t) { return [String(t.id), t.name]; })) }) +
        V.qSelect('label', 'Lọc theo nhãn', [['all', 'Mọi nhãn']].concat(labels), labelVal, 'w48', 'my-tasks-filter-label') +
        (filtered ? '<button type="button" class="btn btn-ghost" data-act="my-clear" data-test="my-tasks-clear-filters">' + I('x') + 'Xoá bộ lọc</button>' : '') + '</div>';
    }
    var body;
    if (force === 'loading') body = V.skeleton(4, 'my-tasks-loading');
    else if (force === 'error') body = V.loadError(null, 'my-tasks');
    else if (view === 'kanban' && teamId) body = V.kanban(teamId, list);
    else if (nothingAtAll) body = V.empty('Chưa có việc nào.', 'Việc giao cho bạn sẽ hiện ở đây.', null, 'my-tasks-empty');
    else if (total === 0) body = V.empty('Không có việc nào khớp.', '', filtered ? V.btn('Xoá bộ lọc', 'my-clear', { testId: 'my-tasks-empty-clear-filters' }) : '', 'my-tasks-empty');
    else if (view === 'due') {
      var groups = {}; list.forEach(function (t) { (groups[TC.groupOf(t)] = groups[TC.groupOf(t)] || []).push(t); });
      body = '<div class="blocks enter-list">' + BLOCKS.map(function (b) {
        var arr = groups[b[0]] || [], keep = b[0] === 'today' && (status === 'all' || !TC.status(+status).isComplete);
        if (!arr.length && !keep) return '';
        return '<section data-test="my-tasks-due-group" data-id="' + b[0] + '" aria-label="' + b[1] + '" class="block' + (b[2] ? ' wide' : '') + '"><h2>' + b[1] + '<span data-test="my-tasks-due-count" class="bn' + (b[0] === 'overdue' ? ' danger' : '') + '">' + arr.length + '</span></h2>' +
          (arr.length ? '<div class="stack-2">' + arr.map(function (t) { return V.taskCard(t, { team: true }); }).join('') + '</div>' : '<p data-test="my-tasks-due-today-empty" class="muted block-empty">Hôm nay không có việc đến hạn.</p>') + '</section>';
      }).join('') + '</div>';
    } else {
      var pages = Math.max(1, Math.ceil(total / TC.PAGE_SIZE)), page = Math.min(V.pageParam(q.get('page')), pages);
      body = V.cardList('Danh sách việc', list.slice((page - 1) * TC.PAGE_SIZE, page * TC.PAGE_SIZE), { team: true }, 'my-tasks-list') + V.pager(page, pages, 'page', 'my-tasks');
    }
    return '<div class="stack-4">' + head + filters + body + '</div>';
  };

  V.kanban = function (teamId, tasks) {
    return '<div class="kanban" data-test="my-tasks-kanban" role="region" aria-label="Bảng Kanban" tabindex="0">' + TC.statusesOf(teamId).map(function (status) {
      var cards = tasks.filter(function (task) { return task.status === status.id; });
      return '<section class="kanban-column" data-kanban-status="' + status.id + '" data-test="my-tasks-kanban-column" data-id="' + status.id + '">' +
        '<header class="kanban-header tone-' + status.color + '"><h2>' + E(status.name) + '</h2><span>' + cards.length + '</span></header>' +
        '<div class="stack-2 kanban-cards">' + (cards.length ? cards.map(function (task) {
          return V.taskCard(task, { team: true, kanban: true });
        }).join('') : '<p class="muted kanban-empty" data-test="my-tasks-kanban-empty">Chưa có việc.</p>') + '</div></section>';
    }).join('') + '</div>';
  };

  /* ---------- Tìm kiếm ---------- */
  V.search = function (r) {
    var q = (r.query.get('q') || '').trim(), status = statusParam(r.query.get('status')), force = TC.ui.force;
    var list = q ? TC.visibleTasks().filter(function (t) { return TC.matchStatus(t, status) && TC.matchQuery(t, q); }) : [];
    var nq = TC.norm(q);
    list.sort(function (a, b) { var ta = TC.norm(a.title).indexOf(nq) >= 0 ? 0 : 1, tb = TC.norm(b.title).indexOf(nq) >= 0 ? 0 : 1; return ta - tb || TC.cmpTask(a, b, 'due'); });
    if (force === 'empty') list = [];
    var head = V.pageTitle(q ? 'Kết quả cho "' + q + '"' : 'Tìm kiếm', q && force !== 'loading' && force !== 'error' ? list.length : null, null, null, 'search');
    var body;
    if (!q) body = V.empty('Nhập từ khoá để tìm việc.', 'Gõ vào ô tìm kiếm ở thanh bên.', null, 'search-empty');
    else if (force === 'loading') body = V.statusFilter(status, 'search-filter-status') + V.skeleton(5, 'search-loading');
    else if (force === 'error') body = V.statusFilter(status, 'search-filter-status') + V.loadError(null, 'search');
    else if (!list.length) body = V.statusFilter(status, 'search-filter-status') + V.empty('Không tìm thấy việc nào.', 'Thử đổi từ khoá hoặc bộ lọc.', null, 'search-empty');
    else {
      var pages = Math.ceil(list.length / TC.PAGE_SIZE), page = Math.min(V.pageParam(r.query.get('page')), pages);
      body = V.statusFilter(status, 'search-filter-status') + V.cardList('Kết quả tìm kiếm', list.slice((page - 1) * TC.PAGE_SIZE, page * TC.PAGE_SIZE), { team: true }, 'search-list') + V.pager(page, pages, 'page', 'search');
    }
    return '<div class="stack-4">' + head + body + '</div>';
  };

  /* ---------- Ghi chú ---------- */
  V.notes = function (r) {
    var isList = r.query.get('view') === 'list', q = r.query.get('q') || '', force = TC.ui.force;
    var notes = TC.S.db.notes.filter(function (n) { return n.owner === TC.S.session && (!q.trim() || TC.norm(n.title + ' ' + n.body).indexOf(TC.norm(q.trim())) >= 0); }).sort(function (a, b) { return b.updatedAt - a.updatedAt || b.id - a.id; });
    if (force === 'empty') notes = [];
    var seg = function (on) { return 'seg-a' + (on ? ' on' : ''); };
    var base = q ? '?q=' + encodeURIComponent(q) : '';
    var head = V.pageTitle('Ghi chú', force === 'loading' || force === 'error' ? null : notes.length, V.btn('Thêm ghi chú', 'note-open', { cls: 'btn-primary', icon: 'plus', testId: 'notes-create', attrs: 'data-id="new"' }), null, 'notes');
    var tools = '<div class="note-tools"><nav aria-label="Kiểu hiển thị ghi chú" class="seg"><a data-test="notes-view-list" href="#/notes' + base + (q ? '&' : '?') + 'view=list" ' + (isList ? 'aria-current="page"' : '') + ' class="' + seg(isList) + '">Danh sách</a>' +
      '<a data-test="notes-view-grid" href="#/notes' + base + '" ' + (!isList ? 'aria-current="page"' : '') + ' class="' + seg(!isList) + '">Lưới</a></nav>' +
      '<form data-submit="note-search" role="search" class="note-search"><div class="search-in">' + I('search') + '<input type="search" name="q" value="' + E(q) + '" placeholder="Tìm ghi chú" aria-label="Tìm ghi chú" data-test="notes-query" class="input"></div>' + V.btn('Tìm', 'noop', { testId: 'notes-search' }).replace('type="button"', 'type="submit"') + '</form></div>';
    var body;
    if (force === 'loading') body = '<div data-test="notes-loading" class="note-grid" aria-busy="true" aria-label="Đang tải ghi chú">' + [0, 1, 2].map(function () { return '<span class="skel h36"></span>'; }).join('') + '</div>';
    else if (force === 'error') body = V.loadError('Không tải được ghi chú.', 'notes');
    else if (!notes.length) body = V.empty(q ? 'Không tìm thấy ghi chú.' : 'Chưa có ghi chú.', q ? '' : 'Ghi chú chỉ mình bạn thấy.', null, 'notes-empty');
    else if (isList) body = '<section data-test="notes-list" aria-label="Ghi chú cá nhân" class="note-list enter-list">' + notes.map(function (n) {
      return '<button type="button" class="note-row" data-test="notes-row" data-act="note-open" data-id="' + n.id + '"><span class="note-t">' + E(n.title) + '</span><span class="note-b1">' + E(n.body) + '</span><span class="muted">' + TC.fmtTime(n.updatedAt) + '</span></button>';
    }).join('') + '</section>';
    else body = '<section data-test="notes-list" aria-label="Ghi chú cá nhân" class="note-grid enter-list' + (notes.length >= 3 ? ' big-first' : '') + '">' + notes.map(function (n) {
      return '<button type="button" class="note-card tone-' + TC.COLORS[n.id % TC.COLORS.length] + '" data-test="notes-row" data-act="note-open" data-id="' + n.id + '"><span class="note-t">' + E(n.title) + '</span><span class="note-b4">' + E(n.body) + '</span><span class="note-d">' + TC.fmtTime(n.updatedAt) + '</span></button>';
    }).join('') + '</section>';
    return '<div class="stack-4">' + head + tools + body + '</div>';
  };

  /* ---------- Thông báo ---------- */
  V.describe = function (n) {
    var w = TC.ws(n.ws), t = n.task ? TC.S.db.tasks.filter(function (x) { return x.id === n.task; })[0] : null;
    var team = w ? '“' + w.name + '”' : 'nhóm', task = t ? '“' + t.title + '”' : 'một việc';
    return { invited: 'mời bạn vào nhóm ' + team + '.', invite_accepted: 'đã nhận lời mời vào ' + team + '.', invite_declined: 'đã từ chối lời mời vào ' + team + '.',
      assigned: 'đã giao cho bạn việc ' + task + '.', commented: 'đã bình luận ở ' + task + '.', status_changed: 'đã đổi trạng thái của ' + task + '.' }[n.type];
  };
  V.notifications = function () {
    var force = TC.ui.force, list = force === 'empty' ? [] : TC.inbox(), unread = list.filter(function (n) { return !n.read; }).length;
    var pages = Math.max(1, Math.ceil(list.length / TC.PAGE_SIZE)), page = Math.min(TC.ui.notifPage || 1, pages);
    var head = V.pageTitle('Thông báo', force === 'loading' || force === 'error' ? null : unread, unread > 0 ? V.btn('Đánh dấu đã đọc hết', 'notices-read', { testId: 'notifications-read-all' }) : '', null, 'notifications');
    var body;
    if (force === 'error') body = '<div><p class="err" role="alert" data-test="notifications-error">Không tải được dữ liệu.</p>' + V.btn('Thử lại', 'sk-normal', { testId: 'notifications-retry' }) + '</div>';
    else if (force === 'loading') body = '<div data-test="notifications-loading" class="stack-2" aria-busy="true" aria-label="Đang tải thông báo"><span class="skel h16"></span><span class="skel h16"></span><span class="skel h16"></span></div>';
    else if (!list.length) body = V.empty('Chưa có thông báo.', null, null, 'notifications-empty');
    else body = '<ul data-test="notifications-list" class="notice-list enter-list">' + list.slice((page - 1) * TC.PAGE_SIZE, page * TC.PAGE_SIZE).map(function (n) {
      var actor = TC.user(n.actor);
      return '<li><button type="button" class="notice' + (n.read ? '' : ' unread') + '" data-test="notifications-row" data-act="notice-open" data-id="' + n.id + '">' +
        (n.read ? '<span class="dot-sp" aria-hidden="true"></span>' : '<span data-test="notifications-unread" role="img" aria-label="Chưa đọc" class="dot"></span>') + V.avatar(actor, 'sm') +
        '<span class="notice-t"><b>' + E(actor.displayName) + '</b> ' + E(V.describe(n)) + '<span class="notice-time">' + E(TC.relTime(n.at)) + '</span></span></button></li>';
    }).join('') + '</ul>' + V.pager(page, pages, 'notif-page', 'notifications');
    return '<div class="stack-4">' + head + body + '</div>';
  };
})();
