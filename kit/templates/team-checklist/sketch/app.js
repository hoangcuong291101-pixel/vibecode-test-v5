document.documentElement.classList.add('js');
/* Thao tác: sự kiện, hành động, router. Không thuộc sản phẩm thật.
   Chữ báo lỗi, xác nhận và toast lấy từ web-app-frontend và backend/modules của bản đã làm. */
(function () {
  var TC = window.TC, ui = TC.ui, V = TC.V, I = TC.icon;
  var ACT = {}, SUB = {};
  var MAX_SUBTASKS = 50, MAX_IMAGES = 4;

  ui.show = {};
  function setPath(o, path, v) { var p = path.split('.'); for (var i = 0; i < p.length - 1; i++) { if (o[p[i]] == null) o[p[i]] = {}; o = o[p[i]]; } o[p[p.length - 1]] = v; }
  function curWs() { return TC.teamId(TC.route().path); }
  function confirmDlg(o) { ui.dialog = o; TC.render(); }
  function afterFrame(fn) { setTimeout(fn, 0); }
  /* đóng sheet có hiệu ứng trượt ra, rồi mới đổi trạng thái */
  function closeAnimated(fn) {
    var sheet = document.querySelector('.sheet'), scrim = document.querySelector('.scrim');
    [].forEach.call(document.querySelectorAll('.dialog, .dlg-scrim'), function (n) { n.remove(); });
    if (!sheet) { fn(); return; }
    sheet.removeAttribute('inert');
    sheet.classList.remove('enter'); sheet.classList.add('closing'); if (scrim) { scrim.classList.remove('enter'); scrim.classList.add('closing'); }
    setTimeout(fn, 200);
  }
  function closeTask() { ui.edit = null; TC.setQuery({ task: null, ws: null }, true); }
  function closeSheetNow() {
    closeAnimated(function () { if (ui.edit) closeTask(); else { ui.sheet = null; TC.render(); } });
  }
  function openSheet(s) { ui.sheet = s; ui.drawer = false; ui.menu = null; TC.render(); }

  /* ---------- ảnh: thu nhỏ trong trình duyệt, lưu dạng data URL (mô phỏng tải lên R2) ---------- */
  function imageToDataUrl(file, max, square) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        var w = img.naturalWidth, h = img.naturalHeight;
        if (!w || !h) { URL.revokeObjectURL(url); reject(new Error('empty')); return; }
        var cw, ch, sx = 0, sy = 0, sw = w, sh = h;
        if (square) { var s = Math.min(w, h); sx = (w - s) / 2; sy = (h - s) / 2; sw = sh = s; cw = ch = max; }
        else { var k = Math.min(1, max / Math.max(w, h)); cw = Math.round(w * k); ch = Math.round(h * k); }
        var cv = document.createElement('canvas'); cv.width = cw; cv.height = ch;
        var cx = cv.getContext('2d'); cx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--color-surface').trim() || '#fff'; cx.fillRect(0, 0, cw, ch);
        cx.drawImage(img, sx, sy, sw, sh, 0, 0, cw, ch);
        URL.revokeObjectURL(url); resolve(cv.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('decode')); };
      img.src = url;
    });
  }

  /* ---------- đăng nhập, đăng ký, đăng xuất ---------- */
  function passwordProblem(v) {
    if (/\s/.test(v)) return 'Mật khẩu không đúng định dạng (không được có khoảng trắng).';
    if (!/^[a-zA-Z0-9]*$/.test(v)) return 'Mật khẩu không đúng định dạng (chỉ dùng chữ không dấu và số).';
    if (v.length < 6) return 'Mật khẩu cần ít nhất 6 ký tự.';
    if (v.length > 125) return 'Mật khẩu tối đa 125 ký tự.';
    if (!/[a-zA-Z]/.test(v) || !/[0-9]/.test(v)) return 'Mật khẩu không đúng định dạng (cần có cả chữ và số, ví dụ: Abc123).';
    return '';
  }
  function resetAuth() { ui.auth = { displayName: '', username: '', password: '', errors: {} }; ui.show = {}; }
  function signedIn(u) { TC.S.session = u.id; TC.save(); resetAuth(); ui.force = 'normal'; ui.sheet = null; ui.edit = null; ui.dialog = null; ui.forms = {}; TC.navigate('/', {}, true); }
  SUB['sign-in'] = function () {
    var a = ui.auth;
    var login = TC.normaliseUsername(a.username);
    var usernameError = TC.usernameProblem(login);
    var passwordError = a.password ? passwordProblem(a.password) : 'Vui lòng nhập mật khẩu.';
    if (usernameError || passwordError) {
      a.errors = { username: usernameError, password: passwordError };
      ui.focus = usernameError ? 'auth-username' : 'auth-password';
      TC.render();
      return;
    }
    var u = TC.S.db.users.filter(function (x) { return x.username === login; })[0];
    if (!u || u.password !== a.password) { a.errors = { form: 'Tên đăng nhập hoặc mật khẩu không đúng' }; a.password = ''; TC.render(); return; }
    signedIn(u);
  };
  SUB['sign-up'] = function () {
    var token = TC.route().query.get('invite'), invite = token && TC.inviteFromLink(token);
    if (token && !invite) { TC.render(); return; }
    var a = ui.auth, name = a.displayName.trim(), login = invite ? invite.username : TC.normaliseUsername(a.username);
    if (login === '') { a.errors = { username: 'Vui lòng nhập tên đăng nhập.' }; TC.render(); return; }
    if (name === '') { a.errors = { displayName: 'Vui lòng nhập tên hiển thị.' }; TC.render(); return; }
    if (a.password === '') { a.errors = { password: 'Vui lòng nhập mật khẩu.' }; TC.render(); return; }
    var er = null, loginError = TC.usernameProblem(login), passwordError = passwordProblem(a.password);
    if (loginError) er = { username: loginError };
    else if (TC.len(name) > 50) er = { displayName: 'Tên hiển thị tối đa 50 ký tự.' };
    else if (passwordError) er = { password: passwordError };
    if (!er && TC.S.db.users.some(function (u) { return u.username === login; })) er = { username: 'Tên đăng nhập đã có người dùng' };
    if (er) { a.errors = er; TC.render(); return; }
    var u = { id: TC.nextId(), displayName: name, username: login, password: a.password, avatar: null };
    TC.S.db.users.push(u);
    if (invite) {
      invite.to = u.id; delete invite.token;
      TC.S.db.notifications.push({ id: TC.nextId(), to: u.id, actor: invite.from, type: 'invited', ws: invite.ws, task: null, invitation: invite.id, at: Date.now(), read: false });
    }
    signedIn(u);
  };
  ACT['sign-out'] = function () { TC.S.session = null; TC.save(); ui.sheet = null; ui.edit = null; ui.drawer = false; ui.forms = {}; resetAuth(); TC.navigate('/sign-in'); };
  ACT['pw-toggle'] = function (el) { var id = el.getAttribute('data-id'); ui.show[id] = !ui.show[id]; ui.focus = id; TC.render(); };
  SUB.search = function (f) { var q = (f.elements.q.value || '').trim(); ui.drawer = false; if (!q) return; TC.navigate('/search', { q: q }); };

  /* ---------- khung, menu, hộp thoại ---------- */
  ACT.menu = function (el) { var k = el.getAttribute('data-key'); ui.menu = ui.menu === k ? null : k; TC.render(); };
  ACT['drawer-open'] = function () { ui.drawer = true; TC.render(); };
  ACT['drawer-close'] = function () { ui.drawer = false; TC.render(); };
  ACT['dialog-close'] = function () { ui.dialog = null; TC.render(); };
  ACT['dialog-ok'] = function () {
    var d = ui.dialog; if (!d || (d.typed && d.value !== d.typed)) return;
    if (d.password) { d.error = passwordProblem(d.value); if (d.error) { TC.render(); return; } }
    ui.dialog = null; if (d.run) d.run(d.value); else TC.render();
  };
  ACT['sheet-close'] = function () {
    if (TC.isDirty()) { confirmDlg({ title: 'Bỏ thay đổi chưa lưu?', message: 'Những gì vừa nhập sẽ mất.', confirm: 'Bỏ thay đổi', cancel: 'Tiếp tục sửa', run: closeSheetNow }); return; }
    closeSheetNow();
  };
  ACT.color = function (el) { setPath(ui, el.getAttribute('data-model'), el.getAttribute('data-v')); TC.render(); };
  ACT['mode-toggle'] = function () { TC.setMode(TC.S.mode === 'dark' ? 'light' : 'dark'); TC.render(); };
  ACT.mode = function (el) { TC.setMode(el.getAttribute('data-v')); TC.render(); };
  ACT.page = function (el) { TC.setQuery({ page: +el.getAttribute('data-v') }); };
  ACT['notif-page'] = function (el) { ui.notifPage = +el.getAttribute('data-v'); TC.render(); };

  /* ---------- công cụ sketch ---------- */
  ACT['sk-toggle'] = function () { ui.sk = !ui.sk; TC.render(); };
  ACT['sk-state'] = function (el) { ui.force = el.getAttribute('data-v'); TC.render(); };
  ACT['sk-normal'] = function () { ui.force = 'normal'; TC.render(); };
  ACT['sk-login'] = function (el) {
    var u = TC.S.db.users.filter(function (x) { return x.username === el.getAttribute('data-v'); })[0]; if (!u) return;
    ui.sheet = null; ui.edit = null; ui.dialog = null; ui.forms = {}; ui.force = 'normal'; TC.S.session = u.id; TC.save(); TC.navigate('/', {}, true);
  };
  ACT['sk-reset'] = function () {
    var s = TC.S.session; TC.reset(); TC.S.session = TC.S.db.users.some(function (u) { return u.id === s; }) ? s : null; TC.save();
    ui.sheet = null; ui.edit = null; ui.dialog = null; ui.forms = {}; ui.force = 'normal'; TC.navigate(TC.S.session ? '/' : '/sign-in', {}, true); TC.toast('Đã đặt lại dữ liệu mẫu.');
  };

  /* ---------- Việc của tôi: lọc ---------- */
  ACT['my-view'] = function (el) {
    var r = TC.route(), view = el.getAttribute('data-v'), teams = TC.myTeams();
    var changes = { view: view === 'list' ? null : view, page: null };
    if (view === 'kanban') {
      changes.status = null;
      if (teams.length && !teams.some(function (team) { return String(team.id) === r.query.get('team'); })) {
        changes.team = teams[0].id;
        changes.label = null;
      }
    }
    TC.setQuery(changes, true);
  };
  ACT['my-clear'] = function () {
    var changes = { status: null, label: null, page: null };
    if (TC.route().query.get('view') !== 'kanban') changes.team = null;
    TC.setQuery(changes, true);
  };

  /* ---------- việc: thẻ, sheet tạo/sửa ---------- */
  ACT['open-task'] = function (el) { TC.setQuery({ task: el.getAttribute('data-id'), ws: el.getAttribute('data-ws') }); };
  function askDeleteTask(id, after) {
    confirmDlg({ title: 'Xoá việc này?', message: 'Việc con và bình luận cũng bị xoá. Không khôi phục được.', confirm: 'Xoá việc', run: function () {
      TC.deleteTask(id); TC.toast('Đã xoá việc.'); after();
    } });
  }
  ACT['task-delete'] = function (el) { askDeleteTask(+el.getAttribute('data-id'), function () { TC.render(); }); };
  ACT['task-delete-open'] = function () {
    var id = ui.edit.id;
    confirmDlg({ title: 'Xoá việc này?', message: 'Việc con và bình luận cũng bị xoá. Không khôi phục được.', confirm: 'Xoá việc', run: function () {
      closeAnimated(function () { TC.deleteTask(id); TC.toast('Đã xoá việc.'); closeTask(); });
    } });
  };
  ACT['sheet-task'] = function () {
    var teams = TC.myTeams(); if (!teams.length) return;
    var cw = curWs() || Number(TC.route().query.get('team')), ws = (cw && teams.filter(function (t) { return t.id === cw; })[0]) || teams[0];
    var draft = { title: '', description: '', assignee: String(TC.S.session), due: '', labels: [] };
    openSheet({ type: 'task', ws: ws.id, draft: draft, initial: JSON.parse(JSON.stringify(draft)), items: [], titleErr: '', addText: '', addErr: '', subEdit: null });
  };
  function taskCtx() { return ui.sheet && ui.sheet.type === 'task' ? ui.sheet : ui.edit; }
  ACT['draft-label'] = function (el) { var d = taskCtx().draft, id = +el.getAttribute('data-id'), i = d.labels.indexOf(id); if (i < 0) d.labels.push(id); else d.labels.splice(i, 1); TC.render(); };
  ACT['due-quick'] = function (el) {
    var v = el.getAttribute('data-v'); taskCtx().draft.due = v === 'today' ? addDaysISO(0) : v === 'tomorrow' ? addDaysISO(1) : v === 'nextweek' ? addDaysISO(7) : ''; TC.render();
  };
  SUB['task-save'] = function () {
    var s = taskCtx(), d = s.draft, creating = !!ui.sheet;
    if (!d.title.trim()) { s.titleErr = 'Nhập tiêu đề cho việc.'; ui.focus = 'task-title'; TC.render(); return; }
    if (d.labels.length > 10) { TC.toast('Mỗi việc gắn tối đa 10 nhãn.', true); return; }
    var f = { title: d.title, description: d.description, status: Number(d.status), due: d.due, assignee: d.assignee === 'none' ? null : +d.assignee, labels: d.labels };
    if (creating) {
      var team = TC.ws(s.ws);
      TC.createTask(s.ws, f, s.items);
      TC.toast('Đã tạo việc trong ' + team.name + '.');
      closeAnimated(function () { ui.sheet = null; TC.render(); });
    } else {
      var t = TC.task(s.id); if (!t) return;
      TC.updateTask(t, f); TC.toast('Đã lưu.'); closeAnimated(closeTask);
    }
  };
  /* việc con: ở sheet tạo là danh sách tạm, ở sheet sửa lưu ngay */
  function items() { var s = taskCtx(); return ui.sheet ? s.items : TC.task(s.id).subtasks; }
  ACT['sub-add'] = function () {
    var s = taskCtx(), title = (s.addText || '').trim(); if (!title) return;
    var list = items();
    if (list.length >= MAX_SUBTASKS) { s.addErr = 'Tối đa ' + MAX_SUBTASKS + ' việc con.'; TC.render(); return; }
    list.push({ id: TC.nextId(), title: title, done: false }); s.addText = ''; s.addErr = ''; TC.save(); ui.focus = 'sub-add'; TC.render();
  };
  ACT['sub-rename'] = function (el) { var s = taskCtx(), it = items().filter(function (x) { return x.id === +el.getAttribute('data-id'); })[0]; if (!it) return; s.subEdit = { id: it.id, text: it.title }; ui.focus = 'sub-edit'; TC.render(); };
  function finishRename() {
    var s = taskCtx(); if (!s || !s.subEdit) return;
    var e = s.subEdit, title = e.text.trim(), it = items().filter(function (x) { return x.id === e.id; })[0]; s.subEdit = null;
    if (it && title && title !== it.title) { it.title = title; TC.save(); }
    TC.render();
  }
  ACT['sub-remove'] = function (el) { var list = items(), id = +el.getAttribute('data-id'); list.splice(list.map(function (x) { return x.id; }).indexOf(id), 1); TC.save(); TC.render(); };

  /* ---------- bình luận và ảnh ---------- */
  function cmtState() { return ui.edit && ui.edit.cmt; }
  ACT['cmt-send'] = function () {
    var s = ui.edit, c = s.cmt, body = c.text.trim(), t = TC.task(s.id); if (!t) return;
    if (!body && !c.files.length) { c.err = 'Nhập bình luận hoặc gắn ảnh.'; TC.render(); return; }
    TC.S.db.comments.push({ id: TC.nextId(), task: t.id, user: TC.S.session, body: body, at: Date.now(), edited: false, files: c.files.slice() });
    TC.notifyParticipants(t, 'commented'); s.cmt = { text: '', err: '', imgErr: '', files: [], pending: [] }; TC.save(); TC.render();
  };
  ACT['cmt-edit'] = function (el) { var c = TC.S.db.comments.filter(function (x) { return x.id === +el.getAttribute('data-id'); })[0]; if (!c) return; ui.edit.cmtEdit = { id: c.id, text: c.body }; ui.focus = 'cmt-edit-text'; TC.render(); };
  ACT['cmt-edit-cancel'] = function () { ui.edit.cmtEdit = null; TC.render(); };
  ACT['cmt-edit-save'] = function () {
    var e = ui.edit.cmtEdit, c = TC.S.db.comments.filter(function (x) { return x.id === e.id; })[0], body = e.text.trim(); if (!c || !body) return;
    if (body !== c.body) { c.body = body; c.edited = true; TC.save(); }
    ui.edit.cmtEdit = null; TC.render();
  };
  ACT['cmt-delete'] = function (el) {
    var id = +el.getAttribute('data-id');
    confirmDlg({ title: 'Xoá bình luận?', message: 'Bình luận sẽ bị xoá khỏi việc này.', confirm: 'Xoá bình luận', run: function () {
      TC.S.db.comments = TC.S.db.comments.filter(function (x) { return x.id !== id; }); TC.save(); TC.toast('Đã xoá bình luận.'); TC.render();
    } });
  };
  ACT['cmt-pick'] = function () { var f = document.querySelector('input[data-file="comment"]'); if (f) f.click(); };
  ACT['cmt-file-remove'] = function (el) { var c = cmtState(), id = +el.getAttribute('data-id'); c.files = c.files.filter(function (f) { return f.id !== id; }); c.imgErr = ''; TC.render(); };
  function addImages(list) {
    var s = ui.edit, c = s && s.cmt; if (!c || !list.length) return;
    var ok = list.filter(function (f) { return /^image\/(jpeg|png|webp|gif)$/.test(f.type) || f.type === ''; });
    c.imgErr = ok.length < list.length ? 'Chỉ nhận ảnh JPG, PNG, WEBP hoặc GIF.' : '';
    var room = MAX_IMAGES - c.files.length - c.pending.length;
    if (ok.length > room) c.imgErr = 'Tối đa ' + MAX_IMAGES + ' ảnh.';
    ok.slice(0, Math.max(room, 0)).forEach(function (file) {
      if (file.size > 5 * 1024 * 1024) { c.imgErr = 'Ảnh tối đa 5 MB.'; return; }
      var p = { key: TC.nextId(), name: file.name || 'anh.jpg', preview: URL.createObjectURL(file), percent: 0 };
      c.pending.push(p);
      var timer = setInterval(function () { if (p.percent < 90) { p.percent += 15; TC.render(); } }, 90);
      imageToDataUrl(file, 1280, false).then(function (url) {
        clearInterval(timer);
        c.pending = c.pending.filter(function (x) { return x !== p; }); URL.revokeObjectURL(p.preview);
        c.files.push({ id: TC.nextId(), url: url, name: p.name }); TC.render();
      }, function () {
        clearInterval(timer);
        c.pending = c.pending.filter(function (x) { return x !== p; }); c.imgErr = 'Không tải được ảnh.'; TC.render();
      });
    });
    TC.render();
  }
  ACT.lightbox = function (el) {
    var c = TC.S.db.comments.filter(function (x) { return x.id === +el.getAttribute('data-cid'); })[0]; if (!c) return;
    ui.lightbox = { images: c.files.map(function (f) { return { url: f.url, name: f.name }; }), index: +el.getAttribute('data-i') }; TC.render();
  };
  ACT['lightbox-close'] = function () { ui.lightbox = null; TC.render(); };
  ACT['lightbox-step'] = function (el) { var l = ui.lightbox; l.index = (l.index + +el.getAttribute('data-v') + l.images.length) % l.images.length; TC.render(); };

  /* ---------- nhóm ---------- */
  ACT['sheet-team'] = function () { openSheet({ type: 'team', name: '', color: 'blue', error: '' }); };
  SUB['team-create'] = function () {
    var s = ui.sheet, n = s.name.trim();
    if (!n) { s.error = 'Nhập tên nhóm.'; ui.focus = 'team-new-name'; TC.render(); return; }
    if (TC.myTeams().length >= 20) { s.error = 'Bạn đã ở trong tối đa 20 nhóm.'; TC.render(); return; }
    var w = TC.createTeam(n, s.color); TC.toast('Đã tạo nhóm.');
    closeAnimated(function () { ui.sheet = null; TC.navigate('/teams/' + w.id); });
  };
  ACT['team-tab'] = function (el) { var v = el.getAttribute('data-v'); TC.setQuery({ tab: v === 'tasks' ? null : v, task: null, ws: null, page: null }); };
  ACT['team-overdue'] = function () { ui.teamQ = null; TC.setQuery({ tab: null, task: null, ws: null, page: null, status: null, due: 'overdue', assignee: null }); };
  ACT['team-unassigned'] = function () { ui.teamQ = null; TC.setQuery({ tab: null, task: null, ws: null, page: null, status: null, assignee: 'none', due: null }); };
  ACT['team-clear'] = function () { ui.teamQ = null; TC.setQuery({ q: null, status: null, assignee: null, due: null, label: null, sort: null, page: null }, true); };
  SUB['team-save'] = function () {
    var f = ui.forms.team, n = f.name.trim(), w = TC.ws(f.id);
    if (!n) { f.error = 'Nhập tên nhóm.'; TC.render(); return; }
    w.name = n; w.color = f.color; f.error = ''; TC.save(); TC.toast('Đã lưu.'); TC.render();
  };
  ACT['team-delete'] = function () {
    var w = TC.ws(curWs());
    confirmDlg({ title: 'Xoá nhóm ' + w.name + '?', message: 'Mọi việc và nhãn của nhóm sẽ mất. Không khôi phục được.', confirm: 'Xoá vĩnh viễn', typed: w.name, value: '', run: function () {
      TC.deleteTeam(w.id); ui.forms = {}; TC.toast('Đã xoá nhóm.'); TC.navigate('/');
    } });
  };
  ACT['sheet-invite'] = function (el) {
    openSheet({ type: 'invite', ws: +el.getAttribute('data-id'), username: '', people: [], error: '', sendError: '', mode: 'invite', displayName: '', accUsername: '', password: '', role: 'member' });
  };
  ACT['invite-mode'] = function (el) {
    ui.sheet.mode = el.getAttribute('data-v'); ui.sheet.error = ''; ui.sheet.sendError = ''; TC.render();
  };
  SUB['account-create'] = function () {
    var s = ui.sheet, db = TC.S.db, name = s.accUsername.trim();
    s.displayName = s.displayName.trim();
    s.error = !s.displayName ? 'Nhập tên hiển thị.' : TC.usernameProblem(name) || (db.users.some(function (u) { return u.username === name; }) ? 'Tên đăng nhập đã tồn tại.' : '') || passwordProblem(s.password);
    if (s.error) { ui.focus = 'acc-user'; TC.render(); return; }
    var user = { id: TC.nextId(), displayName: s.displayName, username: name, password: s.password, avatar: null };
    db.users.push(user);
    db.members.push({ ws: s.ws, user: user.id, role: s.role, joined: todayISO(), managed: true, locked: false });
    TC.save(); TC.toast('Đã tạo tài khoản cho ' + user.displayName + '.');
    closeAnimated(function () { ui.sheet = null; TC.render(); });
  };
  ACT['member-password-open'] = function (el) {
    var u = TC.user(+el.getAttribute('data-id'));
    ui.menu = null;
    confirmDlg({ title: 'Đặt lại mật khẩu cho ' + u.displayName, message: 'Mật khẩu mới sẽ thay mật khẩu cũ của @' + u.username + '.', confirm: 'Lưu', password: true, value: '', testId: 'team-password', run: function (pw) {
      u.password = pw; TC.save(); TC.toast('Đã đặt lại mật khẩu.'); TC.render();
    } });
  };
  ACT['member-lock'] = function (el) {
    var u = TC.user(+el.getAttribute('data-id')), m = TC.membership(curWs(), u.id);
    ui.menu = null;
    if (!m) return;
    m.locked = !m.locked; TC.save(); TC.toast(m.locked ? 'Đã khoá tài khoản.' : 'Đã mở khoá tài khoản.'); TC.render();
  };
  SUB['invite-add'] = function () {
    var s = ui.sheet, name = TC.normaliseUsername(s.username.trim().replace(/^@/, ''));
    s.error = TC.usernameProblem(name);
    s.sendError = '';
    if (!s.error && s.people.some(function (person) { return person.username === name; })) s.error = 'Tên đăng nhập đã có trong danh sách.';
    if (!s.error && s.people.length >= 20) s.error = 'Chỉ mời tối đa 20 người mỗi lần.';
    if (!s.error) {
      s.people.push({ username: name, user: TC.S.db.users.find(function (u) { return u.username === name; }) || null });
      s.username = '';
    }
    ui.focus = 'invite-user';
    TC.render();
  };
  ACT['invite-remove'] = function (el) {
    ui.sheet.people.splice(+el.getAttribute('data-id'), 1);
    ui.sheet.sendError = ''; ui.focus = 'invite-user'; TC.render();
  };
  ACT['invite-send'] = function () {
    var s = ui.sheet, db = TC.S.db;
    if (!s || s.sending) return;
    if (!s.people.length) { s.sendError = 'Hãy thêm ít nhất một người.'; ui.focus = 'invite-user'; TC.render(); return; }
    s.people.forEach(function (person) {
      person.user = db.users.find(function (u) { return u.username === person.username; }) || null;
      person.error = '';
      if (person.user && TC.membership(s.ws, person.user.id)) person.error = 'Tài khoản này đã ở trong nhóm.';
      else if (db.invitations.some(function (i) {
        return i.ws === s.ws && i.status === 'pending' && (i.username === person.username || (person.user && i.to === person.user.id));
      })) person.error = 'Tài khoản này đã có lời mời đang chờ.';
    });
    if (s.people.some(function (person) { return person.error; })) { TC.render(); return; }
    s.sending = true;
    var missing = false;
    s.people.forEach(function (person) {
      var inv = { id: TC.nextId(), ws: s.ws, from: TC.S.session, to: person.user ? person.user.id : null, username: person.username, status: 'pending', at: Date.now() };
      if (person.user) TC.notify([person.user.id], 'invited', s.ws, null, inv.id);
      else {
        inv.token = Array.from(crypto.getRandomValues(new Uint8Array(16)), function (n) { return n.toString(16).padStart(2, '0'); }).join('');
        inv.expiresAt = Date.now() + 7 * 86400000;
        missing = true;
      }
      db.invitations.push(inv);
    });
    ui.inviteNotice = missing ? s.ws : null;
    TC.save(); TC.toast('Đã gửi lời mời.');
    closeAnimated(function () { ui.sheet = null; TC.render(); });
  };
  ACT['invite-copy'] = function (el) {
    var id = +el.getAttribute('data-id');
    var inv = TC.S.db.invitations.find(function (i) { return i.id === id; });
    if (!inv || !TC.inviteFromLink(inv.token)) return;
    var url = new URL(TC.buildHash('/sign-up', { invite: inv.token }), location.href).href;
    function showLink() {
      ui.inviteLink = { ws: inv.ws, id: inv.id, url: url };
      TC.render();
      var input = document.getElementById('invite-copy-link');
      if (input) { input.focus(); input.select(); }
    }
    if (navigator.clipboard) navigator.clipboard.writeText(url).then(function () { TC.toast('Đã sao chép liên kết đăng ký.'); }, showLink);
    else showLink();
  };
  ACT['invite-revoke'] = function (el) {
    var i = TC.S.db.invitations.filter(function (x) { return x.id === +el.getAttribute('data-id'); })[0]; if (!i) return;
    if (ui.inviteLink && ui.inviteLink.id === i.id) ui.inviteLink = null;
    i.status = 'revoked'; TC.save(); TC.toast('Đã thu hồi lời mời.'); TC.render();
  };
  ACT['invite-answer'] = function (el) {
    var inv = TC.S.db.invitations.filter(function (x) { return x.id === +el.getAttribute('data-id'); })[0], accept = el.getAttribute('data-v') === 'accept';
    if (!inv || inv.status !== 'pending') return;
    var w = TC.ws(inv.ws);
    inv.status = accept ? 'accepted' : 'declined';
    if (accept) TC.S.db.members.push({ ws: inv.ws, user: TC.S.session, role: 'member', joined: todayISO() });
    TC.notify([inv.from], accept ? 'invite_accepted' : 'invite_declined', inv.ws, null, inv.id);
    TC.save(); TC.toast(accept ? 'Đã vào nhóm ' + w.name + '.' : 'Đã từ chối.');
    closeAnimated(function () { ui.sheet = null; TC.render(); });
  };
  ACT['member-remove'] = function (el) {
    var u = TC.user(+el.getAttribute('data-id')), wid = curWs();
    confirmDlg({ title: 'Xoá ' + u.displayName + ' khỏi nhóm?', message: 'Việc đang mở của người này sẽ chuyển về Chưa giao.', confirm: 'Xoá khỏi nhóm', run: function () { TC.removeMember(wid, u.id); TC.toast('Đã xoá khỏi nhóm.'); TC.render(); } });
  };
  ACT['member-transfer'] = function (el) {
    var ws = curWs(), user = TC.user(+el.getAttribute('data-id'));
    var target = user && TC.membership(ws, user.id), owner = TC.membership(ws);
    if (!target || !owner || owner.role !== 'owner' || target === owner) return;
    ui.menu = null;
    confirmDlg({ title: 'Chuyển quyền chủ nhóm?', message: user.displayName + ' sẽ trở thành Chủ nhóm. Bạn sẽ giữ vai trò Quản lý.', confirm: 'Chuyển quyền', confirmIcon: 'crown', testId: 'team-transfer', run: function () {
      owner.role = 'manager'; target.role = 'owner'; TC.save(); TC.toast('Đã chuyển quyền chủ nhóm.'); TC.render();
    } });
  };
  ACT['sheet-status'] = function (el) {
    var entry = TC.status(+el.getAttribute('data-id')), ws = curWs();
    if (!TC.can(TC.roleIn(ws), 'status.manage')) return;
    openSheet({ type: 'status', ws: ws, orig: entry, name: entry ? entry.name : '', color: entry ? entry.color : 'gray' });
  };
  SUB['status-save'] = function () {
    var s = ui.sheet, name = s.name.trim();
    s.error = !name ? 'Nhập tên trạng thái.' : TC.len(name) > 40 ? 'Tên trạng thái tối đa 40 ký tự.' : '';
    s.formError = '';
    var statuses = TC.statusesOf(s.ws);
    if (!s.error && statuses.some(function (entry) { return entry !== s.orig && TC.norm(entry.name) === TC.norm(name); })) s.error = 'Đã có trạng thái tên này.';
    if (!s.orig && statuses.length >= 20) s.formError = 'Nhóm đã có tối đa 20 trạng thái.';
    if (s.error || s.formError) { ui.focus = s.error ? 'status-name' : null; TC.render(); return; }
    var entry = s.orig || { id: TC.nextId(), ws: s.ws, isComplete: false };
    entry.name = name; entry.color = s.color;
    if (!s.orig) TC.S.db.statuses.push(entry);
    TC.save(); TC.toast(s.orig ? 'Đã lưu trạng thái.' : 'Đã thêm trạng thái.');
    closeAnimated(function () { ui.sheet = null; TC.render(); });
  };
  function setDefaultStatus(id) {
    var w = TC.ws(curWs()), entry = TC.status(id);
    if (!entry || entry.ws !== w.id || !TC.can(TC.roleIn(w.id), 'status.manage')) return;
    w.defaultStatus = entry.id; TC.save(); TC.toast('Đã đổi trạng thái mặc định.'); TC.render();
  }
  ACT['status-delete'] = function (el) {
    var w = TC.ws(curWs()), entry = TC.status(+el.getAttribute('data-id'));
    if (!entry || entry.ws !== w.id || !TC.can(TC.roleIn(w.id), 'status.manage')) return;
    if (w.defaultStatus === entry.id) { TC.toast('Hãy chọn trạng thái mặc định khác trước khi xoá.', true); return; }
    if (TC.statusUsage(entry.id)) { TC.toast('Trạng thái này đang được dùng.', true); return; }
    confirmDlg({ title: 'Xoá trạng thái ' + entry.name + '?', message: 'Trạng thái sẽ được gỡ khỏi nhóm.', confirm: 'Xoá trạng thái', testId: 'status-delete', run: function () {
      TC.S.db.statuses = TC.S.db.statuses.filter(function (item) { return item !== entry; });
      TC.save(); TC.toast('Đã xoá trạng thái.'); TC.render();
    } });
  };
  ACT['team-leave'] = function (el) {
    var w = TC.ws(+el.getAttribute('data-id')); if (!w) return;
    confirmDlg({ title: 'Rời nhóm ' + w.name + '?', message: 'Việc đang mở của bạn trong nhóm sẽ chuyển về Chưa giao.', confirm: 'Rời nhóm', run: function () {
      TC.removeMember(w.id, TC.S.session); TC.toast('Đã rời nhóm ' + w.name + '.'); TC.navigate('/account');
    } });
  };
  ACT['sheet-label'] = function (el) {
    var id = +el.getAttribute('data-id') || null, l = id ? TC.label(id) : null;
    openSheet({ type: 'label', ws: curWs(), orig: l, name: l ? l.name : '', color: l ? l.color : 'blue', error: '' });
  };
  SUB['label-save'] = function () {
    var s = ui.sheet, n = s.name.trim();
    if (!n) { s.error = 'Nhập tên nhãn.'; TC.render(); return; }
    if (TC.labelsOf(s.ws).some(function (l) { return (!s.orig || l.id !== s.orig.id) && TC.norm(l.name) === TC.norm(n); })) { s.error = 'Đã có nhãn tên này.'; TC.render(); return; }
    if (!s.orig && TC.labelsOf(s.ws).length >= 50) { s.error = 'Nhóm đã có tối đa 50 nhãn.'; TC.render(); return; }
    if (s.orig) { s.orig.name = n; s.orig.color = s.color; } else TC.S.db.labels.push({ id: TC.nextId(), ws: s.ws, name: n, color: s.color });
    TC.save(); TC.toast(s.orig ? 'Đã lưu nhãn.' : 'Đã thêm nhãn.'); closeAnimated(function () { ui.sheet = null; TC.render(); });
  };
  ACT['label-delete'] = function (el) {
    var l = TC.label(+el.getAttribute('data-id')); if (!l) return;
    confirmDlg({ title: 'Xoá nhãn ' + l.name + '?', message: 'Nhãn sẽ được gỡ khỏi ' + TC.usageOfLabel(l.id) + ' việc. Không khôi phục được.', confirm: 'Xoá nhãn', run: function () {
      TC.S.db.tasks.forEach(function (t) { t.labels = t.labels.filter(function (x) { return x !== l.id; }); });
      TC.S.db.labels = TC.S.db.labels.filter(function (x) { return x.id !== l.id; }); TC.save(); TC.toast('Đã xoá nhãn.'); TC.render();
    } });
  };

  /* ---------- thông báo ---------- */
  ACT['notice-open'] = function (el) {
    var n = TC.inbox().filter(function (x) { return x.id === +el.getAttribute('data-id'); })[0]; if (!n) return;
    if (!n.read) { n.read = true; TC.save(); }
    if (n.type === 'invited' && n.invitation) openSheet({ type: 'invitation', invitation: n.invitation, error: '' });
    else if (n.task && n.ws) TC.setQuery({ task: n.task, ws: n.ws });
    else if (n.ws) TC.navigate('/teams/' + n.ws);
    else TC.render();
  };
  ACT['notices-read'] = function () { TC.inbox().forEach(function (n) { n.read = true; }); TC.save(); TC.render(); };

  /* ---------- ghi chú ---------- */
  ACT['note-open'] = function (el) {
    var id = el.getAttribute('data-id'), n = id === 'new' ? null : TC.S.db.notes.filter(function (x) { return x.id === +id && x.owner === TC.S.session; })[0];
    openSheet({ type: 'note', orig: n, title: n ? n.title : '', body: n ? n.body : '', error: '' });
  };
  SUB['note-save'] = function () {
    var s = ui.sheet, title = s.title.trim();
    if (!title) { s.error = 'Nhập tiêu đề.'; ui.focus = 'note-title'; TC.render(); return; }
    if (s.orig) { s.orig.title = title; s.orig.body = s.body; s.orig.updatedAt = Date.now(); }
    else TC.S.db.notes.push({ id: TC.nextId(), owner: TC.S.session, title: title, body: s.body, updatedAt: Date.now() });
    TC.save(); TC.toast(s.orig ? 'Đã lưu ghi chú.' : 'Đã thêm ghi chú.'); closeAnimated(function () { ui.sheet = null; TC.render(); });
  };
  ACT['note-delete'] = function () {
    var n = ui.sheet.orig;
    confirmDlg({ title: 'Xoá ghi chú này?', message: 'Xoá rồi không khôi phục được.', confirm: 'Xoá', run: function () {
      TC.S.db.notes = TC.S.db.notes.filter(function (x) { return x !== n; }); TC.save(); TC.toast('Đã xoá ghi chú.'); closeAnimated(function () { ui.sheet = null; TC.render(); });
    } });
  };
  SUB['note-search'] = function (f) { TC.setQuery({ q: f.elements.q.value.trim() || null }, true); };

  /* ---------- tài khoản ---------- */
  ACT['avatar-pick'] = function () { var f = document.querySelector('input[data-file="avatar"]'); if (f) f.click(); };
  ACT['avatar-remove'] = function () { TC.me().avatar = null; TC.save(); TC.toast('Đã xoá ảnh.'); TC.render(); };
  function pickAvatar(file) {
    if (!file) return;
    if (!/^image\//.test(file.type)) { TC.toast('Chọn một tệp ảnh.', true); return; }
    imageToDataUrl(file, 256, true).then(function (url) { TC.me().avatar = url; TC.save(); TC.toast('Đã đổi ảnh.'); TC.render(); }, function () { TC.toast('Không đọc được ảnh này.', true); });
  }
  SUB['profile-save'] = function () {
    var f = ui.forms.account, me = TC.me(), name = f.displayName.trim(), login = TC.normaliseUsername(f.username);
    if (!name) { f.pe = { displayName: 'Vui lòng nhập tên hiển thị.' }; TC.render(); return; }
    if (TC.len(name) > 50) { f.pe = { displayName: 'Tên hiển thị tối đa 50 ký tự.' }; TC.render(); return; }
    var pr = login === me.username ? '' : TC.usernameProblem(login); if (pr) { f.pe = { username: pr }; TC.render(); return; }
    if (TC.S.db.users.some(function (u) { return u.id !== me.id && u.username === login; })) { f.pe = { username: 'Tên đăng nhập đã có người dùng' }; TC.render(); return; }
    me.displayName = name; me.username = login; f.pe = {}; f.displayName = name; f.username = login; TC.save(); TC.toast('Đã lưu.'); TC.render();
  };
  SUB['password-save'] = function () {
    var f = ui.forms.account, me = TC.me();
    if (f.current === '') { f.ke = { current: 'Vui lòng nhập mật khẩu hiện tại.' }; TC.render(); return; }
    var pr = !f.next ? 'Vui lòng nhập mật khẩu mới.' : passwordProblem(f.next); if (pr) { f.ke = { next: pr }; TC.render(); return; }
    if (f.repeat !== f.next) { f.ke = { repeat: 'Mật khẩu nhập lại chưa khớp.' }; TC.render(); return; }
    if (f.current !== me.password) { f.ke = { current: 'Mật khẩu hiện tại không đúng.' }; TC.render(); return; }
    me.password = f.next; f.current = f.next = f.repeat = ''; f.ke = {}; TC.save(); TC.toast('Đã đổi mật khẩu. Các máy khác sẽ phải đăng nhập lại.'); TC.render();
  };

  /* ---------- gắn sự kiện ---------- */
  var searchTimer = null;
  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-act]'), inWrap = e.target.closest('.menu-wrap');
    if (e.target.closest('[data-close-drawer]')) ui.drawer = false;
    if (ui.menu && !inWrap) { ui.menu = null; if (!el) { TC.render(); return; } }
    if (!el) { if (e.target.closest('[data-close-drawer]')) afterFrame(TC.render); return; }
    if (el.closest('.menu')) ui.menu = null;
    var fn = ACT[el.getAttribute('data-act')]; if (fn) { e.preventDefault(); fn(el, e); }
  });
  document.addEventListener('submit', function (e) {
    var f = e.target.closest('[data-submit]'); if (!f) return; e.preventDefault();
    var fn = SUB[f.getAttribute('data-submit')]; if (fn) fn(f);
  });
  document.addEventListener('input', function (e) {
    var el = e.target, m = el.getAttribute && el.getAttribute('data-m');
    if (el.hasAttribute && el.hasAttribute('data-search-team')) {
      ui.teamQ = el.value; clearTimeout(searchTimer);
      searchTimer = setTimeout(function () { ui.focus = 'team-search'; TC.setQuery({ q: el.value.trim() || null, page: null }, true); }, 300); return;
    }
    if (!m || el.tagName === 'SELECT' || el.type === 'date') return;
    setPath(ui, m, el.value);
    var s = taskCtx();
    if ((m === 'sheet.username' || m === 'sheet.name') && ui.sheet && ['invite', 'status'].includes(ui.sheet.type)) {
      var error = document.querySelector(m === 'sheet.username' ? '[data-test="team-invite-username-error"]' : '[data-test="status-name-error"]');
      if (error) { error.remove(); el.removeAttribute('aria-invalid'); }
    }
    if (/draft\.title$/.test(m) && s) s.titleErr = '';
    if (m.slice(0, 6) === 'sheet.' && ui.sheet && ui.sheet.error) ui.sheet.error = '';
    if (m.indexOf('edit.draft') === 0) { var b = document.getElementById('btn-save'); if (b) b.disabled = !TC.isDirty(); }
    if (m === 'edit.addText' || m === 'sheet.addText') { var ad = document.querySelector('[data-act="sub-add"]'); if (ad) ad.disabled = !el.value.trim(); if (s) s.addErr = ''; }
    if (m === 'edit.cmt.text' && s) s.cmt.err = '';
    if (m === 'edit.cmtEdit.text') { var sv = document.querySelector('[data-act="cmt-edit-save"]'); if (sv) sv.disabled = !el.value.trim(); }
    if (m === 'dialog.value') { var ok = document.querySelector('[data-act="dialog-ok"]'); if (ok) ok.disabled = ui.dialog.typed ? el.value !== ui.dialog.typed : !el.value; }
    if (m === 'sheet.name' && ui.sheet && ui.sheet.type === 'label') TC.render();
  });
  document.addEventListener('change', function (e) {
    var el = e.target, g = function (a) { return el.getAttribute && el.getAttribute(a); };
    if (g('data-q')) {
      var u = {}; u[g('data-q')] = el.value === 'all' ? null : el.value; u.page = null;
      if (g('data-reset')) g('data-reset').split(',').forEach(function (param) { u[param] = null; });
      TC.setQuery(u, true); return;
    }
    if (g('data-status-task')) {
      var t = TC.task(+g('data-status-task')); if (!t) return;
      TC.setStatus(t, el.value); TC.toast('Đã đổi trạng thái.'); TC.render(); return;
    }
    if (el.hasAttribute && el.hasAttribute('data-status-default')) { setDefaultStatus(+el.value); return; }
    if (g('data-role-user')) {
      var usr = TC.user(+g('data-role-user')), mem = TC.membership(curWs(), usr.id); if (!mem) return;
      mem.role = el.value; TC.save(); TC.toast(usr.displayName + ' là ' + TC.ROLE_LABEL[el.value] + ' rồi.'); TC.render(); return;
    }
    if (el.hasAttribute && el.hasAttribute('data-team-pick')) {
      var s = ui.sheet; s.ws = +el.value; s.draft.assignee = String(TC.S.session); s.draft.labels = []; TC.render(); return;
    }
    if (g('data-sub-check')) {
      var it = items().filter(function (x) { return x.id === +g('data-sub-check'); })[0]; if (it) { it.done = el.checked; TC.save(); } TC.render(); return;
    }
    if (g('data-file') === 'comment') { addImages([].slice.call(el.files || [])); el.value = ''; return; }
    if (g('data-file') === 'avatar') { pickAvatar(el.files && el.files[0]); el.value = ''; return; }
    var m = g('data-m');
    if (m && (el.tagName === 'SELECT' || el.type === 'date')) { setPath(ui, m, el.value); TC.render(); }
  });
  document.addEventListener('keydown', function (e) {
    var el = e.target;
    if (e.key === 'Enter' && el.id === 'sub-add') { e.preventDefault(); ACT['sub-add'](); return; }
    if (e.key === 'Enter' && el.id === 'sub-edit') { e.preventDefault(); finishRename(); return; }
    if (e.key === 'Escape' && el.id === 'sub-edit') { e.stopPropagation(); taskCtx().subEdit = null; TC.render(); return; }
    if (e.key !== 'Escape') return;
    if (ui.lightbox) { ui.lightbox = null; TC.render(); return; }
    if (ui.dialog) { ui.dialog = null; TC.render(); return; }
    if (ui.menu) { ui.menu = null; TC.render(); return; }
    if (ui.sheet || ui.edit) { ACT['sheet-close'](); return; }
    if (ui.drawer) { ui.drawer = false; TC.render(); }
  });
  document.addEventListener('focusout', function (e) { if (!TC.rendering && e.target.id === 'sub-edit') finishRename(); });
  var draggedTask = null;
  function kanbanColumn(target) { return target && target.closest && target.closest('[data-kanban-status]'); }
  function moveKanbanTask(id, column) {
    var task = TC.task(id), target = column && TC.status(+column.dataset.kanbanStatus);
    if (!task || !target || task.ws !== target.ws || task.assignee !== TC.S.session || task.status === target.id) return;
    TC.setStatus(task, target.id); TC.toast('Đã đổi trạng thái.'); TC.render();
  }
  document.addEventListener('dragstart', function (e) {
    var card = e.target.closest('[data-kanban-task]');
    if (!card) return;
    draggedTask = +card.dataset.kanbanTask;
    e.dataTransfer.setData('text/plain', String(draggedTask));
    e.dataTransfer.effectAllowed = 'move';
  });
  document.addEventListener('dragend', function () { draggedTask = null; });
  document.addEventListener('dragover', function (e) {
    if ((draggedTask && kanbanColumn(e.target)) || (e.target.closest && e.target.closest('[data-drop]'))) e.preventDefault();
  });
  document.addEventListener('drop', function (e) {
    var column = kanbanColumn(e.target);
    if (draggedTask && column) {
      e.preventDefault(); moveKanbanTask(draggedTask, column); draggedTask = null; return;
    }
    if (!(e.target.closest && e.target.closest('[data-drop]'))) return;
    e.preventDefault(); addImages([].slice.call(e.dataTransfer.files || []));
  });
  var touchCard = null;
  document.addEventListener('pointerdown', function (e) {
    var handle = e.target.closest && e.target.closest('[data-kanban-handle]');
    if (!handle || e.pointerType !== 'touch') return;
    var card = handle.closest('[data-kanban-task]');
    touchCard = { id: Number(card.dataset.kanbanTask), pointerId: e.pointerId };
    handle.setPointerCapture(e.pointerId);
  });
  document.addEventListener('pointerup', function (e) {
    if (!touchCard || touchCard.pointerId !== e.pointerId) return;
    moveKanbanTask(touchCard.id, kanbanColumn(document.elementFromPoint(e.clientX, e.clientY)));
    touchCard = null;
  });
  document.addEventListener('pointercancel', function () { touchCard = null; });
  document.addEventListener('paste', function (e) {
    if (!ui.edit) return;
    var files = [].slice.call((e.clipboardData && e.clipboardData.files) || []).filter(function (f) { return /^image\//.test(f.type); });
    if (files.length) addImages(files);
  });

  window.addEventListener('hashchange', function () {
    var path = TC.route().path;
    if (path !== ui.lastRoutePath) { ui.force = 'normal'; ui.notifPage = 1; ui.teamQ = null; ui.sheet = ui.sheet && ui.sheet.type === 'invitation' ? ui.sheet : null; if (TC.teamId(path) !== TC.teamId(ui.lastRoutePath || '')) ui.forms.team = null; }
    ui.lastRoutePath = path; ui.menu = null; ui.drawer = false;
    TC.render();
  });
  if (!location.hash) location.hash = TC.S.session ? '#/' : '#/sign-in';
  ui.lastRoutePath = TC.route().path;
  TC.render();
})();
