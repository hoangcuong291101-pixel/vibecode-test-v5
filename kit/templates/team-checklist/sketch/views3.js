/* Giao diện (3/3): sheet phải (việc, nhóm, mời, nhãn, ghi chú, lời mời), hộp thoại, xem ảnh lớn, công cụ sketch, render.
   Không thuộc sản phẩm thật. */
(function () {
  var TC = window.TC, V = TC.V, E = TC.esc, I = TC.icon, ui = TC.ui, test = V.test;

  /* ---------- khung sheet phải (RightSheet) ---------- */
  V.rightSheet = function (title, body, footer, testId) {
    return '<div class="scrim" data-act="sheet-close"></div><aside class="sheet" role="dialog" aria-modal="true" aria-label="' + E(title) + '"' + test(testId) + '>' +
      '<div class="sheet-h"><h2' + test(testId + '-title') + '>' + E(title) + '</h2></div><button type="button" class="sheet-x" data-act="sheet-close" aria-label="Đóng"' + test(testId + '-close') + '>' + I('x') + '</button>' +
      '<div class="sheet-body">' + body + '</div>' + (footer ? '<div class="sheet-f">' + footer + '</div>' : '') + '</aside>';
  };
  function field(label, inner, forId) { return '<div class="slot"><label class="slot-l"' + (forId ? ' for="' + forId + '"' : '') + '>' + E(label) + '</label><div class="minw0">' + inner + '</div></div>'; }

  /* ---------- sheet việc: dùng chung cho tạo và sửa ---------- */
  TC.draftOf = function (t) {
    return { title: t.title, description: t.description, status: String(t.status), assignee: t.assignee ? String(t.assignee) : 'none', due: t.due || '', labels: t.labels.slice() };
  };
  function sameDraft(a, b) {
    return a.title === b.title && a.description === b.description && a.status === b.status && a.assignee === b.assignee && a.due === b.due &&
      a.labels.slice().sort().join() === b.labels.slice().sort().join();
  }
  TC.isDirty = function () {
    if (ui.sheet && ui.sheet.type === 'task') return !sameDraft(ui.sheet.draft, ui.sheet.initial) || ui.sheet.items.length > 0;
    if (ui.edit) { var t = TC.task(ui.edit.id); return !!t && !sameDraft(ui.edit.draft, TC.draftOf(t)); }
    if (ui.sheet && ui.sheet.type === 'team') return ui.sheet.name.trim() !== '';
    if (ui.sheet && ui.sheet.type === 'invite') return ui.sheet.username.trim() !== '' || ui.sheet.people.length > 0;
    if (ui.sheet && ui.sheet.type === 'label') return ui.sheet.name.trim() !== (ui.sheet.orig ? ui.sheet.orig.name : '') || ui.sheet.color !== (ui.sheet.orig ? ui.sheet.orig.color : 'blue');
    if (ui.sheet && ui.sheet.type === 'note') { var n = ui.sheet.orig; return ui.sheet.title !== (n ? n.title : '') || ui.sheet.body !== (n ? n.body : ''); }
    return false;
  };

  function labelToggle(ws, chosen, model) {
    var labels = TC.labelsOf(ws);
    if (!labels.length) return '<p class="muted pad-y" data-test="task-form-label-empty">Nhóm chưa có nhãn.</p>';
    return '<div role="group" aria-label="Nhãn" class="toggles">' + labels.map(function (l) {
      var on = chosen.indexOf(l.id) >= 0;
      return '<button type="button" class="ltoggle tone-' + l.color + (on ? ' on' : '') + '" aria-pressed="' + on + '" data-test="task-form-label" data-act="draft-label" data-id="' + l.id + '">' + (on ? I('check', 'bold') : '') + E(l.name) + '</button>';
    }).join('') + '</div>';
  }

  function subtasks(s, items, creating) {
    var done = items.filter(function (x) { return x.done; }).length;
    return '<section data-test="subtasks" aria-label="Việc con" class="sec"><h3 class="sec-h">Việc con' + (items.length ? '<span data-test="subtasks-count" class="sec-n">' + done + '/' + items.length + '</span>' : '') + '</h3><ul>' +
      items.map(function (it) {
        var ed = s.subEdit && s.subEdit.id === it.id;
        return '<li class="sub-li" data-test="subtasks-row" data-id="' + it.id + '"><span class="check"><input type="checkbox" data-test="subtasks-toggle" data-sub-check="' + it.id + '" aria-label="Xong: ' + E(it.title) + '"' + (it.done ? ' checked' : '') + '></span>' +
          (ed ? '<input class="input sm grow" id="sub-edit" data-test="subtasks-edit-input" data-m="' + (creating ? 'sheet' : 'edit') + '.subEdit.text" maxlength="200" aria-label="Tên việc con" placeholder="Nhập tên việc con" value="' + E(s.subEdit.text) + '" data-sub-edit="' + it.id + '">'
            : '<button type="button" class="sub-t' + (it.done ? ' done' : '') + '" title="Bấm để đổi tên" data-test="subtasks-edit" data-act="sub-rename" data-id="' + it.id + '">' + E(it.title) + '</button>') +
          V.iconBtn('trash', 'Xoá việc con: ' + it.title, 'sub-remove', { testId: 'subtasks-delete', cls: 'btn-danger-ghost', attrs: 'data-id="' + it.id + '"' }) + '</li>';
      }).join('') + '</ul><div class="sub-add"><div class="minw0 grow"><input class="input" id="sub-add" data-test="subtasks-input" data-m="' + (creating ? 'sheet' : 'edit') + '.addText" value="' + E(s.addText || '') + '" maxlength="200" placeholder="Thêm việc con, bấm Enter" aria-label="Tên việc con mới" autocomplete="off"' + (s.addErr ? ' aria-invalid="true"' : '') + '>' + V.errText(s.addErr, true, 'subtasks-error') + '</div>' +
      '<button type="button" class="btn btn-outline btn-icon" data-test="subtasks-add" data-act="sub-add" aria-label="Thêm việc con"' + ((s.addText || '').trim() ? '' : ' disabled') + '>' + I('plus') + '</button></div></section>';
  }

  function comments(t, s) {
    var cms = TC.commentsOf(t.id), me = TC.S.session, role = TC.roleIn(t.ws), c = s.cmt;
    var list = cms.map(function (cm) {
      var u = TC.user(cm.user), mine = cm.user === me, canDel = mine || TC.can(role, 'comment.delete_any'), editing = s.cmtEdit && s.cmtEdit.id === cm.id;
      var items = []; if (mine) items.push({ label: 'Sửa', act: 'cmt-edit', testId: 'comments-edit', attrs: 'data-id="' + cm.id + '"', icon: 'pencil' });
      items.push({ label: 'Xoá', act: 'cmt-delete', testId: 'comments-delete', attrs: 'data-id="' + cm.id + '"', icon: 'trash', danger: true });
      var body;
      if (editing) body = '<div class="stack-2 mt1"><textarea class="input" data-m="edit.cmtEdit.text" maxlength="2000" aria-label="Sửa bình luận" placeholder="Viết bình luận" id="cmt-edit-text" data-test="comments-edit-input">' + E(s.cmtEdit.text) + '</textarea><div class="row-gap"><button type="button" class="btn btn-primary btn-sm" data-test="comments-edit-save" data-act="cmt-edit-save"' + (s.cmtEdit.text.trim() ? '' : ' disabled') + '>Lưu</button><button type="button" class="btn btn-ghost btn-sm" data-test="comments-edit-cancel" data-act="cmt-edit-cancel">Huỷ</button></div></div>';
      else body = (cm.body ? '<p data-test="comments-body" class="cmt-body">' + E(cm.body) + '</p>' : '') + (cm.files.length ? '<ul class="thumbs" aria-label="Ảnh đính kèm">' + cm.files.map(function (f, i) {
        return '<li><button type="button" class="thumb" aria-label="Xem ảnh ' + E(f.name) + '" data-test="comments-view-image" data-id="' + f.id + '" data-act="lightbox" data-cid="' + cm.id + '" data-i="' + i + '"><img src="' + E(f.url) + '" alt="' + E(f.name) + '"></button></li>';
      }).join('') + '</ul>' : '');
      return '<li data-test="comments-row" data-id="' + cm.id + '" class="cmt-li">' + V.avatar(u, 'sm') + '<div class="minw0 grow"><div class="cmt-h"><b>' + E(u.displayName) + '</b><span class="muted xs">' + E(TC.relTime(cm.at)) + (cm.edited ? ' (đã sửa)' : '') + '</span>' +
        (!editing && canDel ? '<span class="push">' + V.menu('cm' + cm.id, items, 'Tuỳ chọn bình luận của ' + u.displayName, 'comments-menu') + '</span>' : '') + '</div>' + body + '</div></li>';
    }).join('');
    var grid = (c.files.length || c.pending.length) ? '<ul class="grid-up" aria-label="Ảnh đã chọn">' + c.files.map(function (f) {
      return '<li data-test="comment-image-preview" data-id="' + f.id + '" class="up-tile"><img src="' + E(f.url) + '" alt="' + E(f.name) + '"><button type="button" class="up-x" aria-label="Gỡ ảnh ' + E(f.name) + '" data-test="comment-image-remove" data-act="cmt-file-remove" data-id="' + f.id + '">' + I('x') + '</button></li>';
    }).join('') + c.pending.map(function (p) {
      return '<li class="up-tile" aria-label="Đang tải ' + E(p.name) + '"><img class="faded" src="' + E(p.preview) + '" alt=""><span class="up-pct">' + p.percent + '%</span><progress data-test="comment-image-progress" value="' + p.percent + '" max="100" aria-label="Tiến trình tải ' + E(p.name) + '"></progress></li>';
    }).join('') + '</ul>' : '';
    var full = c.files.length + c.pending.length >= 4;
    return '<section data-test="comments" aria-label="Bình luận" class="sec"><h3 class="sec-h">Bình luận<span data-test="comments-count" class="sec-n">' + cms.length + '</span></h3><ul class="stack-4">' + list + '</ul>' +
      '<div class="cmt-compose">' + V.avatar(TC.me(), 'sm') + '<div class="minw0 grow" data-drop>' +
      '<textarea class="input" data-m="edit.cmt.text" maxlength="2000" placeholder="Viết bình luận" aria-label="Viết bình luận" id="cmt-text" data-test="comments-input"' + (c.err ? ' aria-invalid="true"' : '') + '>' + E(c.text) + '</textarea>' + V.errText(c.err, true, 'comments-error') +
      '<div class="mt2"><input type="file" hidden multiple accept="image/jpeg,image/png,image/webp,image/gif" aria-label="Chọn ảnh" data-test="comment-image-input" data-file="comment"><button type="button" class="btn btn-outline btn-sm" data-test="comment-image-add" data-act="cmt-pick"' + (full ? ' disabled' : '') + '>' + I('image-plus') + 'Đính kèm ảnh</button></div>' + grid + V.errText(c.imgErr, true, 'comment-image-error') +
      '<div class="row-end mt2"><button type="button" class="btn btn-primary btn-sm" data-test="comments-submit" data-act="cmt-send"' + (c.pending.length ? ' disabled' : '') + '>Gửi</button></div></div></div></section>';
  }

  V.taskSheet = function () {
    var creating = !!ui.sheet, s = creating ? ui.sheet : ui.edit, d = s.draft, pre = creating ? 'sheet' : 'edit', t = creating ? null : TC.task(ui.edit.id);
    var teams = TC.myTeams(), ws = creating ? s.ws : t.ws, team = TC.ws(ws);
    var members = [['none', 'Chưa giao']].concat(TC.membersOf(ws).map(function (m) { var u = TC.user(m.user); return [String(u.id), m.user === TC.S.session ? u.displayName + ' (Tôi)' : u.displayName]; }));
    var teamRow = creating
      ? field('Nhóm', V.select({ value: String(ws), id: 'task-sheet-team', testId: 'task-form-team', cls: 'full', label: 'Nhóm', icon: V.swatch(team.color), attrs: 'data-team-pick', options: teams.map(function (x) { return [String(x.id), x.name]; }) }), 'task-sheet-team')
      : field('Nhóm', '<span data-test="task-form-team-name" class="inl h10">' + V.swatch(team.color) + E(team.name) + '</span>');
    var statusRow = creating ? '' : field('Trạng thái', V.select({ value: d.status, id: 'task-sheet-status', testId: 'task-form-status', label: 'Trạng thái', cls: 'status-sel tone-' + TC.status(+d.status).color + ' full', attrs: 'data-m="edit.draft.status"', options: TC.statusOptions(ws) }), 'task-sheet-status');
    var quick = [['today', 'Hôm nay'], ['tomorrow', 'Ngày mai'], ['nextweek', 'Tuần sau'], ['clear', 'Xoá hạn']].map(function (q) { return '<button type="button" class="btn btn-outline btn-sm" data-act="due-quick" data-test="task-form-due-' + q[0] + '" data-v="' + q[0] + '">' + q[1] + '</button>'; }).join('');
    var form = '<form id="task-sheet-form" data-test="task-form" novalidate data-submit="task-save" class="stack-4">' +
      V.textField({ id: 'task-title', testId: 'task-form-title', label: 'Tiêu đề', model: pre + '.draft.title', value: d.title, max: 200, ph: 'Ví dụ: Gửi báo giá cho khách', error: s.titleErr }) +
      V.textField({ id: 'task-desc', testId: 'task-form-description', ph: 'Thêm chi tiết về công việc', label: 'Mô tả', model: pre + '.draft.description', value: d.description, max: 5000, multiline: true, rows: 4 }) +
      '<div class="slots">' + teamRow + statusRow +
      field('Người làm', V.select({ value: d.assignee, id: 'task-sheet-assignee', testId: 'task-form-assignee', label: 'Người làm', cls: 'full', attrs: 'data-m="' + pre + '.draft.assignee"', options: members }), 'task-sheet-assignee') +
      field('Hạn chót', '<input class="input" id="task-sheet-due" data-test="task-form-due-date" type="date" data-m="' + pre + '.draft.due" value="' + E(d.due) + '"><div class="quick">' + quick + '</div>', 'task-sheet-due') +
      field('Nhãn', labelToggle(ws, d.labels)) + '</div></form>';
    var body = form + subtasks(s, creating ? s.items : t.subtasks, creating) + (creating ? '' : comments(t, s));
    var footer = creating
      ? '<button type="button" class="btn btn-outline" data-test="task-form-cancel" data-act="sheet-close">Huỷ</button><button type="submit" data-test="task-form-submit" form="task-sheet-form" class="btn btn-primary">Tạo việc</button>'
      : '<button type="button" class="btn btn-outline" data-test="task-form-delete" data-act="task-delete-open">Xoá việc</button><button type="submit" data-test="task-form-submit" form="task-sheet-form" id="btn-save" class="btn btn-primary"' + (TC.isDirty() ? '' : ' disabled') + '>Lưu thay đổi</button>';
    return V.rightSheet(creating ? 'Tạo việc' : 'Sửa việc', body, footer, creating ? 'task-create-sheet' : 'task-edit-sheet');
  };

  function inviteModeTabs(mode) {
    var tab = function (v, label, on) {
      return '<button type="button" class="seg-a' + (on ? ' on' : '') + '" data-act="invite-mode" data-v="' + v + '" data-test="team-invite-mode-' + v + '" aria-pressed="' + on + '">' + label + '</button>';
    };
    return '<div class="seg" role="group" aria-label="Cách thêm thành viên" data-test="team-invite-mode">' + tab('invite', 'Mời người có sẵn', mode !== 'create') + tab('create', 'Tạo tài khoản', mode === 'create') + '</div>';
  }

  V.otherSheet = function () {
    var s = ui.sheet;
    if (s.type === 'team') {
      return V.rightSheet('Tạo nhóm', '<form id="team-form" data-test="create-team-form" novalidate data-submit="team-create" class="stack-4">' + V.textField({ id: 'team-new-name', testId: 'create-team-name', label: 'Tên nhóm', model: 'sheet.name', value: s.name, max: 60, ph: 'Ví dụ: Phòng Marketing', error: s.error }) +
        '<div class="tf"><p class="fw5">Màu nhóm</p>' + V.colorPicker('sheet.color', s.color, 'Màu nhóm', 'create-team-color') + '</div></form>',
        '<button type="button" class="btn btn-outline" data-test="create-team-cancel" data-act="sheet-close">Huỷ</button><button type="submit" data-test="create-team-submit" form="team-form" class="btn btn-primary">Tạo nhóm</button>', 'create-team-sheet');
    }
    if (s.type === 'invite') {
      var people = s.people.map(function (person, index) {
        return '<li class="row-line" data-test="team-invite-person" data-id="' + E(person.username) + '">' + V.inviteIdentity(person.user, person.username) +
          V.iconBtn('x', 'Bỏ @' + person.username, 'invite-remove', { testId: 'team-invite-remove', attrs: 'data-id="' + index + '"' }) +
          V.errText(person.error, false, 'team-invite-person-error') + '</li>';
      }).join('');
      if (s.mode === 'create') {
        return V.rightSheet('Mời thành viên', '<div class="stack-4">' + inviteModeTabs('create') + '<form id="account-form" data-test="team-account-form" novalidate data-submit="account-create" class="stack-3">' +
          V.textField({ id: 'acc-name', testId: 'team-account-name', label: 'Tên hiển thị', model: 'sheet.displayName', value: s.displayName, max: 60 }) +
          V.textField({ id: 'acc-user', testId: 'team-account-username', label: 'Tên đăng nhập', model: 'sheet.accUsername', value: s.accUsername, max: 30, ph: 'Ví dụ: abc123' }) +
          V.passwordField({ id: 'acc-pass', testId: 'team-account-password', label: 'Mật khẩu', model: 'sheet.password', value: s.password, auto: 'new-password', ph: 'Tạo mật khẩu', hint: 'Từ 6 ký tự, có cả chữ và số, không dấu hoặc khoảng trắng' }) +
          '<div class="tf"><label for="acc-role">Vai trò</label>' + V.select({ id: 'acc-role', value: s.role, testId: 'team-account-role', label: 'Vai trò', cls: 'full', options: [['member', 'Thành viên'], ['manager', 'Quản lý']], attrs: 'data-m="sheet.role"' }) + '</div>' +
          V.errText(s.error, false, 'team-account-error') + '</form></div>',
          V.btn('Huỷ', 'sheet-close', { testId: 'team-account-cancel' }) +
          '<button type="submit" class="btn btn-primary" data-test="team-account-submit" form="account-form">Tạo tài khoản</button>', 'team-invite-sheet');
      }
      return V.rightSheet('Mời thành viên', '<div class="stack-4">' + inviteModeTabs('invite') + '<form id="invite-form" data-test="team-invite-form" novalidate data-submit="invite-add" class="stack-2">' +
        '<div class="invite-input"><div>' + V.textField({ id: 'invite-user', testId: 'team-invite-username', label: 'Tên đăng nhập', ph: 'Ví dụ: abc123', model: 'sheet.username', value: s.username, error: s.error }) + '</div>' +
        '<button type="submit" class="btn btn-outline btn-icon" data-test="team-invite-add" aria-label="Thêm vào danh sách">' + I('plus') + '</button></div></form>' +
        (people ? '<ul class="divide" data-test="team-invite-people" aria-label="Danh sách người được mời">' + people + '</ul>' : '') + V.errText(s.sendError, false, 'team-invite-send-error') + '</div>',
        V.btn('Huỷ', 'sheet-close', { testId: 'team-invite-cancel' }) +
        V.btn('Gửi lời mời', 'invite-send', { testId: 'team-invite-submit', cls: 'btn-primary' }), 'team-invite-sheet');
    }
    if (s.type === 'status') {
      return V.rightSheet(s.orig ? 'Sửa trạng thái' : 'Thêm trạng thái',
        '<form id="status-form" data-test="status-form" novalidate data-submit="status-save" class="stack-4">' +
        V.textField({ id: 'status-name', testId: 'status-name', ph: 'Ví dụ: Đang làm', label: 'Tên trạng thái', model: 'sheet.name', value: s.name, error: s.error }) +
        '<div class="tf"><p class="fw5">Màu trạng thái</p>' + V.colorPicker('sheet.color', s.color, 'Màu trạng thái', 'status-color') + '</div>' +
        V.errText(s.formError, false, 'status-form-error') + '</form>',
        V.btn('Huỷ', 'sheet-close', { testId: 'status-cancel' }) +
        '<button type="submit" form="status-form" class="btn btn-primary" data-test="status-submit">' + (s.orig ? 'Lưu thay đổi' : 'Thêm trạng thái') + '</button>', 'status-sheet');
    }
    if (s.type === 'label') {
      return V.rightSheet(s.orig ? 'Sửa nhãn' : 'Thêm nhãn', '<form id="label-form" data-test="label-form" novalidate data-submit="label-save" class="stack-4">' + V.textField({ id: 'label-name', testId: 'label-name', label: 'Tên nhãn', model: 'sheet.name', value: s.name, max: 30, ph: 'Ví dụ: Khách hàng', error: s.error }) +
        '<div class="tf"><p class="fw5">Màu nhãn</p>' + V.colorPicker('sheet.color', s.color, 'Màu nhãn', 'label-color') + '</div><div class="tf"><p class="fw5">Xem trước</p><div data-test="label-preview">' + V.chip({ name: s.name.trim() || 'Tên nhãn', color: s.color }) + '</div></div></form>',
        '<button type="button" class="btn btn-outline" data-test="label-cancel" data-act="sheet-close">Huỷ</button><button type="submit" data-test="label-submit" form="label-form" class="btn btn-primary">' + (s.orig ? 'Lưu nhãn' : 'Thêm nhãn') + '</button>', 'label-sheet');
    }
    if (s.type === 'note') {
      return V.rightSheet(s.orig ? 'Sửa ghi chú' : 'Thêm ghi chú', '<form id="note-form" data-test="note-form" novalidate data-submit="note-save" class="stack-4">' + V.textField({ id: 'note-title', testId: 'note-title', ph: 'Ví dụ: Ý tưởng cho buổi họp', label: 'Tiêu đề', model: 'sheet.title', value: s.title, max: 120, error: s.error }) +
        V.textField({ id: 'note-body', testId: 'note-body', ph: 'Viết nội dung ghi chú', label: 'Nội dung', model: 'sheet.body', value: s.body, max: 5000, multiline: true, rows: 12 }) + '</form>',
        (s.orig ? '<button type="button" class="btn btn-destructive" data-test="note-delete" data-act="note-delete">Xoá</button>' : '') + '<button type="submit" form="note-form" data-test="note-save" class="btn btn-primary">Lưu</button>', 'note-sheet');
    }
    /* lời mời vào nhóm (mở từ thông báo) */
    var inv = TC.S.db.invitations.filter(function (i) { return i.id === s.invitation && i.status === 'pending' && i.to === TC.S.session && TC.ws(i.ws); })[0], body, footer = '';
    if (!inv) body = '<p data-test="invitation-gone" class="muted">Lời mời này không còn hiệu lực.</p>';
    else {
      var w = TC.ws(inv.ws), by = TC.user(inv.from);
      body = '<div class="stack-5"><div class="inl gap3">' + V.swatch(w.color, 'xl') + '<strong data-test="invitation-team" class="inv-n">' + E(w.name) + '</strong></div><dl class="kv"><dt class="muted">Người mời</dt><dd data-test="invitation-inviter" class="inl">' + V.avatar(by, 'sm') + E(by.displayName) + '</dd><dt class="muted">Thời gian</dt><dd data-test="invitation-time">' + E(TC.relTime(inv.at)) + '</dd></dl>' + V.errText(s.error, false, 'invitation-error') + '</div>';
      footer = '<button type="button" class="btn btn-outline" data-act="invite-answer" data-test="invitation-decline" data-v="decline" data-id="' + inv.id + '">Từ chối</button><button type="button" class="btn btn-primary" data-act="invite-answer" data-test="invitation-accept" data-v="accept" data-id="' + inv.id + '">Chấp nhận</button>';
    }
    return V.rightSheet('Lời mời vào nhóm', body, footer, 'invitation-sheet');
  };

  /* ---------- hộp thoại xác nhận và xem ảnh ---------- */
  V.dialog = function () {
    var d = ui.dialog; if (!d) return '';
    var typed = d.typed ? '<div class="tf"><label for="dlg-typed">Gõ lại tên nhóm "' + E(d.typed) + '" để xác nhận</label><input class="input" id="dlg-typed" data-test="team-delete-name" placeholder="Nhập lại tên nhóm" data-m="dialog.value" value="' + E(d.value || '') + '" autocomplete="off"></div>' : '';
    var off = d.typed ? d.value !== d.typed : !!d.password && !d.value, prefix = d.testId || (d.typed ? 'team-delete' : 'confirm');
    return '<div class="scrim dlg-scrim" data-act="dialog-close"></div><div class="dialog" role="alertdialog" aria-modal="true" aria-labelledby="dlg-t"' + test(prefix + '-dialog') + '><div class="stack-2"><h2 id="dlg-t"' + test(prefix + '-title') + '>' + E(d.title) + '</h2><p class="muted"' + test(prefix + '-message') + '>' + E(d.message) + '</p></div>' + typed + (d.password ? '<div class="tf"><label for="dlg-pw">Mật khẩu mới</label><input class="input" id="dlg-pw" type="password" data-test="' + prefix + '-input" data-m="dialog.value" autocomplete="new-password" placeholder="Nhập mật khẩu mới"></div>' : '') + V.errText(d.error, false, prefix + '-error') +
      '<div class="dialog-f"><button type="button" class="btn btn-outline" id="dlg-cancel" data-act="dialog-close"' + test(prefix + '-cancel') + '>' + E(d.cancel || 'Huỷ') + '</button><button type="button" class="btn ' + (prefix === 'team-transfer' || d.password ? 'btn-primary' : 'btn-destructive') + '" data-act="dialog-ok"' + test(prefix + '-submit') + (off ? ' disabled' : '') + '>' + (d.confirmIcon ? I(d.confirmIcon) : '') + E(d.confirm || 'Xoá') + '</button></div></div>';
  };
  V.lightbox = function () {
    var l = ui.lightbox; if (!l) return '';
    var img = l.images[l.index], many = l.images.length > 1;
    return '<div class="scrim dlg-scrim" data-act="lightbox-close"></div><div class="dialog lightbox" data-test="image-lightbox" role="dialog" aria-modal="true" aria-label="Xem ảnh"><button type="button" class="sheet-x" data-act="lightbox-close" aria-label="Đóng">' + I('x') + '</button><img data-test="image-lightbox-image" src="' + E(img.url) + '" alt="' + E(img.name) + '">' +
      (many ? '<div class="lb-nav"><button type="button" class="btn btn-outline btn-icon" data-test="image-lightbox-previous" data-act="lightbox-step" data-v="-1" aria-label="Ảnh trước">' + I('chevron-left') + '</button><span class="muted">' + (l.index + 1) + ' / ' + l.images.length + '</span><button type="button" class="btn btn-outline btn-icon" data-test="image-lightbox-next" data-act="lightbox-step" data-v="1" aria-label="Ảnh sau">' + I('chevron-right') + '</button></div>' : '') + '</div>';
  };

  /* ---------- công cụ sketch (không thuộc sản phẩm) ---------- */
  V.sk = function () {
    if (!ui.sk) return '<button type="button" class="sk-tab" data-act="sk-toggle" aria-expanded="false">Công cụ sketch</button>';
    var me = TC.me(), users = [['demo', 'demo (Chủ nhóm Marketing)'], ['lan', 'lan (Quản lý Marketing, Chủ Website)'], ['minh', 'minh (Thành viên Marketing, Chủ Sự kiện)'], ['hoa', 'hoa (Thành viên, có lời mời)']];
    var states = [['normal', 'Thường'], ['loading', 'Đang tải'], ['empty', 'Rỗng'], ['error', 'Lỗi']];
    return '<div class="sk-panel" role="region" aria-label="Thanh công cụ sketch (không thuộc sản phẩm)"><div class="sk-head"><b>Công cụ sketch</b><button type="button" class="sk-x" data-act="sk-toggle" aria-label="Thu gọn">' + I('chevron-down') + '</button></div>' +
      '<p class="sk-note">Chỉ dùng khi xem thử, không thuộc sản phẩm.</p>' +
      '<p class="sk-l">Đổi tài khoản mẫu (mật khẩu demo123)</p><div class="sk-col">' + users.map(function (u) { return '<button type="button" class="sk-btn' + (me && me.username === u[0] ? ' on' : '') + '" data-act="sk-login" data-v="' + u[0] + '">' + u[1] + '</button>'; }).join('') + '</div>' +
      '<p class="sk-l">Giao diện</p><div class="sk-row"><button type="button" class="sk-btn' + (TC.S.mode === 'light' ? ' on' : '') + '" data-act="mode" data-v="light">Sáng</button><button type="button" class="sk-btn' + (TC.S.mode === 'dark' ? ' on' : '') + '" data-act="mode" data-v="dark">Tối</button></div>' +
      '<p class="sk-l">Trạng thái của màn hiện tại</p><div class="sk-row">' + states.map(function (o) { return '<button type="button" class="sk-btn' + (ui.force === o[0] ? ' on' : '') + '" data-act="sk-state" data-v="' + o[0] + '">' + o[1] + '</button>'; }).join('') + '</div>' +
      '<div class="sk-row"><button type="button" class="sk-btn" data-act="sk-reset">Đặt lại dữ liệu mẫu</button></div></div>';
  };

  /* ---------- render ---------- */
  TC.render = function () {
    var r = TC.route(), me = TC.me(), app = document.getElementById('app');
    document.documentElement.setAttribute('data-mode', TC.S.mode);
    var isAuth = !me || (r.path === '/sign-up' && r.query.has('invite'));
    if (me && r.path === '/invitations') { location.replace('#/notifications'); return; }
    /* ô đang nhập và vị trí cuộn */
    var act = document.activeElement, fk = act && act.getAttribute ? (act.getAttribute('data-m') || act.id || '') : '', fs = act && typeof act.selectionStart === 'number' && act.type !== 'date' ? [act.selectionStart, act.selectionEnd] : null;
    var pathChanged = ui.lastPath !== r.path;
    var sc = {}; (pathChanged ? ['.sb-in'] : ['.main', '.sheet-body', '.sb-in']).forEach(function (q) { var el = app.querySelector(q); if (el) sc[q] = el.scrollTop; });
    var board = app.querySelector('.kanban'), boardLeft = board ? board.scrollLeft : 0;
    var hadSheet = !!app.querySelector('.sheet'), hadDialog = !!app.querySelector('.dialog');
    var html = '', tid = +r.query.get('task') || 0;
    if (isAuth) {
      if (ui.force === 'loading') html = '<p data-test="auth-loading" role="status" class="muted ctr">Đang tải…</p>';
      else if (ui.force === 'error') html = V.authLayout('Không tải được trang',
        V.errText('Không kết nối được máy chủ. Hãy thử lại.', false, 'auth-error') + V.btn('Thử lại', 'sk-normal', { testId: 'auth-retry' }));
      else html = r.path === '/sign-up' ? V.signUp() : V.signIn();
    }
    else {
      /* sheet sửa việc theo ?task=&ws= */
      if (tid) {
        var t = TC.task(tid);
        if (!t) { TC.toast('Không tìm thấy việc này.', true); ui.edit = null; TC.setQuery({ task: null, ws: null }, true); return; }
        if (!ui.edit || ui.edit.id !== tid) ui.edit = { id: tid, draft: TC.draftOf(t), titleErr: '', cmt: { text: '', err: '', imgErr: '', files: [], pending: [] }, cmtEdit: null, subEdit: null, addText: '', addErr: '' };
      } else ui.edit = null;
      var content;
      if (r.path === '/') content = V.myTasks(r);
      else if (r.path === '/search') content = V.search(r);
      else if (r.path === '/notes') content = V.notes(r);
      else if (r.path === '/notifications') content = V.notifications();
      else if (r.path === '/account') content = V.account();
      else if (TC.teamId(r.path) !== null) content = V.team(r);
      else content = V.myTasks(r);
      var modal = ui.sheet || ui.edit || ui.dialog || ui.lightbox;
      html = '<div class="shell' + (ui.drawer ? ' drawer-open' : '') + '"' + (modal ? ' inert' : '') + '><aside class="sidebar" id="sidebar"' + test(ui.drawer ? 'app-drawer' : 'app-sidebar') + ' aria-label="Thanh bên"><div class="sb-in">' + V.sidebar(r) + '</div></aside><div class="drawer-scrim" data-act="drawer-close"></div>' +
        '<div class="main-col"><header class="m-head"><button type="button" class="btn btn-ghost btn-icon" data-test="app-open-menu" data-act="drawer-open" aria-label="Mở menu">' + I('menu') + '</button><span class="m-title">' + TC.APP_NAME + '</span></header><main data-test="app-main" class="main" id="main"><div class="page" data-path="' + E(r.path) + '">' + content + '</div></main></div></div>';
      if (ui.sheet) html += ui.sheet.type === 'task' ? V.taskSheet() : V.otherSheet();
      else if (ui.edit) html += V.taskSheet();
      html += V.dialog() + V.lightbox();
    }
    TC.rendering = true; app.innerHTML = html; TC.rendering = false;
    /* chuyển trang mượt: chỉ phát hiệu ứng khi đổi trang, sheet hoặc hộp thoại mới mở */
    var page = app.querySelector('.page'); if (page && pathChanged) page.classList.add('enter');
    ui.lastPath = r.path;
    var pane = app.querySelector('.tab-pane'); if (pane) { if (ui.lastTab !== pane.getAttribute('data-tab')) pane.classList.add('enter'); ui.lastTab = pane.getAttribute('data-tab'); } else ui.lastTab = null;
    var sheet = app.querySelector('.sheet'); if (sheet && !hadSheet) { sheet.classList.add('enter'); var sc1 = app.querySelector('.scrim'); if (sc1) sc1.classList.add('enter'); }
    var dlg = app.querySelector('.dialog'); if (dlg && !hadDialog) { dlg.classList.add('enter'); var sc2 = app.querySelector('.dlg-scrim'); if (sc2) sc2.classList.add('enter'); }
    if (dlg && sheet) sheet.setAttribute('inert', '');
    var tools = document.getElementById('sk'); tools.hidden = !!(sheet || dlg); tools.innerHTML = V.sk();
    Object.keys(sc).forEach(function (q) { var el = app.querySelector(q); if (el) el.scrollTop = sc[q]; });
    if (!pathChanged) { board = app.querySelector('.kanban'); if (board) board.scrollLeft = boardLeft; }
    /* focus: hộp thoại xác nhận bắt đầu ở nút Huỷ; sheet mới ở ô đầu tiên */
    var want = ui.focus || fk; ui.focus = null;
    if (dlg && !hadDialog) { var first = dlg.querySelector('#dlg-typed, #dlg-cancel, button'); if (first) first.focus({ preventScroll: true }); }
    else if (sheet && !hadSheet && !want) { var f1 = sheet.querySelector('input:not([type=hidden]):not([type=file]), textarea'); if (f1 && sheet.querySelector('#task-title, #team-new-name, #invite-user, #label-name, #note-title, #status-name')) f1.focus({ preventScroll: true }); }
    else if (want) {
      var el = app.querySelector('[data-m="' + want + '"]') || document.getElementById(want);
      if (el) { el.focus({ preventScroll: true }); if (fs && el.setSelectionRange) try { el.setSelectionRange(fs[0], fs[1]); } catch (e) { /* kiểu ô không hỗ trợ */ } }
    }
  };
})();
