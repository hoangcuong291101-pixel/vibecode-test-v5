(function () {
  var C = window.CRM;

  function saveSheet() {
    var db = C.S.db;
    var ui = C.ui;
    ui.errors = {};

    if (ui.sheet === 'deal') {
      var title = (document.getElementById('f-deal-title').value || '').trim();
      if (!title) { ui.errors.dealTitle = 'Vui lòng nhập tên cơ hội.'; return C.render(); }
      var contactId = Number(document.getElementById('f-deal-contact').value);
      var value = C.parseMoney(document.getElementById('f-deal-val').value);
      var closeDate = document.getElementById('f-deal-date').value;
      var ownerId = Number(document.getElementById('f-deal-owner').value);
      var note = (document.getElementById('f-deal-note').value || '').trim();
      if (ui.sheetEditId) {
        var d = db.deals.find(function (x) { return x.id === ui.sheetEditId; });
        if (d) Object.assign(d, { title: title, contactId: contactId, value: value, closeDate: closeDate, ownerId: ownerId, note: note });
        C.toast('Đã cập nhật cơ hội');
      } else {
        db.deals.unshift({ id: Date.now(), title: title, contactId: contactId, stageId: db.stages[0].id, value: value, closeDate: closeDate, ownerId: ownerId, note: note });
        C.toast('Đã thêm cơ hội mới');
      }
    } else if (ui.sheet === 'contact') {
      var cName = (document.getElementById('f-c-name').value || '').trim();
      var cEmail = (document.getElementById('f-c-email').value || '').trim();
      if (!cName) ui.errors.cName = 'Vui lòng nhập tên khách hàng.';
      if (cEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cEmail)) ui.errors.cEmail = 'Email chưa đúng định dạng.';
      if (Object.keys(ui.errors).length) return C.render();
      var payload = {
        name: cName,
        type: document.getElementById('f-c-type').value,
        company: (document.getElementById('f-c-company').value || '').trim(),
        phone: (document.getElementById('f-c-phone').value || '').trim(),
        email: cEmail,
        ownerId: Number(document.getElementById('f-c-owner').value),
      };
      if (ui.sheetEditId) {
        var c = C.contactOf(ui.sheetEditId);
        if (c) Object.assign(c, payload, { ownerLeft: false });
        C.toast('Đã cập nhật hồ sơ khách');
      } else {
        db.contacts.unshift(Object.assign({ id: Date.now(), ownerLeft: false, labels: [], lastCare: 'Hôm nay' }, payload));
        C.toast('Đã thêm khách hàng mới');
      }
    } else if (ui.sheet === 'followup') {
      var fuTitle = (document.getElementById('f-fu-title').value || '').trim();
      if (!fuTitle) { ui.errors.fuTitle = 'Vui lòng nhập nội dung nhắc việc.'; return C.render(); }
      db.followUps.unshift({
        id: Date.now(),
        contactId: Number(document.getElementById('f-fu-contact').value),
        title: fuTitle,
        due: (document.getElementById('f-fu-due').value || '').trim() || 'Hôm nay',
        bucket: 'today',
        ownerId: Number(document.getElementById('f-fu-owner').value),
        done: false,
      });
      C.toast('Đã thêm nhắc gọi lại');
    } else if (ui.sheet === 'member') {
      var mName = (document.getElementById('f-m-name').value || '').trim();
      var mUser = (document.getElementById('f-m-user').value || '').trim().toLowerCase();
      if (!mName) ui.errors.mName = 'Vui lòng nhập họ tên nhân viên.';
      if (!mUser || !/^[a-z0-9]{3,30}$/.test(mUser)) ui.errors.mUser = 'Tên đăng nhập gồm 3–30 ký tự chữ thường hoặc số.';
      if (Object.keys(ui.errors).length) return C.render();
      var initials = mName.split(/\s+/).slice(-2).map(function (w) { return w[0] ? w[0].toUpperCase() : ''; }).join('') || 'NV';
      db.members.push({ id: Date.now(), name: mName, username: mUser, initials: initials, role: document.getElementById('f-m-role').value, title: 'Thành viên mới', active: true });
      C.toast('Đã tạo tài khoản nhân viên');
    } else if (ui.sheet === 'label') {
      var lName = (document.getElementById('f-l-name').value || '').trim();
      if (!lName) { ui.errors.lName = 'Vui lòng nhập tên nhãn.'; return C.render(); }
      if (ui.sheetEditId) {
        var lb = C.labelOf(ui.sheetEditId);
        if (lb) { lb.name = lName; lb.color = ui.selectedLabelColor; }
        C.toast('Đã cập nhật nhãn');
      } else {
        db.labels.push({ id: Date.now(), name: lName, color: ui.selectedLabelColor });
        C.toast('Đã thêm nhãn mới');
      }
    }

    ui.sheet = null;
    ui.sheetEditId = null;
    C.save();
    C.render();
  }

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      if (C.ui.sheet) { C.ui.sheet = null; C.ui.sheetEditId = null; C.ui.errors = {}; C.render(); }
      else if (C.ui.mobileMenu) { C.ui.mobileMenu = false; C.render(); }
    }
  });

  window.addEventListener('hashchange', function () {
    var r = (window.location.hash && window.location.hash.slice(1)) || '/deals';
    if (r !== C.ui.route) { C.ui.route = r; C.render(); }
  });

  document.addEventListener('dragstart', function (e) {
    var card = e.target.closest('[data-deal-id]');
    if (card && card.getAttribute('draggable') === 'true') C.ui.dragDealId = Number(card.dataset.dealId);
  });
  document.addEventListener('dragover', function (e) {
    var col = e.target.closest('.kanban-col');
    if (col && C.ui.dragDealId) { e.preventDefault(); col.classList.add('drag-over'); }
  });
  document.addEventListener('dragleave', function (e) {
    var col = e.target.closest('.kanban-col');
    if (col) col.classList.remove('drag-over');
  });
  document.addEventListener('drop', function (e) {
    var col = e.target.closest('.kanban-col');
    if (col && C.ui.dragDealId) {
      e.preventDefault();
      col.classList.remove('drag-over');
      var d = C.S.db.deals.find(function (x) { return x.id === C.ui.dragDealId; });
      var stId = Number(col.dataset.stage);
      C.ui.dragDealId = null;
      if (d && d.stageId !== stId) {
        d.stageId = stId;
        C.save();
        C.toast('Đã chuyển sang "' + C.stageOf(stId).name + '"');
        C.render();
      }
    }
  });

  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-nav],[data-act],[data-open-contact],[data-open-deal],[data-cview],[data-cpage],[data-futab],[data-scope],[data-dev],[data-del-note],[data-edit-note],[data-save-note],[data-cancel-note],[data-del-dcomment],[data-edit-dcomment],[data-save-dcomment],[data-cancel-dcomment],[data-move-stage],[data-del-stage],[data-del-label],[data-pick-color]');
    if (!t) return;
    var db = C.S.db;
    var ui = C.ui;

    if (t.dataset.nav) return C.nav(t.dataset.nav);
    if (t.dataset.openContact) return C.nav('/contacts/1', { selectedContactId: Number(t.dataset.openContact) });
    if (t.dataset.openDeal) return C.nav('/deals/1', { selectedDealId: Number(t.dataset.openDeal) });
    if (t.dataset.cview) { ui.contactView = t.dataset.cview; return C.render(); }
    if (t.dataset.cpage) { ui.contactPage = Number(t.dataset.cpage); return C.render(); }
    if (t.dataset.futab) { ui.fuTab = t.dataset.futab; return C.render(); }
    if (t.dataset.scope) { ui.overviewScope = t.dataset.scope; return C.render(); }
    if (t.dataset.dev) { ui.device = t.dataset.dev; return C.render(); }
    if (t.dataset.pickColor) { ui.selectedLabelColor = t.dataset.pickColor; return C.render(); }

    if (t.dataset.editNote) { ui.editingNoteId = Number(t.dataset.editNote); return C.render(); }
    if (t.dataset.cancelNote !== undefined) { ui.editingNoteId = null; return C.render(); }
    if (t.dataset.saveNote) {
      var n = db.notes.find(function (x) { return x.id === Number(t.dataset.saveNote); });
      var nv = (document.getElementById('edit-note-input').value || '').trim();
      if (n && nv) { n.text = nv; ui.editingNoteId = null; C.save(); C.toast('Đã cập nhật ghi chú'); C.render(); }
      return;
    }
    if (t.dataset.delNote) {
      db.notes = db.notes.filter(function (x) { return x.id !== Number(t.dataset.delNote); });
      C.save(); C.toast('Đã xoá ghi chú'); return C.render();
    }

    if (t.dataset.editDcomment) { ui.editingDealCommentId = Number(t.dataset.editDcomment); return C.render(); }
    if (t.dataset.cancelDcomment !== undefined) { ui.editingDealCommentId = null; return C.render(); }
    if (t.dataset.saveDcomment) {
      var cm = db.dealComments.find(function (x) { return x.id === Number(t.dataset.saveDcomment); });
      var cv = (document.getElementById('edit-dcomment-input').value || '').trim();
      if (cm && cv) { cm.text = cv; ui.editingDealCommentId = null; C.save(); C.toast('Đã cập nhật bình luận'); C.render(); }
      return;
    }
    if (t.dataset.delDcomment) {
      db.dealComments = db.dealComments.filter(function (x) { return x.id !== Number(t.dataset.delDcomment); });
      C.save(); C.toast('Đã xoá bình luận'); return C.render();
    }

    if (t.dataset.moveStage) {
      var sid = Number(t.dataset.moveStage);
      var dir = Number(t.dataset.dir);
      var open = db.stages.filter(function (s) { return s.type === 'open'; });
      var i = open.findIndex(function (s) { return s.id === sid; });
      var j = i + dir;
      if (i >= 0 && j >= 0 && j < open.length) {
        var idxA = db.stages.indexOf(open[i]);
        var idxB = db.stages.indexOf(open[j]);
        var tmp = db.stages[idxA]; db.stages[idxA] = db.stages[idxB]; db.stages[idxB] = tmp;
        C.save(); C.toast('Đã đổi thứ tự giai đoạn'); C.render();
      }
      return;
    }
    if (t.dataset.delStage) {
      var dsid = Number(t.dataset.delStage);
      if (db.deals.some(function (d) { return d.stageId === dsid; })) return C.toast('Không thể xoá vì giai đoạn vẫn còn cơ hội');
      db.stages = db.stages.filter(function (s) { return s.id !== dsid; });
      C.save(); C.toast('Đã xoá giai đoạn'); return C.render();
    }
    if (t.dataset.delLabel) {
      var lid = Number(t.dataset.delLabel);
      db.labels = db.labels.filter(function (l) { return l.id !== lid; });
      db.contacts.forEach(function (c) { c.labels = c.labels.filter(function (x) { return x !== lid; }); });
      C.save(); C.toast('Đã xoá nhãn và gỡ khỏi mọi khách hàng'); return C.render();
    }

    var act = t.dataset.act;
    if (act === 'toggle-mode') { C.S.mode = C.S.mode === 'light' ? 'dark' : 'light'; C.save(); return C.render(); }
    if (act === 'reset-demo') { C.reset(); C.toast('Đã khôi phục dữ liệu mẫu'); return C.render(); }
    if (act === 'toggle-mobile-menu') { ui.mobileMenu = !ui.mobileMenu; return C.render(); }
    if (act === 'toggle-settings-menu') { ui.settingsOpen = !ui.settingsOpen; return C.render(); }
    if (act === 'logout') { C.toast('Đã đăng xuất'); return C.nav('/sign-in'); }
    if (act === 'toggle-mine') { ui.onlyMine = !ui.onlyMine; return C.render(); }
    if (act === 'reset-state') { ui.uiState = 'normal'; return C.render(); }
    if (act === 'open-sheet') {
      ui.sheet = t.dataset.sheet;
      ui.sheetEditId = t.dataset.editId ? Number(t.dataset.editId) : null;
      ui.errors = {};
      if (ui.sheet === 'label' && ui.sheetEditId) ui.selectedLabelColor = (C.labelOf(ui.sheetEditId) || {}).color || 'teal';
      return C.render();
    }
    if (act === 'open-sheet-default') { ui.uiState = 'normal'; ui.sheet = 'deal'; ui.sheetEditId = null; ui.errors = {}; return C.render(); }
    if (act === 'close-sheet') { ui.sheet = null; ui.sheetEditId = null; ui.errors = {}; return C.render(); }
    if (act === 'save-sheet') return saveSheet();
    if (act === 'add-stage') {
      var openList = db.stages.filter(function (s) { return s.type === 'open'; });
      if (openList.length >= 10) return C.toast('Tối đa 10 giai đoạn mở');
      var wonIdx = db.stages.findIndex(function (s) { return s.type === 'won'; });
      db.stages.splice(wonIdx, 0, { id: Date.now(), name: 'Giai đoạn ' + (openList.length + 1), type: 'open', order: openList.length + 1 });
      C.save(); C.toast('Đã thêm giai đoạn mới'); return C.render();
    }
    if (act === 'save-account') {
      var an = (document.getElementById('acc-name').value || '').trim();
      var au = (document.getElementById('acc-user').value || '').trim().toLowerCase();
      ui.errors = {};
      if (!an) ui.errors.accName = 'Vui lòng nhập tên hiển thị.';
      if (!au || !/^[a-z0-9]{3,30}$/.test(au)) ui.errors.accUser = 'Tên đăng nhập gồm 3–30 ký tự chữ thường hoặc số.';
      if (Object.keys(ui.errors).length) return C.render();
      C.me().name = an; C.me().username = au;
      C.save(); C.toast('Đã lưu hồ sơ cá nhân'); return C.render();
    }
    if (act === 'auth-submit') {
      var u = (document.getElementById('auth-user').value || '').trim();
      var p = (document.getElementById('auth-pass').value || '').trim();
      ui.errors = {};
      if (!u) ui.errors.user = 'Vui lòng nhập tên đăng nhập.';
      if (!p) ui.errors.pass = 'Vui lòng nhập mật khẩu.';
      if (Object.keys(ui.errors).length) return C.render();
      C.toast('Đăng nhập thành công'); return C.nav('/deals');
    }
    if (act === 'confirm-delete-deal') { ui.sheet = 'confirm-delete-deal'; ui.sheetEditId = Number(t.dataset.did); return C.render(); }
    if (act === 'do-delete-deal') {
      var did = Number(t.dataset.did);
      db.deals = db.deals.filter(function (d) { return d.id !== did; });
      db.dealComments = db.dealComments.filter(function (cm) { return cm.dealId !== did; });
      ui.sheet = null; ui.sheetEditId = null;
      C.save(); C.toast('Đã xoá cơ hội'); return C.nav('/deals');
    }
    if (act === 'confirm-delete-contact') {
      var cid = Number(t.dataset.cid);
      if (db.deals.some(function (d) { return d.contactId === cid && C.openStageIds().indexOf(d.stageId) !== -1; })) {
        return C.toast('409: Không thể xoá vì khách hàng vẫn còn cơ hội đang mở');
      }
      ui.sheet = 'confirm-delete-contact'; ui.sheetEditId = cid; return C.render();
    }
    if (act === 'do-delete-contact') {
      var dcid = Number(t.dataset.cid);
      db.contacts = db.contacts.filter(function (c) { return c.id !== dcid; });
      db.notes = db.notes.filter(function (n) { return n.contactId !== dcid; });
      db.followUps = db.followUps.filter(function (f) { return f.contactId !== dcid; });
      ui.sheet = null; ui.sheetEditId = null;
      C.save(); C.toast('Đã xoá khách hàng cùng ghi chú và nhắc việc'); return C.nav('/contacts');
    }
    if (act === 'add-deal-comment') {
      var dcinp = document.getElementById('deal-comment-text');
      if (dcinp && dcinp.value.trim()) {
        db.dealComments.unshift({ id: Date.now(), dealId: Number(t.dataset.did), authorId: C.me().id, time: 'Vừa xong', text: dcinp.value.trim() });
        C.save(); C.toast('Đã thêm ghi chú cơ hội'); C.render();
      }
      return;
    }
    if (act === 'add-note') {
      var inp = document.getElementById('note-text');
      var typ = document.getElementById('note-type');
      if (inp && inp.value.trim()) {
        db.notes.unshift({ id: Date.now(), contactId: Number(t.dataset.cid), type: typ.value, authorId: C.me().id, time: 'Vừa xong', text: inp.value.trim() });
        C.save(); C.toast('Đã thêm ghi chú chăm sóc'); C.render();
      }
      return;
    }
    if (act === 'toast') C.toast(t.dataset.msg || 'Đã thực hiện');
  });

  document.addEventListener('change', function (e) {
    var db = C.S.db;
    var ui = C.ui;
    if (e.target.id === 'sk-route') return C.nav(e.target.value);
    if (e.target.id === 'sk-role') { C.S.currentUserId = Number(e.target.value); ui.fuOwnerFilter = String(C.S.currentUserId); C.save(); C.toast('Đang xem dưới quyền: ' + C.ROLE_LABEL[C.me().role]); return C.render(); }
    if (e.target.id === 'sk-state') { ui.uiState = e.target.value; return C.render(); }
    if (e.target.dataset.act === 'filter-deal-owner') { ui.dealOwnerFilter = e.target.value; return C.render(); }
    if (e.target.dataset.act === 'filter-ctype') { ui.contactTypeFilter = e.target.value; ui.contactPage = 1; return C.render(); }
    if (e.target.dataset.act === 'filter-label') { ui.contactLabelFilter = e.target.value; ui.contactPage = 1; return C.render(); }
    if (e.target.dataset.act === 'filter-cowner') { ui.contactOwnerFilter = e.target.value; ui.contactPage = 1; return C.render(); }
    if (e.target.dataset.act === 'filter-fu-owner') { ui.fuOwnerFilter = e.target.value; return C.render(); }
    if (e.target.dataset.renameStage) {
      var st = C.stageOf(Number(e.target.dataset.renameStage));
      if (st && e.target.value.trim()) { st.name = e.target.value.trim(); C.save(); C.toast('Đã đổi tên giai đoạn'); }
    }
    if (e.target.dataset.changeRole) {
      var m = C.memberOf(Number(e.target.dataset.changeRole));
      if (m) { m.role = e.target.value; C.save(); C.toast('Đã đổi vai trò của ' + m.name); C.render(); }
    }
    if (e.target.dataset.moveDeal) {
      var d = db.deals.find(function (x) { return x.id === Number(e.target.dataset.moveDeal); });
      if (d) { d.stageId = Number(e.target.value); C.save(); C.toast('Đã chuyển sang "' + C.stageOf(d.stageId).name + '"'); C.render(); }
    }
    if (e.target.dataset.toggleFu) {
      var f = db.followUps.find(function (x) { return x.id === Number(e.target.dataset.toggleFu); });
      if (f) { f.done = e.target.checked; f.bucket = f.done ? 'done' : 'today'; C.save(); C.toast(f.done ? 'Đã hoàn thành nhắc việc' : 'Đã mở lại nhắc việc'); C.render(); }
    }
  });

  document.addEventListener('input', function (e) {
    if (e.target.dataset.act === 'search-input') {
      C.ui.search = e.target.value;
      C.ui.contactPage = 1;
      C.render();
      var inp = document.querySelector('[data-act="search-input"]');
      if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
    }
  });

  C.render();
})();
