/* Giao diện (2/3): trang nhóm (3 tab) và Tài khoản. Không thuộc sản phẩm thật. */
(function () {
  var TC = window.TC, V = TC.V, E = TC.esc, I = TC.icon;

  var TABS = [['tasks', 'Danh sách việc'], ['members', 'Thành viên'], ['settings', 'Cài đặt nhóm']];
  function block(title, hint, inner, danger) {
    return '<section class="panel' + (danger ? ' danger' : '') + '"><div><h2>' + title + '</h2>' + (hint ? '<p class="muted">' + hint + '</p>' : '') + '</div>' + inner + '</section>';
  }

  V.team = function (r) {
    var id = TC.teamId(r.path), w = TC.ws(id), role = w && TC.roleIn(id);
    if (!w || !role) return '<div class="narrow"><h1 data-test="team-missing" class="h-md">Không tìm thấy nhóm.</h1><p class="err" role="alert" data-test="team-error">Không tìm thấy nhóm này.</p><a class="btn btn-primary mt6" data-test="team-back" href="#/">Về Việc của tôi</a></div>';
    if (!TC.can(role, 'team.view')) return '<div class="narrow"><h1 data-test="team-forbidden" class="h-md">Bạn không xem được trang nhóm này.</h1><p class="muted">Chỉ Chủ nhóm và Quản lý xem được.</p><a class="btn btn-primary mt6" data-test="team-back" href="#/">Về Việc của tôi</a></div>';
    var requested = r.query.get('tab'), tab = requested === 'roles' ? 'members' : TABS.some(function (t) { return t[0] === requested; }) ? requested : 'tasks';
    var st = TC.teamStats(id);
    var invite = tab === 'members' && TC.can(role, 'invite.manage') ? V.btn('Mời thành viên', 'sheet-invite', { icon: 'user-plus', testId: 'team-members-invite', attrs: 'data-id="' + id + '"' }) : '';
    var h = '<div class="stack-6"><div class="stack-2">' + V.pageTitle(w.name, st.open, invite, V.swatch(w.color, 'xl'), 'team') +
      '<p class="muted"><button type="button" class="linkish' + (st.overdue > 0 ? ' danger' : '') + '" data-act="team-overdue" data-test="team-overdue">' + st.overdue + ' quá hạn</button>, <button type="button" class="linkish" data-act="team-unassigned" data-test="team-unassigned">' + st.unassigned + ' chưa giao</button></p></div>' +
      '<div role="tablist" aria-label="Trang nhóm" class="tabs">' + TABS.map(function (t) {
        return '<button type="button" role="tab" aria-selected="' + (t[0] === tab) + '" class="tab' + (t[0] === tab ? ' on' : '') + '" data-act="team-tab" data-test="team-tab-' + t[0] + '" data-v="' + t[0] + '">' + t[1] + '</button>';
      }).join('') + '</div><div class="tab-pane" data-tab="' + id + tab + '">';
    if (tab === 'members') h += V.teamMembers(w, role);
    else if (tab === 'settings') h += V.teamSettings(w, role);
    else h += V.teamTasks(w, r);
    return h + '</div></div>';
  };

  /* tab Danh sách việc */
  V.teamTasks = function (w, r) {
    var q = r.query, id = w.id, force = TC.ui.force;
    var status = V.statusParam(q.get('status')), as = q.get('assignee'), due = q.get('due'), lab = q.get('label'), sort = q.get('sort'), search = (q.get('q') || '').trim();
    if (status !== 'all' && TC.status(+status).ws !== id) status = 'all';
    as = as === 'none' ? 'none' : /^\d+$/.test(as || '') ? as : 'all';
    due = due === 'overdue' || due === 'today' || due === 'week' || due === 'none' ? due : 'all';
    lab = /^\d+$/.test(lab || '') ? lab : 'all';
    sort = sort === 'newest' ? sort : 'due';
    var filtered = status !== 'all' || as !== 'all' || due !== 'all' || lab !== 'all' || search !== '' || sort !== 'due';
    var today = todayISO(), week = addDaysISO(6);
    var list = TC.S.db.tasks.filter(function (t) {
      if (t.ws !== id || !TC.matchStatus(t, status) || !TC.matchQuery(t, search)) return false;
      if (as === 'none' ? t.assignee : (as !== 'all' && String(t.assignee) !== as)) return false;
      if (lab !== 'all' && t.labels.indexOf(+lab) < 0) return false;
      if (due === 'overdue' && !(t.due && t.due < today && TC.isOpen(t))) return false;
      if (due === 'today' && t.due !== today) return false;
      if (due === 'week' && !(t.due && t.due >= today && t.due <= week)) return false;
      if (due === 'none' && t.due) return false;
      return true;
    }).sort(function (a, b) { return TC.cmpTask(a, b, sort); });
    if (force === 'empty') list = [];
    var members = TC.membersOf(id).map(function (m) { var u = TC.user(m.user); return [String(u.id), m.user === TC.S.session ? u.displayName + ' (Tôi)' : u.displayName]; });
    var bar = '<div class="filters"><div class="search-in w72">' + I('search') + '<input class="input" id="team-search" type="search" data-search-team data-test="team-tasks-query" value="' + E(TC.ui.teamQ == null ? search : TC.ui.teamQ) + '" maxlength="100" placeholder="Tìm việc trong nhóm" aria-label="Tìm việc trong nhóm" autocomplete="off"></div>' +
      V.statusFilter(status, 'team-tasks-filter-status', id) + '<span class="grow"></span>' + V.btn('Tạo việc', 'sheet-task', { cls: 'btn-primary', icon: 'plus', testId: 'team-tasks-create' }) + '</div>' +
      '<div class="filters">' +
      V.qSelect('assignee', 'Người làm', [['all', 'Mọi người làm'], ['none', 'Chưa giao']].concat(members), as, 'w48', 'team-tasks-filter-assignee') +
      V.qSelect('due', 'Hạn', [['all', 'Mọi hạn'], ['overdue', 'Quá hạn'], ['today', 'Hôm nay'], ['week', 'Tuần này'], ['none', 'Không có hạn']], due, 'w40', 'team-tasks-filter-due') +
      V.qSelect('label', 'Nhãn', [['all', 'Mọi nhãn']].concat(TC.labelsOf(id).map(function (l) { return [String(l.id), l.name]; })), lab, 'w40', 'team-tasks-filter-label') +
      V.qSelect('sort', 'Sắp xếp', [['due', 'Sắp xếp: Hạn chót'], ['priority', 'Sắp xếp: Ưu tiên'], ['newest', 'Sắp xếp: Mới nhất']], sort, 'w52', 'team-tasks-sort') +
      (filtered ? '<button type="button" class="btn btn-ghost" data-act="team-clear" data-test="team-tasks-clear-filters">' + I('x') + 'Xoá bộ lọc</button>' : '') + '</div>';
    var body;
    if (force === 'loading') body = V.skeleton(4, 'team-tasks-loading');
    else if (force === 'error') body = V.loadError(null, 'team-tasks');
    else if (!list.length) body = V.empty(filtered ? 'Không tìm thấy việc nào.' : 'Nhóm chưa có việc.', filtered ? 'Thử đổi từ khoá hoặc bộ lọc.' : '', null, 'team-tasks-empty');
    else {
      var pages = Math.max(1, Math.ceil(list.length / TC.PAGE_SIZE)), page = Math.min(V.pageParam(q.get('page')), pages);
      body = V.cardList('Danh sách việc của nhóm', list.slice((page - 1) * TC.PAGE_SIZE, page * TC.PAGE_SIZE), { assignee: true }, 'team-tasks-list') + V.pager(page, pages, 'page', 'team-tasks');
    }
    return '<div class="stack-4">' + bar + body + '</div>';
  };

  /* tab Thành viên (kèm bảng Vai trò và quyền) */
  V.teamMembers = function (w, role) {
    var force = TC.ui.force, canManage = TC.can(role, 'member.manage'), canInvite = TC.can(role, 'invite.manage');
    if (force === 'loading') return '<div data-test="team-members-loading" class="skel h48 block-skel" aria-label="Đang tải"></div>';
    if (force === 'error') return V.errText('Có lỗi, hãy thử lại.', false, 'team-members-error');
    var ORDER = { owner: 0, manager: 1, member: 2 };
    var ms = TC.membersOf(w.id).slice().sort(function (a, b) { return ORDER[a.role] - ORDER[b.role] || TC.user(a.user).displayName.localeCompare(TC.user(b.user).displayName, 'vi'); });
    var rows = ms.map(function (m) {
      var u = TC.user(m.user), s = TC.memberStats(w.id, u.id), isMe = u.id === TC.S.session;
      var roleCell = canManage && m.role !== 'owner'
        ? V.select({ value: m.role, testId: 'team-members-role', label: 'Vai trò của ' + u.displayName, cls: 'w36', options: [['manager', 'Quản lý'], ['member', 'Thành viên']], attrs: 'data-role-user="' + u.id + '"' })
        : '<span>' + TC.ROLE_LABEL[m.role] + '</span>';
      var managed = m.managed && m.role !== 'owner';
      var menu = canManage && !isMe ? V.menu('mem' + u.id, (managed ? [
        { label: 'Đặt lại mật khẩu', act: 'member-password-open', icon: 'pencil', testId: 'team-members-password', attrs: 'data-id="' + u.id + '"' },
        { label: m.locked ? 'Mở khoá' : 'Khoá tài khoản', act: 'member-lock', icon: m.locked ? 'circle-check' : 'ban', testId: 'team-members-lock', attrs: 'data-id="' + u.id + '"' }
      ] : []).concat([
        { label: 'Chuyển quyền chủ nhóm', act: 'member-transfer', icon: 'crown', testId: 'team-members-transfer', attrs: 'data-id="' + u.id + '"' },
        { label: 'Xoá khỏi nhóm', act: 'member-remove', testId: 'team-members-remove', attrs: 'data-id="' + u.id + '"', icon: 'trash' }
      ]), 'Tuỳ chọn của ' + u.displayName, 'team-members-menu') : '';
      return '<tr data-test="team-members-row" data-id="' + u.id + '"><td><div class="cell-u">' + V.avatar(u) + '<span class="fw5">' + E(u.displayName) + '</span>' + (isMe ? '<span class="you">Bạn</span>' : '') + (m.locked ? '<span class="chip" data-test="team-members-locked">Đã khoá</span>' : '') + '</div></td><td class="muted">@' + E(u.username) + '</td><td>' + roleCell + '</td>' +
        '<td class="num">' + s.open + '</td><td class="num' + (s.overdue ? ' danger fw5' : '') + '">' + s.overdue + '</td><td>' + TC.fmtFull(m.joined) + '</td><td class="num">' + menu + '</td></tr>';
    }).join('');
    var members = '<div class="tcard"><table class="tbl"><thead><tr><th>Thành viên</th><th>Tên đăng nhập</th><th>Vai trò</th><th class="num">Việc đang mở</th><th class="num">Quá hạn</th><th>Ngày tham gia</th><th><span class="sr">Thao tác</span></th></tr></thead><tbody>' + rows + '</tbody></table></div>';
    var pending = TC.S.db.invitations.filter(function (i) { return i.ws === w.id && i.status === 'pending'; });
    var inv = canInvite && pending.length ? '<section class="panel"><h2 data-test="team-members-invitations">Lời mời đang chờ</h2><ul class="divide">' + pending.map(function (i) {
      var u = TC.user(i.to);
      return '<li class="row-line" data-test="team-members-invitation" data-id="' + i.id + '">' + V.inviteIdentity(u, u ? u.username : i.username) +
        (!u && TC.inviteFromLink(i.token) ? V.btn('Sao chép liên kết đăng ký', 'invite-copy', { icon: 'link', testId: 'team-members-copy-invite', cls: 'btn-outline btn-sm', attrs: 'data-id="' + i.id + '"' }) : '') +
        (!u && !TC.inviteFromLink(i.token) ? '<span class="muted small-t">Liên kết không còn hiệu lực</span>' : '') +
        V.btn('Thu hồi', 'invite-revoke', { icon: 'ban', testId: 'team-members-revoke', cls: 'btn-outline btn-sm', attrs: 'data-id="' + i.id + '"' }) + '</li>';
    }).join('') + '</ul></section>' : '';
    var count = function (r) { return ms.filter(function (m) { return m.role === r; }).length; };
    var roles = ['owner', 'manager', 'member'];
    var perms = '<section class="stack-3"><h2 data-test="team-members-permissions" class="h-base">Vai trò và quyền</h2><div class="tcard"><table class="tbl perms"><thead><tr><th>Quyền</th>' + roles.map(function (r) {
      return '<th class="ctr">' + TC.ROLE_LABEL[r] + '<span class="th-sub">' + count(r) + ' người</span></th>';
    }).join('') + '</tr></thead><tbody>' + TC.PERMISSION_TABLE.map(function (row) {
      return '<tr><td class="wrap">' + E(row[0]) + '</td>' + [row[2], row[3], row[4]].map(function (ok) {
        return '<td class="ctr">' + (ok ? I('check', 'yes') + '<span class="sr">Có</span>' : I('x', 'no') + '<span class="sr">Không</span>') + '</td>';
      }).join('') + '</tr>';
    }).join('') + '</tbody></table></div></section>';
    var notice = TC.ui.inviteNotice === w.id ? '<p class="panel" role="status" data-test="team-invite-link-notice">Gửi liên kết đăng ký cho người chưa có tài khoản để họ tạo tài khoản và tham gia nhóm.</p>' : '';
    var link = TC.ui.inviteLink;
    var fallback = link && link.ws === w.id ? '<div class="panel"><label for="invite-copy-link">Liên kết đăng ký để gửi cho người được mời</label><input class="input" id="invite-copy-link" data-test="team-invite-copy-url" readonly value="' + E(link.url) + '"></div>' : '';
    return '<div class="stack-6">' + members + notice + inv + fallback + perms + '</div>';
  };

  V.inviteIdentity = function (user, username) {
    var avatar = user ? V.avatar(user, 'sm') : '<span class="avatar sm tone-gray" aria-hidden="true">' + I('user-round') + '</span>';
    return '<div class="inl gap3 grow minw0">' + avatar + '<div class="invite-identity">' +
      (user ? '<strong>' + E(user.displayName) + '</strong>' : '') + '<small class="muted">@' + E(username) + '</small></div></div>';
  };

  function statusSettings(w, role) {
    var canManage = TC.can(role, 'status.manage');
    var defaultLabel = 'Trạng thái mặc định khi tạo việc';
    var defaultField = '<div class="tf"><label for="team-status-default">' + defaultLabel + '</label>' +
      V.select({ value: w.defaultStatus, id: 'team-status-default', testId: 'team-status-default', label: defaultLabel, cls: 'full', options: TC.statusOptions(w.id), attrs: 'data-status-default', disabled: !canManage }) + '</div>';
    var rows = TC.statusesOf(w.id).map(function (entry) {
      var attrs = 'data-id="' + entry.id + '"';
      return '<li class="row-line" data-test="team-status-row" ' + attrs + '>' + V.chip(entry) +
        '<span class="grow muted">' + TC.statusUsage(entry.id) + ' việc</span>' +
        (canManage ? V.btn('Sửa', 'sheet-status', { testId: 'team-status-edit', cls: 'btn-outline btn-sm', attrs: attrs }) +
          V.btn('Xoá', 'status-delete', { testId: 'team-status-delete', cls: 'btn-outline btn-sm', attrs: attrs }) : '') + '</li>';
    }).join('');
    return block('Trạng thái', '', defaultField + '<ul class="divide" data-test="team-status-list">' + rows + '</ul>' +
      (canManage ? '<div>' + V.btn('Thêm trạng thái', 'sheet-status', { testId: 'team-status-add', icon: 'plus' }) + '</div>' : ''));
  }

  /* tab Cài đặt nhóm (không có mục) */
  V.teamSettings = function (w, role) {
    var isOwner = TC.can(role, 'workspace.edit'), f = TC.ui.forms.team;
    if (!f || f.id !== w.id) f = TC.ui.forms.team = { id: w.id, name: w.name, color: w.color, error: '' };
    var info = isOwner
      ? '<form data-test="team-settings-form" data-submit="team-save" novalidate class="stack form-narrow">' + V.textField({ id: 'team-name', testId: 'team-settings-name', ph: 'Ví dụ: Phòng Marketing', label: 'Tên nhóm', model: 'forms.team.name', value: f.name, max: 60, error: f.error }) +
        '<div class="tf"><p class="fw5">Màu nhóm</p>' + V.colorPicker('forms.team.color', f.color, 'Màu nhóm', 'team-settings-color') + '</div><div><button data-test="team-settings-save" type="submit" class="btn btn-primary">Lưu thay đổi</button></div></form>'
      : '<dl class="kv"><dt class="muted">Tên nhóm</dt><dd>' + E(w.name) + '</dd><dt class="muted">Màu nhóm</dt><dd class="inl">' + V.swatch(w.color) + ' ' + TC.COLOR_NAMES[w.color] + '</dd></dl><p class="muted">Chỉ Chủ nhóm đổi được tên và màu.</p>';
    var labels = TC.labelsOf(w.id), canEdit = TC.can(role, 'label.edit'), canDel = TC.can(role, 'label.delete'), canNew = TC.can(role, 'label.create');
    var labelList = labels.length ? '<ul class="divide">' + labels.map(function (l) {
      return '<li class="row-line" data-test="team-settings-label-row" data-id="' + l.id + '">' + V.chip(l) + '<span class="grow muted">' + TC.usageOfLabel(l.id) + ' việc</span>' +
        (canEdit ? V.btn('Sửa', 'sheet-label', { testId: 'team-settings-label-edit', cls: 'btn-outline btn-sm', attrs: 'data-id="' + l.id + '"' }) : '') + (canDel ? V.btn('Xoá', 'label-delete', { testId: 'team-settings-label-delete', cls: 'btn-outline btn-sm', attrs: 'data-id="' + l.id + '"' }) : '') + '</li>';
    }).join('') + '</ul>' : '<p data-test="team-settings-labels-empty" class="muted">Chưa có nhãn.</p>';
    var left = block('Thông tin nhóm', '', info) +
      (isOwner ? block('Xoá nhóm', 'Xoá nhóm là xoá luôn mọi việc và nhãn trong nhóm. Không khôi phục được.', '<div>' + V.btn('Xoá nhóm', 'team-delete', { testId: 'team-settings-delete-team', cls: 'btn-destructive', icon: 'trash' }) + '</div>', true) : '');
    var right = statusSettings(w, role) +
      block('Nhãn', 'Gắn nhãn để dễ tìm việc.', labelList + (canNew ? '<div>' + V.btn('Thêm nhãn', 'sheet-label', { testId: 'team-settings-add-label', icon: 'plus', attrs: 'data-id=""' }) + '</div>' : ''));
    return '<div class="acc-grid" data-test="team-settings-grid"><div class="stack-6 minw0" data-test="team-settings-left">' + left + '</div>' +
      '<div class="stack-6 minw0 span2" data-test="team-settings-right">' + right + '</div></div>';
  };

  /* ---------- Tài khoản ---------- */
  V.account = function () {
    var me = TC.me(), f = TC.ui.forms.account;
    if (!f || f.uid !== me.id) f = TC.ui.forms.account = { uid: me.id, displayName: me.displayName, username: me.username, pe: {}, current: '', next: '', repeat: '', ke: {} };
    var teams = TC.myTeams(), dark = TC.S.mode === 'dark', force = TC.ui.force;
    var teamsBody;
    if (force === 'loading') teamsBody = '<div data-test="account-teams-loading" class="skel h24" aria-label="Đang tải"></div>';
    else if (force === 'error') teamsBody = V.errText('Không tải được dữ liệu.', false, 'account-teams-error');
    else if (force === 'empty' || !teams.length) teamsBody = V.empty('Chưa tham gia nhóm nào.', null, null, 'account-teams-empty');
    else teamsBody = '<table class="tbl"><thead><tr><th>Nhóm</th><th>Vai trò</th><th><span class="sr">Thao tác</span></th></tr></thead><tbody>' + teams.map(function (t) {
      return '<tr data-test="account-team" data-id="' + t.id + '"><td><span class="inl">' + V.swatch(t.color) + E(t.name) + '</span></td><td>' + TC.ROLE_LABEL[t.role] + '</td><td><div class="row-end">' +
        (TC.can(t.role, 'team.view') ? '<a class="btn btn-outline btn-sm" data-test="account-open-team" href="#/teams/' + t.id + '">Mở nhóm</a>' : '') +
        (t.role === 'owner' ? '<button type="button" class="btn btn-outline btn-sm" data-test="account-leave-team" disabled aria-describedby="owner-hint-' + t.id + '">Rời nhóm</button><span id="owner-hint-' + t.id + '" class="muted">Chủ nhóm không rời được, chỉ xoá nhóm</span>'
          : '<button type="button" class="btn btn-outline btn-sm" data-test="account-leave-team" data-act="team-leave" data-id="' + t.id + '">Rời nhóm</button>') + '</div></td></tr>';
    }).join('') + '</tbody></table>';
    var pe = f.pe, ke = f.ke;
    var left = '<div class="stack-6 minw0"><section aria-label="Thông tin" class="panel who">' +
      '<input type="file" accept="image/jpeg,image/png,image/webp,image/gif" hidden aria-label="Chọn ảnh đại diện" data-test="account-avatar-input" data-file="avatar">' +
      '<button type="button" class="avatar-btn" data-test="account-avatar-change" data-act="avatar-pick" aria-label="Đổi ảnh đại diện">' + V.avatar(me, 'xl') + '<span class="avatar-hover">' + I('camera') + '</span></button>' +
      (me.avatar ? V.btn('Xoá ảnh', 'avatar-remove', { testId: 'account-avatar-remove', cls: 'btn-ghost btn-sm' }) : '') +
      '<div class="minw0"><p data-test="account-profile-name" class="who-n">' + E(me.displayName) + '</p><p data-test="account-profile-username" class="muted">@' + E(me.username) + '</p></div></section>' +
      block('Hồ sơ', '', '<form data-test="account-profile-form" data-submit="profile-save" novalidate class="stack form-narrow">' +
        V.textField({ id: 'acc-name', testId: 'account-display-name', ph: 'Ví dụ: Nguyễn Minh Anh', label: 'Tên hiển thị', model: 'forms.account.displayName', value: f.displayName, auto: 'name', error: pe.displayName }) +
        V.textField({ id: 'acc-user', testId: 'account-username', ph: 'Ví dụ: abc123', label: 'Tên đăng nhập', model: 'forms.account.username', value: f.username, auto: 'username', error: pe.username }) + V.errText(pe.form, false, 'account-profile-error') +
        '<div><button data-test="account-profile-submit" type="submit" class="btn btn-primary">Lưu</button></div></form>') +
      block('Đổi mật khẩu', '', '<form data-test="account-password-form" data-submit="password-save" novalidate class="stack form-narrow">' +
        V.passwordField({ id: 'pw-cur', testId: 'account-current-password', ph: 'Nhập mật khẩu hiện tại', label: 'Mật khẩu hiện tại', model: 'forms.account.current', value: f.current, auto: 'current-password', error: ke.current }) +
        V.passwordField({ id: 'pw-new', testId: 'account-new-password', ph: 'Nhập mật khẩu mới', label: 'Mật khẩu mới', model: 'forms.account.next', value: f.next, auto: 'new-password', error: ke.next }) +
        V.passwordField({ id: 'pw-rep', testId: 'account-repeat-password', ph: 'Nhập lại mật khẩu mới', label: 'Nhập lại mật khẩu mới', model: 'forms.account.repeat', value: f.repeat, auto: 'new-password', error: ke.repeat }) + V.errText(ke.form, false, 'account-password-error') +
        '<div><button data-test="account-password-submit" type="submit" class="btn btn-primary">Đổi mật khẩu</button></div></form>') + '</div>';
    var right = '<div class="stack-6 minw0 span2">' + block('Giao diện', '', '<div class="inl gap3"><button type="button" class="btn btn-ghost btn-icon" data-test="account-theme" data-act="mode-toggle" aria-label="' + (dark ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối') + '" title="' + (dark ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối') + '">' + I(dark ? 'sun' : 'moon') + '</button><span data-test="account-theme-status">' + (dark ? 'Đang dùng giao diện tối' : 'Đang dùng giao diện sáng') + '</span></div>') +
      block('Nhóm đang tham gia', '', teamsBody) + block('Đăng xuất', '', '<div>' + V.btn('Đăng xuất', 'sign-out', { testId: 'account-sign-out' }) + '</div>') + '</div>';
    return '<div class="stack-6">' + V.pageTitle('Tài khoản', null, null, null, 'account') + '<div class="acc-grid">' + left + right + '</div></div>';
  };
})();
