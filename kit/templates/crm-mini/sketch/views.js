(function () {
  var C = window.CRM;

  function renderStatePlaceholder(title, isOverview) {
    var st = C.ui.uiState;
    if (st === 'loading') {
      return '<div class="card panel-pad"><div class="skeleton" style="width:40%;margin-bottom:12px"></div><div class="skeleton" style="margin-bottom:8px"></div><div class="skeleton" style="width:82%"></div></div>';
    }
    if (st === 'error') {
      return '<div class="error-banner"><span>Không thể tải ' + C.esc(title) + '. Vui lòng kiểm tra kết nối và thử lại.</span><button class="btn btn-sm" data-act="reset-state">Thử lại</button></div>';
    }
    if (st === 'empty') {
      if (isOverview) {
        return '<div class="card state-box"><strong>Nhóm chưa có dữ liệu bán hàng</strong><span class="text-muted">Bắt đầu bằng cách thêm khách hàng đầu tiên hoặc tạo cơ hội bán hàng.</span><div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center"><button class="btn" data-act="open-sheet" data-sheet="contact">' + C.ico('plus', 'ico-sm') + ' Thêm khách</button><button class="btn btn-primary" data-act="open-sheet" data-sheet="deal">' + C.ico('plus', 'ico-sm') + ' Thêm cơ hội đầu tiên</button></div></div>';
      }
      return '<div class="card state-box"><strong>Chưa có dữ liệu ' + C.esc(title) + '</strong><span class="text-muted">Bắt đầu bằng cách tạo mục đầu tiên cho nhóm của bạn.</span><button class="btn btn-primary" data-act="open-sheet-default">' + C.ico('plus', 'ico-sm') + ' Thêm mới</button></div>';
    }
    return '';
  }

  function fieldErr(key) {
    return C.ui.errors[key] ? '<div class="field-err">' + C.esc(C.ui.errors[key]) + '</div>' : '';
  }

  function renderAuth(isSignUp) {
    return (
      '<div class="auth-split">' +
        '<div class="auth-brand">' +
          '<div style="display:flex;align-items:center;gap:12px;font-weight:700;font-size:18px"><span class="brand-mark" style="background:rgba(255,255,255,0.2)">C</span> CRM mini</div>' +
          '<h1>Chăm sóc khách hàng &amp; theo dõi cơ hội bán hàng gọn nhẹ</h1>' +
          '<ul class="auth-points">' +
            '<li>Bảng kanban cơ hội trực quan, tự tính tổng giá trị từng giai đoạn</li>' +
            '<li>Hồ sơ khách 2 cột: ghi chú cuộc gọi, lịch hẹn và cơ hội liên quan</li>' +
            '<li>Nhắc gọi lại theo ngày, cảnh báo việc quá hạn ngay trên thanh bên</li>' +
          '</ul>' +
        '</div>' +
        '<div class="auth-form-wrap"><div class="card auth-card">' +
          '<h2 style="margin:0 0 4px">' + (isSignUp ? 'Tạo tài khoản mới' : 'Đăng nhập CRM mini') + '</h2>' +
          '<p class="text-muted" style="margin:0 0 16px">' + (isSignUp ? 'Khởi tạo nhóm bán hàng của bạn trong 30 giây.' : 'Dùng tài khoản thử demo / demo123 để trải nghiệm nhanh.') + '</p>' +
          (C.ui.uiState === 'error' ? '<div class="error-banner"><span>Tên đăng nhập hoặc mật khẩu chưa đúng.</span></div>' : '') +
          (isSignUp ? '<div class="field"><label>Tên hiển thị</label><input class="input" id="auth-dname" value="Nguyễn Minh Quân">' + fieldErr('dname') + '</div>' : '') +
          '<div class="field"><label>Tên đăng nhập</label><input class="input" id="auth-user" value="demo">' + fieldErr('user') + '</div>' +
          '<div class="field"><label>Mật khẩu</label><input class="input" id="auth-pass" type="password" value="demo123">' + fieldErr('pass') + '</div>' +
          '<button class="btn btn-primary" style="width:100%" data-act="auth-submit">' + (C.ui.uiState === 'sending' ? 'Đang xử lý...' : (isSignUp ? 'Đăng ký &amp; vào nhóm' : 'Đăng nhập')) + '</button>' +
          '<div style="margin-top:16px;text-align:center;font-size:13px">' +
            (isSignUp ? 'Đã có tài khoản? <button style="color:var(--color-primary);font-weight:600" data-nav="/sign-in">Đăng nhập</button>' : 'Chưa có tài khoản? <button style="color:var(--color-primary);font-weight:600" data-nav="/sign-up">Đăng ký ngay</button>') +
          '</div>' +
        '</div></div>' +
      '</div>'
    );
  }

  function renderDeals() {
    var ph = renderStatePlaceholder('cơ hội bán hàng');
    if (ph && C.ui.uiState !== 'sending') return ph;
    var db = C.S.db;
    var me = C.me();
    var q = C.norm(C.ui.search.trim());
    var list = db.deals.filter(function (d) {
      if (C.ui.onlyMine && d.ownerId !== me.id) return false;
      if (C.ui.dealOwnerFilter && String(d.ownerId) !== String(C.ui.dealOwnerFilter)) return false;
      if (q) {
        var c = C.contactOf(d.contactId);
        if (C.norm(d.title).indexOf(q) === -1 && C.norm(c && c.name).indexOf(q) === -1 && C.norm(c && c.company).indexOf(q) === -1) return false;
      }
      return true;
    });
    return (
      '<div class="toolbar">' +
        '<div class="toolbar-left">' +
          '<div class="input-wrap search-box">' + C.ico('search', 'ico-sm') + '<input class="input" placeholder="Tìm cơ hội, khách hàng..." value="' + C.esc(C.ui.search) + '" data-act="search-input"></div>' +
          '<button class="btn ' + (C.ui.onlyMine ? 'btn-primary' : '') + '" data-act="toggle-mine">Của tôi</button>' +
          '<select class="select" style="width:auto" data-act="filter-deal-owner" aria-label="Lọc theo người phụ trách">' +
            '<option value="">Tất cả phụ trách</option>' +
            db.members.map(function (m) { return '<option value="' + m.id + '" ' + (String(m.id) === String(C.ui.dealOwnerFilter) ? 'selected' : '') + '>' + C.esc(m.name) + '</option>'; }).join('') +
          '</select>' +
        '</div>' +
        '<button class="btn btn-primary" data-act="open-sheet" data-sheet="deal">' + C.ico('plus', 'ico-sm') + ' ' + (C.ui.uiState === 'sending' ? 'Đang lưu...' : 'Thêm cơ hội') + '</button>' +
      '</div>' +
      '<div class="kanban">' +
        db.stages.map(function (st) {
          var cards = list.filter(function (d) { return d.stageId === st.id; });
          var total = cards.reduce(function (s, d) { return s + d.value; }, 0);
          var badgeCls = st.type === 'won' ? 'chip-green' : st.type === 'lost' ? 'chip-gray' : 'chip-teal';
          return (
            '<div class="kanban-col" data-stage="' + st.id + '">' +
              '<div class="kanban-head">' +
                '<div class="kanban-title"><span class="chip ' + badgeCls + '">' + C.esc(st.name) + '</span><span class="kanban-count tabular">' + cards.length + '</span></div>' +
                '<span class="kanban-sum tabular">' + C.vnd(total) + '</span>' +
              '</div>' +
              '<div class="kanban-cards">' +
                cards.map(function (d) {
                  var c = C.contactOf(d.contactId);
                  var m = C.memberOf(d.ownerId);
                  var canMove = C.canEditOwned(d.ownerId);
                  return (
                    '<div class="deal-card" draggable="' + (canMove ? 'true' : 'false') + '" data-deal-id="' + d.id + '">' +
                      '<button class="deal-title" data-open-deal="' + d.id + '">' + C.esc(d.title) + '</button>' +
                      '<div class="deal-company">' + C.ico('building', 'ico-sm') + ' ' + C.esc(c ? c.name + ' · ' + c.company : 'Khách lẻ') + '</div>' +
                      '<div style="display:flex;flex-wrap:wrap;gap:4px">' +
                        (c ? c.labels : []).map(function (lid) { var lb = C.labelOf(lid); return lb ? '<span class="chip chip-' + lb.color + '">' + C.esc(lb.name) + '</span>' : ''; }).join('') +
                      '</div>' +
                      '<div class="deal-meta"><span class="deal-value tabular">' + C.vnd(d.value) + '</span><span class="avatar" title="' + C.esc(m.name) + '">' + C.esc(m.initials) + '</span></div>' +
                      '<div class="deal-foot">' +
                        '<span>' + C.ico('calendar', 'ico-sm') + ' ' + C.esc(d.closeDate || 'Chưa hẹn') + '</span>' +
                        '<select class="select" style="width:auto;height:28px;font-size:11px;padding:0 8px" data-move-deal="' + d.id + '" ' + (canMove ? '' : 'disabled') + ' aria-label="Đổi giai đoạn">' +
                          db.stages.map(function (s2) { return '<option value="' + s2.id + '" ' + (s2.id === d.stageId ? 'selected' : '') + '>' + C.esc(s2.name) + '</option>'; }).join('') +
                        '</select>' +
                      '</div>' +
                    '</div>'
                  );
                }).join('') +
              '</div>' +
            '</div>'
          );
        }).join('') +
      '</div>'
    );
  }

  function renderDealDetail() {
    var db = C.S.db;
    var d = db.deals.find(function (x) { return x.id === C.ui.selectedDealId; }) || db.deals[0];
    if (!d) return '<div class="card state-box"><strong>Chưa có cơ hội nào</strong><button class="btn btn-primary" data-nav="/deals">Về bảng Cơ hội</button></div>';
    var c = C.contactOf(d.contactId);
    var st = C.stageOf(d.stageId);
    var m = C.memberOf(d.ownerId);
    var me = C.me();
    var canEdit = C.canEditOwned(d.ownerId);
    var comments = db.dealComments.filter(function (cm) { return cm.dealId === d.id; });
    var notes = db.notes.filter(function (n) { return n.contactId === c.id; });
    var fus = db.followUps.filter(function (f) { return f.contactId === c.id; });
    return (
      '<div class="toolbar">' +
        '<div class="toolbar-left">' +
          '<button class="btn btn-sm" data-nav="/deals">' + C.ico('back', 'ico-sm') + ' Quay lại Cơ hội</button>' +
          '<select class="select" style="width:auto" data-move-deal="' + d.id + '" ' + (canEdit ? '' : 'disabled') + ' aria-label="Giai đoạn cơ hội">' +
            db.stages.map(function (s2) { return '<option value="' + s2.id + '" ' + (s2.id === d.stageId ? 'selected' : '') + '>' + C.esc(s2.name) + '</option>'; }).join('') +
          '</select>' +
        '</div>' +
        (canEdit ? '<div class="toolbar-left"><button class="btn" data-act="open-sheet" data-sheet="deal" data-edit-id="' + d.id + '">' + C.ico('edit', 'ico-sm') + ' Sửa cơ hội</button><button class="btn btn-danger" data-act="confirm-delete-deal" data-did="' + d.id + '">' + C.ico('trash', 'ico-sm') + ' Xoá</button></div>' : '') +
      '</div>' +
      '<div class="two-col">' +
        '<div style="display:flex;flex-direction:column;gap:12px">' +
          '<div class="card panel-pad">' +
            '<h2 style="margin:0 0 4px">' + C.esc(d.title) + '</h2>' +
            '<p class="text-muted" style="margin:0 0 16px">Khách hàng: <button style="color:var(--color-primary);font-weight:600" data-open-contact="' + c.id + '">' + C.esc(c.name) + ' (' + C.esc(c.company) + ')</button></p>' +
            '<div style="display:flex;gap:20px;flex-wrap:wrap;padding:12px;background:var(--color-panel);border-radius:var(--radius-ui);margin-bottom:12px">' +
              '<div><div class="text-muted" style="font-size:12px">Giá trị</div><strong class="tabular" style="font-size:18px">' + C.vnd(d.value) + '</strong></div>' +
              '<div><div class="text-muted" style="font-size:12px">Giai đoạn</div><strong>' + C.esc(st.name) + '</strong></div>' +
              '<div><div class="text-muted" style="font-size:12px">Dự kiến chốt</div><strong>' + C.esc(d.closeDate || 'Chưa hẹn') + '</strong></div>' +
              '<div><div class="text-muted" style="font-size:12px">Phụ trách</div><strong>' + C.esc(m.name) + '</strong></div>' +
            '</div>' +
            (d.note ? '<div style="font-size:13px;padding:8px 12px;border-left:3px solid var(--color-primary);background:var(--color-panel);border-radius:4px"><strong>Ghi chú cơ hội:</strong> ' + C.esc(d.note) + '</div>' : '') +
          '</div>' +
          '<div class="card panel-pad">' +
            '<h3 style="margin:0 0 12px;font-size:15px">Ghi chú &amp; bình luận cơ hội (' + comments.length + ')</h3>' +
            '<div style="display:flex;gap:8px;margin-bottom:8px"><input class="input" id="deal-comment-text" placeholder="Thêm ghi chú hoặc bình luận cho cơ hội này..."><button class="btn btn-primary" data-act="add-deal-comment" data-did="' + d.id + '">Gửi</button></div>' +
            '<div class="timeline">' +
              (comments.map(function (cm) {
                var canCm = C.isManager() || cm.authorId === me.id;
                return '<div class="timeline-item"><div class="timeline-head"><span><strong>' + C.esc(C.memberOf(cm.authorId).name) + '</strong></span><span style="display:flex;align-items:center;gap:8px"><span>' + C.esc(cm.time) + '</span>' + (canCm ? '<button class="text-muted" data-edit-dcomment="' + cm.id + '">Sửa</button><button class="text-danger" data-del-dcomment="' + cm.id + '">Xoá</button>' : '') + '</span></div>' +
                  (C.ui.editingDealCommentId === cm.id ? '<div style="display:flex;gap:8px;margin-top:4px"><input class="input" id="edit-dcomment-input" value="' + C.esc(cm.text) + '"><button class="btn btn-sm btn-primary" data-save-dcomment="' + cm.id + '">Lưu</button><button class="btn btn-sm" data-cancel-dcomment>Huỷ</button></div>' : '<div>' + C.esc(cm.text) + '</div>') +
                '</div>';
              }).join('') || '<p class="text-muted">Chưa có bình luận nào cho cơ hội này.</p>') +
            '</div>' +
          '</div>' +
          '<div class="card panel-pad"><h3 style="margin:0 0 8px;font-size:15px">Lịch sử chăm sóc của khách</h3><div class="timeline">' +
            (notes.map(function (n) { return '<div class="timeline-item"><div class="timeline-head"><span><strong>' + C.esc(n.type) + '</strong> · ' + C.esc(C.memberOf(n.authorId).name) + '</span><span>' + C.esc(n.time) + '</span></div><div>' + C.esc(n.text) + '</div></div>'; }).join('') || '<p class="text-muted">Chưa có ghi chú.</p>') +
          '</div></div>' +
        '</div>' +
        '<div class="card panel-pad">' +
          '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px"><h3 style="margin:0;font-size:15px">Nhắc gọi lại</h3><button class="btn btn-sm btn-primary" data-act="open-sheet" data-sheet="followup">' + C.ico('plus', 'ico-sm') + ' Thêm nhắc</button></div>' +
          (fus.map(function (f) { return '<div class="fu-row" style="padding:8px 0"><div class="fu-left"><input type="checkbox" class="fu-check" ' + (f.done ? 'checked' : '') + ' data-toggle-fu="' + f.id + '"><div><div style="font-weight:600">' + C.esc(f.title) + '</div><div class="text-muted" style="font-size:12px">' + C.esc(f.due) + '</div></div></div></div>'; }).join('') || '<p class="text-muted">Không có nhắc việc.</p>') +
        '</div>' +
      '</div>'
    );
  }

  function renderContacts() {
    var ph = renderStatePlaceholder('khách hàng');
    if (ph && C.ui.uiState !== 'sending') return ph;
    var db = C.S.db;
    var q = C.norm(C.ui.search.trim());
    var filtered = db.contacts.filter(function (c) {
      if (C.ui.contactTypeFilter && c.type !== C.ui.contactTypeFilter) return false;
      if (C.ui.contactLabelFilter && c.labels.indexOf(Number(C.ui.contactLabelFilter)) === -1) return false;
      if (C.ui.contactOwnerFilter && String(c.ownerId) !== String(C.ui.contactOwnerFilter)) return false;
      if (q && C.norm(c.name).indexOf(q) === -1 && C.norm(c.company).indexOf(q) === -1 && C.norm(c.phone).indexOf(q) === -1 && C.norm(c.email).indexOf(q) === -1) return false;
      return true;
    });
    var totalPages = Math.max(1, Math.ceil(filtered.length / C.ui.contactPageSize));
    if (C.ui.contactPage > totalPages) C.ui.contactPage = totalPages;
    var start = (C.ui.contactPage - 1) * C.ui.contactPageSize;
    var list = filtered.slice(start, start + C.ui.contactPageSize);
    return (
      '<div class="toolbar">' +
        '<div class="toolbar-left">' +
          '<div class="input-wrap search-box">' + C.ico('search', 'ico-sm') + '<input class="input" placeholder="Tìm tên, SĐT, email, công ty..." value="' + C.esc(C.ui.search) + '" data-act="search-input"></div>' +
          '<select class="select" style="width:auto" data-act="filter-ctype" aria-label="Lọc theo loại"><option value="">Tất cả loại</option><option value="company" ' + (C.ui.contactTypeFilter === 'company' ? 'selected' : '') + '>Doanh nghiệp</option><option value="person" ' + (C.ui.contactTypeFilter === 'person' ? 'selected' : '') + '>Cá nhân</option></select>' +
          '<select class="select" style="width:auto" data-act="filter-label" aria-label="Lọc theo nhãn"><option value="">Tất cả nhãn</option>' + db.labels.map(function (l) { return '<option value="' + l.id + '" ' + (String(l.id) === String(C.ui.contactLabelFilter) ? 'selected' : '') + '>' + C.esc(l.name) + '</option>'; }).join('') + '</select>' +
          '<select class="select" style="width:auto" data-act="filter-cowner" aria-label="Lọc theo người phụ trách"><option value="">Tất cả phụ trách</option>' + db.members.map(function (m) { return '<option value="' + m.id + '" ' + (String(m.id) === String(C.ui.contactOwnerFilter) ? 'selected' : '') + '>' + C.esc(m.name) + '</option>'; }).join('') + '</select>' +
          '<div class="tabs"><button class="tab-btn ' + (C.ui.contactView === 'table' ? 'active' : '') + '" data-cview="table">' + C.ico('table', 'ico-sm') + ' Bảng</button><button class="tab-btn ' + (C.ui.contactView === 'grid' ? 'active' : '') + '" data-cview="grid">' + C.ico('grid', 'ico-sm') + ' Lưới</button></div>' +
        '</div>' +
        '<button class="btn btn-primary" data-act="open-sheet" data-sheet="contact">' + C.ico('plus', 'ico-sm') + ' Thêm khách</button>' +
      '</div>' +
      (C.ui.contactView === 'table'
        ? '<div class="card table-wrap"><table class="tbl"><thead><tr><th>Khách hàng</th><th>Công ty</th><th>Điện thoại</th><th>Nhãn</th><th>Phụ trách</th><th class="num">Cơ hội</th></tr></thead><tbody>' +
            list.map(function (c) {
              var m = C.memberOf(c.ownerId);
              var dc = db.deals.filter(function (d) { return d.contactId === c.id; }).length;
              return '<tr><td><button style="font-weight:600;color:var(--color-primary);text-align:left" data-open-contact="' + c.id + '">' + C.esc(c.name) + '</button></td><td>' + C.esc(c.company) + '</td><td class="tabular">' + C.esc(c.phone) + '</td><td><div style="display:flex;gap:4px;flex-wrap:wrap">' + c.labels.map(function (lid) { var lb = C.labelOf(lid); return lb ? '<span class="chip chip-' + lb.color + '">' + C.esc(lb.name) + '</span>' : ''; }).join('') + '</div></td><td>' + C.esc(m.name) + (c.ownerLeft ? ' <span class="chip chip-orange">Đã rời nhóm</span>' : '') + '</td><td class="num">' + dc + '</td></tr>';
            }).join('') +
          '</tbody></table></div>'
        : '<div class="contact-grid">' +
            list.map(function (c) {
              var m = C.memberOf(c.ownerId);
              var dc = db.deals.filter(function (d) { return d.contactId === c.id; }).length;
              return '<div class="card contact-card"><div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px"><div><button style="font-weight:700;font-size:15px;color:var(--color-primary);text-align:left" data-open-contact="' + c.id + '">' + C.esc(c.name) + '</button><div class="text-muted" style="font-size:12px">' + C.esc(c.company) + '</div></div><span class="avatar">' + C.esc(m.initials) + '</span></div><div class="tabular" style="font-size:13px;display:flex;align-items:center;gap:6px">' + C.ico('phone', 'ico-sm') + ' ' + C.esc(c.phone) + '</div><div style="display:flex;gap:4px;flex-wrap:wrap">' + c.labels.map(function (lid) { var lb = C.labelOf(lid); return lb ? '<span class="chip chip-' + lb.color + '">' + C.esc(lb.name) + '</span>' : ''; }).join('') + '</div><div style="font-size:12px;color:var(--color-muted);display:flex;justify-content:space-between"><span>Chăm sóc: ' + C.esc(c.lastCare) + '</span><span>' + dc + ' cơ hội</span></div></div>';
            }).join('') +
          '</div>') +
      '<div style="display:flex;align-items:center;justify-content:space-between;margin-top:12px;font-size:13px"><span class="text-muted">Hiển thị ' + list.length + ' / ' + filtered.length + ' khách hàng</span><div style="display:flex;align-items:center;gap:8px"><button class="btn btn-sm" data-cpage="' + Math.max(1, C.ui.contactPage - 1) + '" ' + (C.ui.contactPage <= 1 ? 'disabled' : '') + '>Trước</button><span class="tabular">Trang ' + C.ui.contactPage + ' / ' + totalPages + '</span><button class="btn btn-sm" data-cpage="' + Math.min(totalPages, C.ui.contactPage + 1) + '" ' + (C.ui.contactPage >= totalPages ? 'disabled' : '') + '>Sau</button></div></div>'
    );
  }

  function renderContactDetail() {
    var db = C.S.db;
    var c = db.contacts.find(function (x) { return x.id === C.ui.selectedContactId; }) || db.contacts[0];
    if (!c) return '<div class="card state-box"><strong>Không tìm thấy khách hàng</strong><button class="btn btn-primary" data-nav="/contacts">Về danh sách</button></div>';
    var m = C.memberOf(c.ownerId);
    var me = C.me();
    var canEdit = C.canEditOwned(c.ownerId);
    var notes = db.notes.filter(function (n) { return n.contactId === c.id; });
    var deals = db.deals.filter(function (d) { return d.contactId === c.id; });
    var fus = db.followUps.filter(function (f) { return f.contactId === c.id; });
    return (
      '<div class="toolbar">' +
        '<div class="toolbar-left"><button class="btn btn-sm" data-nav="/contacts">' + C.ico('back', 'ico-sm') + ' Danh sách khách</button><span class="chip chip-gray">' + (c.type === 'company' ? 'Doanh nghiệp' : 'Cá nhân') + '</span>' + (c.ownerLeft ? '<span class="chip chip-orange">Người phụ trách cũ đã rời nhóm</span>' : '') + '</div>' +
        (canEdit ? '<div class="toolbar-left"><button class="btn" data-act="open-sheet" data-sheet="contact" data-edit-id="' + c.id + '">' + C.ico('edit', 'ico-sm') + ' Sửa hồ sơ</button><button class="btn btn-danger" data-act="confirm-delete-contact" data-cid="' + c.id + '">' + C.ico('trash', 'ico-sm') + ' Xoá</button></div>' : '') +
      '</div>' +
      '<div class="two-col">' +
        '<div class="card panel-pad">' +
          '<h3 style="margin:0 0 12px;font-size:15px">Dòng thời gian chăm sóc</h3>' +
          '<div style="display:flex;gap:8px;margin-bottom:8px"><select class="select" id="note-type" style="width:110px"><option>Gọi</option><option>Gặp</option><option>Khác</option></select><input class="input" id="note-text" placeholder="Ghi chú nhanh cuộc gọi hoặc buổi gặp..."><button class="btn btn-primary" data-act="add-note" data-cid="' + c.id + '">Lưu</button></div>' +
          '<div class="timeline">' +
            (notes.map(function (n) {
              var canN = C.isManager() || n.authorId === me.id;
              return '<div class="timeline-item"><div class="timeline-head"><span><strong>' + C.esc(n.type) + '</strong> · ' + C.esc(C.memberOf(n.authorId).name) + '</span><span style="display:flex;align-items:center;gap:8px"><span>' + C.esc(n.time) + '</span>' + (canN ? '<button class="text-muted" data-edit-note="' + n.id + '">Sửa</button><button class="text-danger" data-del-note="' + n.id + '">Xoá</button>' : '') + '</span></div>' +
                (C.ui.editingNoteId === n.id ? '<div style="display:flex;gap:8px;margin-top:4px"><input class="input" id="edit-note-input" value="' + C.esc(n.text) + '"><button class="btn btn-sm btn-primary" data-save-note="' + n.id + '">Lưu</button><button class="btn btn-sm" data-cancel-note>Huỷ</button></div>' : '<div>' + C.esc(n.text) + '</div>') +
              '</div>';
            }).join('') || '<p class="text-muted">Chưa có ghi chú chăm sóc.</p>') +
          '</div>' +
        '</div>' +
        '<div style="display:flex;flex-direction:column;gap:12px">' +
          '<div class="card panel-pad"><h3 style="margin:0 0 12px;font-size:15px">' + C.esc(c.name) + '</h3><div style="display:flex;flex-direction:column;gap:8px;font-size:13px"><div><span class="text-muted">Công ty:</span> <strong>' + C.esc(c.company || '–') + '</strong></div><div><span class="text-muted">Điện thoại:</span> <span class="tabular">' + C.esc(c.phone || '–') + '</span></div><div><span class="text-muted">Email:</span> ' + C.esc(c.email || '–') + '</div><div><span class="text-muted">Phụ trách:</span> ' + C.esc(m.name) + '</div><div style="display:flex;gap:4px;flex-wrap:wrap;margin-top:4px">' + c.labels.map(function (lid) { var lb = C.labelOf(lid); return lb ? '<span class="chip chip-' + lb.color + '">' + C.esc(lb.name) + '</span>' : ''; }).join('') + '</div></div></div>' +
          '<div class="card panel-pad"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px"><h3 style="margin:0;font-size:15px">Cơ hội (' + deals.length + ')</h3><button class="btn btn-sm" data-act="open-sheet" data-sheet="deal">' + C.ico('plus', 'ico-sm') + ' Cơ hội</button></div>' +
            (deals.map(function (d) { return '<div style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid var(--color-line)"><button style="text-align:left;font-weight:600;color:var(--color-primary)" data-open-deal="' + d.id + '">' + C.esc(d.title) + '</button><span class="tabular" style="font-weight:700">' + C.vnd(d.value) + '</span></div>'; }).join('') || '<p class="text-muted">Chưa có cơ hội.</p>') +
          '</div>' +
          '<div class="card panel-pad"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px"><h3 style="margin:0;font-size:15px">Nhắc việc (' + fus.length + ')</h3><button class="btn btn-sm" data-act="open-sheet" data-sheet="followup">' + C.ico('plus', 'ico-sm') + ' Nhắc</button></div>' +
            (fus.map(function (f) { return '<div class="fu-row" style="padding:8px 0"><div class="fu-left"><input type="checkbox" class="fu-check" ' + (f.done ? 'checked' : '') + ' data-toggle-fu="' + f.id + '"><div><div style="font-weight:600">' + C.esc(f.title) + '</div><div class="text-muted" style="font-size:12px">' + C.esc(f.due) + '</div></div></div></div>'; }).join('') || '<p class="text-muted">Không có nhắc việc.</p>') +
          '</div>' +
        '</div>' +
      '</div>'
    );
  }

  function renderFollowUps() {
    var ph = renderStatePlaceholder('nhắc gọi lại');
    if (ph && C.ui.uiState !== 'sending') return ph;
    var db = C.S.db;
    var me = C.me();
    var tabs = [{ id: 'today', label: 'Hôm nay' }, { id: 'overdue', label: 'Quá hạn' }, { id: 'upcoming', label: 'Sắp tới' }, { id: 'done', label: 'Đã xong' }];
    var ownerVal = C.isManager() ? C.ui.fuOwnerFilter : String(me.id);
    var byOwner = db.followUps.filter(function (f) { return !ownerVal || String(f.ownerId) === String(ownerVal); });
    var items = byOwner.filter(function (f) { return f.bucket === C.ui.fuTab; });
    return (
      '<div class="toolbar"><div class="toolbar-left">' +
        '<div class="tabs">' + tabs.map(function (t) { var cnt = byOwner.filter(function (f) { return f.bucket === t.id; }).length; return '<button class="tab-btn ' + (C.ui.fuTab === t.id ? 'active' : '') + '" data-futab="' + t.id + '">' + C.esc(t.label) + ' (' + cnt + ')</button>'; }).join('') + '</div>' +
        (C.isManager() ? '<select class="select" style="width:auto" data-act="filter-fu-owner" aria-label="Lọc theo người được giao"><option value="' + me.id + '" ' + (String(C.ui.fuOwnerFilter) === String(me.id) ? 'selected' : '') + '>Việc của tôi</option><option value="" ' + (C.ui.fuOwnerFilter === '' ? 'selected' : '') + '>Cả nhóm</option>' + db.members.filter(function (m) { return m.id !== me.id; }).map(function (m) { return '<option value="' + m.id + '" ' + (String(m.id) === String(C.ui.fuOwnerFilter) ? 'selected' : '') + '>' + C.esc(m.name) + '</option>'; }).join('') + '</select>' : '') +
      '</div><button class="btn btn-primary" data-act="open-sheet" data-sheet="followup">' + C.ico('plus', 'ico-sm') + ' Thêm nhắc việc</button></div>' +
      '<div class="card">' +
        (items.map(function (f) {
          var c = C.contactOf(f.contactId);
          var m = C.memberOf(f.ownerId);
          return '<div class="fu-row"><div class="fu-left"><input type="checkbox" class="fu-check" ' + (f.done ? 'checked' : '') + ' data-toggle-fu="' + f.id + '"><div><div style="font-weight:600;' + (f.done ? 'text-decoration:line-through;color:var(--color-muted)' : '') + '">' + C.esc(f.title) + '</div><div style="font-size:12px;display:flex;gap:8px;flex-wrap:wrap;margin-top:4px"><button style="color:var(--color-primary);font-weight:600" data-open-contact="' + c.id + '">' + C.esc(c.name) + '</button><span class="' + (f.bucket === 'overdue' ? 'text-danger' : 'text-muted') + '">' + C.esc(f.due) + '</span></div></div></div><span class="avatar" title="' + C.esc(m.name) + '">' + C.esc(m.initials) + '</span></div>';
        }).join('') || '<div class="state-box"><span class="text-muted">Không có nhắc việc trong mục này.</span></div>') +
      '</div>'
    );
  }

  function renderOverview() {
    var ph = renderStatePlaceholder('tổng quan', true);
    if (ph && C.ui.uiState !== 'sending') return ph;
    var db = C.S.db;
    var me = C.me();
    var openStages = db.stages.filter(function (s) { return s.type === 'open'; });
    var openIds = openStages.map(function (s) { return s.id; });
    var wonStage = db.stages.find(function (s) { return s.type === 'won'; });
    var wonId = wonStage ? wonStage.id : -1;
    var scopeOk = function (d) { return C.ui.overviewScope === 'team' || d.ownerId === me.id; };
    var openDeals = db.deals.filter(function (d) { return openIds.indexOf(d.stageId) !== -1 && scopeOk(d); });
    var wonDeals = db.deals.filter(function (d) { return d.stageId === wonId && scopeOk(d); });
    var openSum = openDeals.reduce(function (s, d) { return s + d.value; }, 0);
    var wonSum = wonDeals.reduce(function (s, d) { return s + d.value; }, 0);
    var newContacts = db.contacts.filter(scopeOk).length;
    var maxVal = Math.max.apply(null, openStages.map(function (st) {
      return db.deals.filter(function (d) { return d.stageId === st.id && scopeOk(d); }).reduce(function (s, d) { return s + d.value; }, 0);
    }).concat([1]));
    var dueNow = db.followUps.filter(function (f) { return f.ownerId === me.id && (f.bucket === 'overdue' || f.bucket === 'today') && !f.done; })
      .sort(function (a, b) { return (a.bucket === 'overdue' ? -1 : 1) - (b.bucket === 'overdue' ? -1 : 1); });
    return (
      '<div class="toolbar"><div class="tabs"><button class="tab-btn ' + (C.ui.overviewScope === 'team' ? 'active' : '') + '" data-scope="team">Cả nhóm</button><button class="tab-btn ' + (C.ui.overviewScope === 'mine' ? 'active' : '') + '" data-scope="mine">Của tôi</button></div><div class="toolbar-left"><button class="btn" data-act="open-sheet" data-sheet="contact">' + C.ico('plus', 'ico-sm') + ' Thêm khách</button><button class="btn btn-primary" data-act="open-sheet" data-sheet="deal">' + C.ico('plus', 'ico-sm') + ' Thêm cơ hội</button></div></div>' +
      '<div class="kpi-grid">' +
        '<div class="card kpi-card"><div><div class="kpi-label">Cơ hội đang mở (' + openDeals.length + ')</div><div class="kpi-val tabular">' + C.vnd(openSum) + '</div></div><div class="kpi-icon">' + C.ico('deals', 'ico-lg') + '</div></div>' +
        '<div class="card kpi-card"><div><div class="kpi-label">Thắng tháng này (' + wonDeals.length + ')</div><div class="kpi-val tabular text-success">' + C.vnd(wonSum) + '</div></div><div class="kpi-icon">' + C.ico('trophy', 'ico-lg') + '</div></div>' +
        '<div class="card kpi-card"><div><div class="kpi-label">Khách mới tháng này</div><div class="kpi-val tabular">' + newContacts + '</div></div><div class="kpi-icon">' + C.ico('contacts', 'ico-lg') + '</div></div>' +
      '</div>' +
      '<div class="two-col">' +
        '<div class="card panel-pad"><h3 style="margin:0 0 16px;font-size:15px">Cơ hội theo giai đoạn mở</h3>' +
          openStages.map(function (st) {
            var dealsIn = db.deals.filter(function (d) { return d.stageId === st.id && scopeOk(d); });
            var sum = dealsIn.reduce(function (s, d) { return s + d.value; }, 0);
            var pct = Math.round((sum / maxVal) * 100);
            return '<div class="bar-row"><span class="bar-label">' + C.esc(st.name) + ' (' + dealsIn.length + ')</span><div class="bar-track"><div class="bar-fill" style="width:' + pct + '%"></div></div><span class="bar-num tabular">' + C.vnd(sum) + '</span></div>';
          }).join('') +
        '</div>' +
        '<div class="card panel-pad"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px"><h3 style="margin:0;font-size:15px">Việc hôm nay &amp; quá hạn</h3><button class="btn btn-sm" data-nav="/follow-ups">Xem tất cả</button></div>' +
          (dueNow.map(function (f) { var c = C.contactOf(f.contactId); return '<div class="fu-row" style="padding:8px 0"><div><button style="font-weight:600;color:var(--color-primary);text-align:left" data-open-contact="' + c.id + '">' + C.esc(f.title) + '</button><div class="' + (f.bucket === 'overdue' ? 'text-danger' : 'text-muted') + '" style="font-size:12px">' + C.esc(c.name) + ' · ' + C.esc(f.due) + '</div></div><input type="checkbox" class="fu-check" data-toggle-fu="' + f.id + '"></div>'; }).join('') || '<p class="text-muted">Không có việc quá hạn hay hôm nay.</p>') +
        '</div>' +
      '</div>'
    );
  }

  function renderPipelineSettings() {
    var db = C.S.db;
    var openStages = db.stages.filter(function (s) { return s.type === 'open'; });
    var canMgr = C.isManager();
    return (
      '<div class="two-col">' +
        '<div class="card panel-pad"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px"><h3 style="margin:0;font-size:15px">Giai đoạn cơ hội (' + openStages.length + '/10 mở)</h3>' + (canMgr ? '<button class="btn btn-sm btn-primary" data-act="add-stage">' + C.ico('plus', 'ico-sm') + ' Thêm giai đoạn</button>' : '<span class="chip chip-gray">Chỉ đọc</span>') + '</div>' +
          db.stages.map(function (s, idx) {
            return '<div class="stage-row"><input class="input" style="max-width:210px" value="' + C.esc(s.name) + '" data-rename-stage="' + s.id + '" aria-label="Tên giai đoạn" ' + (s.type !== 'open' || !canMgr ? 'readonly' : '') + '><div style="display:flex;align-items:center;gap:4px"><span class="chip ' + (s.type === 'won' ? 'chip-green' : s.type === 'lost' ? 'chip-gray' : 'chip-teal') + '">' + (s.type === 'won' ? 'Thắng' : s.type === 'lost' ? 'Thua' : 'Mở') + '</span>' +
              (s.type === 'open' && canMgr ? '<button class="btn btn-icon" data-move-stage="' + s.id + '" data-dir="-1" ' + (idx === 0 ? 'disabled' : '') + ' aria-label="Lên">' + C.ico('up', 'ico-sm') + '</button><button class="btn btn-icon" data-move-stage="' + s.id + '" data-dir="1" ' + (idx >= openStages.length - 1 ? 'disabled' : '') + ' aria-label="Xuống">' + C.ico('down', 'ico-sm') + '</button><button class="btn btn-icon text-danger" data-del-stage="' + s.id + '" aria-label="Xoá">' + C.ico('trash', 'ico-sm') + '</button>' : '') +
            '</div></div>';
          }).join('') +
        '</div>' +
        '<div class="card panel-pad"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px"><h3 style="margin:0;font-size:15px">Nhãn khách hàng (' + db.labels.length + '/30)</h3>' + (canMgr ? '<button class="btn btn-sm btn-primary" data-act="open-sheet" data-sheet="label">' + C.ico('plus', 'ico-sm') + ' Thêm nhãn</button>' : '') + '</div><div style="display:flex;flex-direction:column;gap:8px">' +
          db.labels.map(function (l) { return '<div class="stage-row" style="margin:0"><span class="chip chip-' + l.color + '">' + C.esc(l.name) + '</span>' + (canMgr ? '<div style="display:flex;gap:4px"><button class="btn btn-sm" data-act="open-sheet" data-sheet="label" data-edit-id="' + l.id + '">' + C.ico('edit', 'ico-sm') + ' Sửa</button><button class="btn btn-sm text-danger" data-del-label="' + l.id + '">' + C.ico('trash', 'ico-sm') + '</button></div>' : '') + '</div>'; }).join('') +
        '</div></div>' +
      '</div>'
    );
  }

  function renderTeam() {
    var db = C.S.db;
    var canMgr = C.isManager();
    return (
      '<div class="toolbar"><div><strong>' + C.esc(db.team.name) + '</strong> <span class="text-muted">· ' + db.members.length + ' thành viên</span></div>' + (canMgr ? '<button class="btn btn-primary" data-act="open-sheet" data-sheet="member">' + C.ico('plus', 'ico-sm') + ' Tạo tài khoản nhân viên</button>' : '') + '</div>' +
      '<div class="card table-wrap" style="margin-bottom:16px"><table class="tbl"><thead><tr><th>Thành viên</th><th>Tên đăng nhập</th><th>Vai trò</th><th>Trạng thái</th><th class="num">Đổi vai trò</th></tr></thead><tbody>' +
        db.members.map(function (m) {
          return '<tr><td><div style="display:flex;align-items:center;gap:12px"><span class="avatar">' + C.esc(m.initials) + '</span><div><strong>' + C.esc(m.name) + '</strong><div class="text-muted" style="font-size:12px">' + C.esc(m.title) + '</div></div></div></td><td>@' + C.esc(m.username) + '</td><td><span class="chip ' + (m.role === 'owner' ? 'chip-teal' : m.role === 'manager' ? 'chip-blue' : 'chip-gray') + '">' + C.esc(C.ROLE_LABEL[m.role]) + '</span></td><td><span class="chip chip-green">Đang hoạt động</span></td><td class="num">' + (m.role === 'owner' || !canMgr ? '<span class="text-muted">' + C.esc(C.ROLE_LABEL[m.role]) + '</span>' : '<select class="select" style="width:auto;height:30px;font-size:12px" data-change-role="' + m.id + '"><option value="manager" ' + (m.role === 'manager' ? 'selected' : '') + '>Quản lý</option><option value="member" ' + (m.role === 'member' ? 'selected' : '') + '>Nhân viên</option></select>') + '</td></tr>';
        }).join('') +
      '</tbody></table></div>' +
      '<div class="card panel-pad"><h3 style="margin:0 0 12px;font-size:15px">Ma trận quyền theo vai trò</h3><div class="table-wrap"><table class="tbl"><thead><tr><th>Hành động</th><th>Chủ nhóm</th><th>Quản lý</th><th>Nhân viên</th></tr></thead><tbody>' +
        '<tr><td>Xem toàn bộ khách, cơ hội, ghi chú</td><td>Có</td><td>Có</td><td>Có</td></tr>' +
        '<tr><td>Sửa / xoá khách &amp; cơ hội của mình</td><td>Có</td><td>Có</td><td>Có</td></tr>' +
        '<tr><td>Sửa / xoá mọi khách, cơ hội &amp; đổi phụ trách</td><td>Có</td><td>Có</td><td>Không</td></tr>' +
        '<tr><td>Cài giai đoạn, nhãn &amp; tạo tài khoản nhân viên</td><td>Có</td><td>Có</td><td>Không</td></tr>' +
        '<tr><td>Chuyển quyền chủ / xoá nhóm</td><td>Có</td><td>Không</td><td>Không</td></tr>' +
      '</tbody></table></div></div>'
    );
  }

  function renderAccount() {
    var me = C.me();
    return (
      '<div class="two-col">' +
        '<div class="card panel-pad">' +
          '<div style="display:flex;align-items:center;gap:12px;margin-bottom:16px"><span class="avatar avatar-lg">' + C.esc(me.initials) + '</span><div><strong>' + C.esc(me.name) + '</strong><div class="text-muted">@' + C.esc(me.username) + ' · ' + C.esc(C.ROLE_LABEL[me.role]) + '</div></div></div>' +
          '<div class="field"><label>Tên hiển thị</label><input class="input" id="acc-name" value="' + C.esc(me.name) + '">' + fieldErr('accName') + '</div>' +
          '<div class="field"><label>Tên đăng nhập</label><input class="input" id="acc-user" value="' + C.esc(me.username) + '">' + fieldErr('accUser') + '</div>' +
          '<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn btn-primary" data-act="save-account">Lưu thay đổi</button><button class="btn text-danger" data-act="logout">' + C.ico('logout', 'ico-sm') + ' Đăng xuất</button></div>' +
        '</div>' +
        '<div class="card panel-pad"><h3 style="margin:0 0 12px;font-size:15px">Đổi mật khẩu</h3><div class="field"><label>Mật khẩu hiện tại</label><input class="input" type="password" value="demo123"></div><div class="field"><label>Mật khẩu mới</label><input class="input" type="password" placeholder="Ít nhất 6 ký tự"></div><button class="btn" data-act="toast" data-msg="Đã cập nhật mật khẩu">Cập nhật mật khẩu</button></div>' +
      '</div>'
    );
  }

  function renderSheet() {
    if (!C.ui.sheet) return '';
    var db = C.S.db;
    var title = '';
    var body = '';
    var foot = '<button class="btn" data-act="close-sheet">Huỷ</button><button class="btn btn-primary" data-act="save-sheet">Lưu lại</button>';

    if (C.ui.sheet === 'deal') {
      var ed = C.ui.sheetEditId ? db.deals.find(function (d) { return d.id === C.ui.sheetEditId; }) : null;
      title = ed ? 'Sửa cơ hội bán hàng' : 'Thêm cơ hội bán hàng';
      body = '<div class="field"><label>Tên cơ hội *</label><input class="input ' + (C.ui.errors.dealTitle ? 'is-invalid' : '') + '" id="f-deal-title" value="' + C.esc(ed ? ed.title : '') + '" placeholder="VD: Gói phần mềm 12 tháng">' + fieldErr('dealTitle') + '</div>' +
        '<div class="field"><label>Khách hàng</label><select class="select" id="f-deal-contact">' + db.contacts.map(function (c) { return '<option value="' + c.id + '" ' + ((ed ? ed.contactId : C.ui.selectedContactId) === c.id ? 'selected' : '') + '>' + C.esc(c.name) + ' — ' + C.esc(c.company) + '</option>'; }).join('') + '</select></div>' +
        '<div class="field"><label>Giá trị VND (gõ tắt 15tr, 500k)</label><input class="input tabular" id="f-deal-val" value="' + C.esc(ed ? ed.value : '25tr') + '"></div>' +
        '<div class="field"><label>Ngày dự kiến chốt</label><input class="input" id="f-deal-date" type="date" value="' + C.esc(ed ? ed.closeDate : '2026-12-30') + '"></div>' +
        '<div class="field"><label>Người phụ trách</label><select class="select" id="f-deal-owner">' + db.members.map(function (m) { return '<option value="' + m.id + '" ' + (((ed && ed.ownerId) || C.me().id) === m.id ? 'selected' : '') + '>' + C.esc(m.name) + '</option>'; }).join('') + '</select></div>' +
        '<div class="field"><label>Ghi chú cơ hội</label><textarea class="textarea" id="f-deal-note" placeholder="Yêu cầu đặc biệt, chiết khấu, điều khoản...">' + C.esc(ed ? ed.note : '') + '</textarea></div>';
    } else if (C.ui.sheet === 'contact') {
      var ec = C.ui.sheetEditId ? db.contacts.find(function (c) { return c.id === C.ui.sheetEditId; }) : null;
      title = ec ? 'Sửa hồ sơ khách hàng' : 'Thêm khách hàng';
      body = '<div class="field"><label>Tên khách hàng *</label><input class="input ' + (C.ui.errors.cName ? 'is-invalid' : '') + '" id="f-c-name" value="' + C.esc(ec ? ec.name : '') + '" placeholder="VD: Chị Nguyễn Lan Anh">' + fieldErr('cName') + '</div>' +
        '<div class="field"><label>Loại</label><select class="select" id="f-c-type"><option value="company" ' + (ec && ec.type === 'company' ? 'selected' : '') + '>Doanh nghiệp</option><option value="person" ' + (ec && ec.type === 'person' ? 'selected' : '') + '>Cá nhân</option></select></div>' +
        '<div class="field"><label>Công ty</label><input class="input" id="f-c-company" value="' + C.esc(ec ? ec.company : '') + '" placeholder="VD: Nội thất An Gia"></div>' +
        '<div class="field"><label>Số điện thoại</label><input class="input tabular" id="f-c-phone" value="' + C.esc(ec ? ec.phone : '') + '" placeholder="0903 ..."></div>' +
        '<div class="field"><label>Email</label><input class="input ' + (C.ui.errors.cEmail ? 'is-invalid' : '') + '" id="f-c-email" type="email" value="' + C.esc(ec ? ec.email : '') + '" placeholder="email@congty.vn">' + fieldErr('cEmail') + '</div>' +
        '<div class="field"><label>Người phụ trách</label><select class="select" id="f-c-owner" ' + (C.isManager() ? '' : 'disabled') + '>' + db.members.map(function (m) { return '<option value="' + m.id + '" ' + (((ec && ec.ownerId) || C.me().id) === m.id ? 'selected' : '') + '>' + C.esc(m.name) + '</option>'; }).join('') + '</select></div>';
    } else if (C.ui.sheet === 'followup') {
      title = 'Thêm nhắc gọi lại';
      body = '<div class="field"><label>Khách hàng</label><select class="select" id="f-fu-contact">' + db.contacts.map(function (c) { return '<option value="' + c.id + '" ' + (C.ui.selectedContactId === c.id ? 'selected' : '') + '>' + C.esc(c.name) + '</option>'; }).join('') + '</select></div>' +
        '<div class="field"><label>Việc cần làm *</label><input class="input ' + (C.ui.errors.fuTitle ? 'is-invalid' : '') + '" id="f-fu-title" placeholder="VD: Gọi lại xác nhận báo giá">' + fieldErr('fuTitle') + '</div>' +
        '<div class="field"><label>Thời điểm nhắc</label><input class="input" id="f-fu-due" value="Hôm nay · 17:00"></div>' +
        '<div class="field"><label>Giao cho</label><select class="select" id="f-fu-owner" ' + (C.isManager() ? '' : 'disabled') + '>' + db.members.map(function (m) { return '<option value="' + m.id + '" ' + (m.id === C.me().id ? 'selected' : '') + '>' + C.esc(m.name) + '</option>'; }).join('') + '</select></div>';
    } else if (C.ui.sheet === 'member') {
      title = 'Tạo tài khoản nhân viên';
      body = '<div class="field"><label>Họ tên nhân viên *</label><input class="input ' + (C.ui.errors.mName ? 'is-invalid' : '') + '" id="f-m-name" placeholder="VD: Đặng Quốc Việt">' + fieldErr('mName') + '</div>' +
        '<div class="field"><label>Tên đăng nhập *</label><input class="input ' + (C.ui.errors.mUser ? 'is-invalid' : '') + '" id="f-m-user" placeholder="quocviet">' + fieldErr('mUser') + '</div>' +
        '<div class="field"><label>Vai trò</label><select class="select" id="f-m-role"><option value="member">Nhân viên</option><option value="manager">Quản lý</option></select></div>';
    } else if (C.ui.sheet === 'label') {
      var el = C.ui.sheetEditId ? C.labelOf(C.ui.sheetEditId) : null;
      title = el ? 'Sửa nhãn khách hàng' : 'Thêm nhãn khách hàng';
      body = '<div class="field"><label>Tên nhãn *</label><input class="input ' + (C.ui.errors.lName ? 'is-invalid' : '') + '" id="f-l-name" value="' + C.esc(el ? el.name : '') + '" placeholder="VD: Khách tiềm năng">' + fieldErr('lName') + '</div>' +
        '<div class="field"><label>Màu nhãn</label><div class="color-swatches">' + C.LABEL_COLORS.map(function (col) { return '<button type="button" class="color-opt chip-' + col + ' ' + (C.ui.selectedLabelColor === col ? 'selected' : '') + '" data-pick-color="' + col + '">' + C.esc(col) + '</button>'; }).join('') + '</div></div>';
    } else if (C.ui.sheet === 'confirm-delete-contact') {
      var dc = C.contactOf(C.ui.sheetEditId);
      title = 'Xác nhận xoá khách hàng';
      body = '<p>Bạn có chắc muốn xoá <strong>' + C.esc(dc.name) + '</strong>? Toàn bộ ghi chú và nhắc việc của khách cũng sẽ bị xoá.</p>';
      foot = '<button class="btn" data-act="close-sheet">Huỷ</button><button class="btn btn-danger" data-act="do-delete-contact" data-cid="' + dc.id + '">Xoá khách hàng</button>';
    } else if (C.ui.sheet === 'confirm-delete-deal') {
      var dd = db.deals.find(function (x) { return x.id === C.ui.sheetEditId; });
      title = 'Xác nhận xoá cơ hội';
      body = '<p>Bạn có chắc muốn xoá cơ hội <strong>' + C.esc(dd ? dd.title : '') + '</strong>? Dữ liệu bình luận của cơ hội này cũng sẽ bị xoá.</p>';
      foot = '<button class="btn" data-act="close-sheet">Huỷ</button><button class="btn btn-danger" data-act="do-delete-deal" data-did="' + (dd ? dd.id : '') + '">Xoá cơ hội</button>';
    }

    return '<div class="sheet-backdrop" data-act="close-sheet"><div class="sheet" role="dialog" aria-modal="true" onclick="event.stopPropagation()"><div><div class="sheet-head"><h3 style="margin:0">' + C.esc(title) + '</h3><button class="btn btn-icon" data-act="close-sheet" aria-label="Đóng">' + C.ico('x', 'ico-sm') + '</button></div>' + body + '</div><div class="sheet-foot">' + foot + '</div></div></div>';
  }

  function renderSketchBar() {
    var routes = [
      ['/deals', 'Kanban Cơ hội'], ['/deals/1', 'Chi tiết cơ hội'], ['/contacts', 'Khách hàng'],
      ['/contacts/1', 'Hồ sơ khách'], ['/follow-ups', 'Nhắc việc'], ['/', 'Tổng quan'],
      ['/settings/pipeline', 'Giai đoạn & nhãn'], ['/teams/1', 'Nhóm'], ['/account', 'Hồ sơ cá nhân'],
      ['/sign-in', 'Đăng nhập'], ['/sign-up', 'Đăng ký'],
    ];
    document.getElementById('sk').innerHTML =
      '<select id="sk-route" aria-label="Chọn màn hình">' + routes.map(function (r) { return '<option value="' + r[0] + '" ' + (C.ui.route === r[0] ? 'selected' : '') + '>' + C.esc(r[1]) + '</option>'; }).join('') + '</select>' +
      '<select id="sk-role" aria-label="Vai trò thử">' + C.S.db.members.map(function (m) { return '<option value="' + m.id + '" ' + (C.S.currentUserId === m.id ? 'selected' : '') + '>' + C.esc(C.ROLE_LABEL[m.role]) + ' (' + C.esc(m.name) + ')</option>'; }).join('') + '</select>' +
      '<select id="sk-state" aria-label="Trạng thái giao diện"><option value="normal" ' + (C.ui.uiState === 'normal' ? 'selected' : '') + '>Bình thường</option><option value="loading" ' + (C.ui.uiState === 'loading' ? 'selected' : '') + '>Đang tải</option><option value="empty" ' + (C.ui.uiState === 'empty' ? 'selected' : '') + '>Trống</option><option value="error" ' + (C.ui.uiState === 'error' ? 'selected' : '') + '>Lỗi</option><option value="sending" ' + (C.ui.uiState === 'sending' ? 'selected' : '') + '>Đang gửi</option></select>' +
      '<button class="sk-pill ' + (C.ui.device === 'desktop' ? 'active' : '') + '" data-dev="desktop">Desktop</button>' +
      '<button class="sk-pill ' + (C.ui.device === 'mobile' ? 'active' : '') + '" data-dev="mobile">390px</button>' +
      '<button class="sk-pill ' + (C.S.mode === 'dark' ? 'active' : '') + '" data-act="toggle-mode">' + (C.S.mode === 'dark' ? 'Tối' : 'Sáng') + '</button>' +
      '<button class="sk-pill" data-act="reset-demo">Đặt lại mẫu</button>';
  }

  C.render = function () {
    document.documentElement.setAttribute('data-mode', C.S.mode || 'light');
    document.body.classList.toggle('is-mobile', C.ui.device === 'mobile');
    var root = document.getElementById('app');

    if (C.ui.route === '/sign-in' || C.ui.route === '/sign-up') {
      root.innerHTML = renderAuth(C.ui.route === '/sign-up');
      document.getElementById('sheet-root').innerHTML = '';
      renderSketchBar();
      return;
    }

    var db = C.S.db;
    var me = C.me();
    var dueCount = db.followUps.filter(function (f) { return f.ownerId === me.id && (f.bucket === 'overdue' || f.bucket === 'today') && !f.done; }).length;
    var titles = {
      '/': 'Tổng quan', '/deals': 'Cơ hội bán hàng', '/deals/1': 'Chi tiết cơ hội',
      '/contacts': 'Khách hàng', '/contacts/1': 'Hồ sơ khách hàng', '/follow-ups': 'Nhắc gọi lại',
      '/settings/pipeline': 'Giai đoạn & nhãn', '/teams/1': 'Nhóm bán hàng', '/account': 'Hồ sơ cá nhân',
    };
    var bodyMap = {
      '/': renderOverview, '/deals': renderDeals, '/deals/1': renderDealDetail,
      '/contacts': renderContacts, '/contacts/1': renderContactDetail, '/follow-ups': renderFollowUps,
      '/settings/pipeline': renderPipelineSettings, '/teams/1': renderTeam, '/account': renderAccount,
    };
    var navItem = function (r, icon, label, badge) {
      return '<button class="nav-item ' + (C.ui.route === r ? 'active' : '') + '" data-nav="' + r + '"><span class="nav-item-left">' + C.ico(icon, 'ico-sm') + C.esc(label) + '</span>' + (badge ? '<span class="nav-badge tabular">' + badge + '</span>' : '') + '</button>';
    };

    root.innerHTML =
      '<div class="shell">' +
        '<aside class="sidebar ' + (C.ui.mobileMenu ? 'open-mobile' : '') + '">' +
          '<div>' +
            '<div class="brand"><span class="brand-mark">C</span><span>CRM mini</span></div>' +
            '<div class="nav-group"><div class="nav-group-label">Bán hàng</div>' +
              navItem('/', 'overview', 'Tổng quan') +
              navItem('/deals', 'deals', 'Cơ hội') +
              navItem('/contacts', 'contacts', 'Khách hàng') +
              navItem('/follow-ups', 'followups', 'Nhắc việc', dueCount > 0 ? String(dueCount) : '') +
            '</div>' +
            '<div class="nav-group">' +
              '<button class="nav-item" data-act="toggle-settings-menu" aria-expanded="' + C.ui.settingsOpen + '"><span class="nav-item-left">' + C.ico('settings', 'ico-sm') + 'Thiết lập</span>' + C.ico(C.ui.settingsOpen ? 'up' : 'down', 'ico-sm') + '</button>' +
              (C.ui.settingsOpen ? '<div class="nav-sub">' + navItem('/settings/pipeline', 'pipeline', 'Giai đoạn & nhãn') + navItem('/teams/1', 'team', 'Nhóm') + navItem('/account', 'account', 'Hồ sơ') + '</div>' : '') +
            '</div>' +
          '</div>' +
          '<div class="sidebar-foot">' +
            '<div class="ws-pill"><span>' + C.esc(db.team.name) + '</span><span class="text-muted">▾</span></div>' +
            '<div class="user-foot-row"><button class="user-row" data-nav="/account"><span class="avatar">' + C.esc(me.initials) + '</span><div style="text-align:left;min-width:0"><div style="font-weight:600;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + C.esc(me.name) + '</div><div class="text-muted" style="font-size:11px">' + C.esc(C.ROLE_LABEL[me.role]) + '</div></div></button><button class="btn btn-icon text-danger" data-act="logout" title="Đăng xuất" aria-label="Đăng xuất">' + C.ico('logout', 'ico-sm') + '</button></div>' +
          '</div>' +
        '</aside>' +
        '<div class="main-col">' +
          '<header class="topbar"><div class="topbar-left"><button class="menu-btn" data-act="toggle-mobile-menu" aria-label="Mở menu">' + C.ico('menu') + '</button><h1 class="page-title">' + C.esc(titles[C.ui.route] || 'CRM mini') + '</h1></div><div class="topbar-right"><button class="btn btn-sm" data-act="toggle-mode">' + C.ico(C.S.mode === 'light' ? 'moon' : 'sun', 'ico-sm') + ' ' + (C.S.mode === 'light' ? 'Tối' : 'Sáng') + '</button></div></header>' +
          '<main class="content">' + (bodyMap[C.ui.route] || renderDeals)() + '</main>' +
        '</div>' +
      '</div>';

    document.getElementById('sheet-root').innerHTML = renderSheet();
    renderSketchBar();
  };
})();
