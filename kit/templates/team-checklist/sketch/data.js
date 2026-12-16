/* Dữ liệu mẫu cho sketch (không thuộc sản phẩm). Lấy từ db/seed.sql: 4 tài khoản demo/lan/minh/hoa (mật khẩu demo123), 3 nhóm, 38 việc.
   Hạn chót tính theo ngày Việt Nam (UTC+7), thời gian bình luận/thông báo tính lùi theo phút. Không có mục (section). */
(function () {
  function iso(offset) {
    return new Date(Date.now() + 7 * 3600000 + offset * 86400000).toISOString().slice(0, 10);
  }
  window.todayISO = function () { return iso(0); };
  window.addDaysISO = iso;
  function ago(minutes) { return Date.now() - minutes * 60000; }

  window.makeSeed = function () {
    var db = { nextId: 1000 };
    db.users = [
      { id: 1, displayName: 'Tài khoản thử', username: 'demo', password: 'demo123', avatar: null },
      { id: 2, displayName: 'Nguyễn Lan', username: 'lan', password: 'demo123', avatar: null },
      { id: 3, displayName: 'Trần Minh', username: 'minh', password: 'demo123', avatar: null },
      { id: 4, displayName: 'Phạm Hoa', username: 'hoa', password: 'demo123', avatar: null }
    ];
    db.workspaces = [
      { id: 1, name: 'Phòng Marketing', color: 'yellow' },
      { id: 2, name: 'Sự kiện cuối năm', color: 'teal' },
      { id: 3, name: 'Dự án Website', color: 'purple' }
    ];
    // [nhóm, người dùng, vai trò, ngày tham gia]
    db.members = [
      { ws: 1, user: 1, role: 'owner', joined: '2026-09-02' }, { ws: 1, user: 2, role: 'manager', joined: '2026-09-05' },
      { ws: 1, user: 3, role: 'member', joined: '2026-09-12' }, { ws: 1, user: 4, role: 'member', joined: '2026-09-15' },
      { ws: 2, user: 3, role: 'owner', joined: '2026-11-01' }, { ws: 2, user: 1, role: 'manager', joined: '2026-11-02' }, { ws: 2, user: 4, role: 'member', joined: '2026-11-03' },
      { ws: 3, user: 2, role: 'owner', joined: '2026-10-20' }, { ws: 3, user: 1, role: 'member', joined: '2026-10-21' }
    ];
    var statusNames = [
      ['Chờ lên lịch', 'Đang chuẩn bị', 'Đã xuất bản'],
      ['Cần chốt', 'Đang tổ chức', 'Đã chốt'],
      ['Việc mới', 'Đang triển khai', 'Đã nghiệm thu']
    ];
    db.statuses = db.workspaces.flatMap(function (w, index) {
      w.defaultStatus = w.id * 100 + 1;
      return statusNames[index].map(function (name, position) {
        return { id: w.id * 100 + position + 1, ws: w.id, name: name, color: ['gray', 'blue', 'green'][position], isComplete: position === 2 };
      });
    });
    db.labels = [
      { id: 1, ws: 1, name: 'Gấp', color: 'red' }, { id: 2, ws: 1, name: 'Khách hàng', color: 'blue' }, { id: 3, ws: 1, name: 'Nội bộ', color: 'gray' },
      { id: 4, ws: 1, name: 'Thiết kế', color: 'purple' }, { id: 5, ws: 1, name: 'Chờ duyệt', color: 'yellow' },
      { id: 6, ws: 2, name: 'Địa điểm', color: 'orange' }, { id: 7, ws: 2, name: 'Khách mời', color: 'green' },
      { id: 8, ws: 3, name: 'Lỗi', color: 'red' }, { id: 9, ws: 3, name: 'Giao diện', color: 'teal' }
    ];
    // [id, nhóm, tiêu đề, mô tả, trạng thái, ưu tiên 1/2/3, hạn (ngày lệch | null), người làm, người tạo, phút trước khi tạo, phút trước khi hoàn thành]
    var tasks = [
      [1,1,"Chốt nội dung bài đăng Tết","Cần chị Hoa duyệt câu chữ trước khi đăng lên fanpage.","doing",1,-3,1,1,84960,null],
      [2,1,"Gửi báo giá cho khách Hoa Sen","Báo giá gói quảng cáo 3 tháng, chiết khấu 8%.","planned",1,-2,2,1,83520,null],
      [3,1,"Đối soát chi phí quảng cáo tháng 11","","planned",2,-1,3,1,82080,null],
      [4,1,"Họp duyệt thiết kế băng rôn","Phòng họp tầng 3, 14:00.","doing",1,0,1,1,80640,null],
      [5,1,"Cập nhật bảng theo dõi khách hàng","","planned",2,0,4,1,79200,null],
      [6,1,"In băng rôn khai trương","Khổ 3m x 1m, in hiflex.","planned",1,0,null,1,77760,null],
      [7,1,"Thiết kế poster Tết Bính Ngọ","","doing",1,1,3,1,76320,null],
      [8,1,"Xác nhận lịch chụp ảnh sản phẩm","","planned",2,1,2,1,74880,null],
      [9,1,"Gửi lịch đăng bài tuần sau","","planned",3,1,1,1,73440,null],
      [10,1,"Liên hệ nhà in Tân Phát","Hỏi giá in 500 tờ rơi A5.","doing",2,2,1,1,72000,null],
      [11,1,"Chụp ảnh sản phẩm bộ quà Tết","","planned",2,4,3,1,70560,null],
      [12,1,"Viết bài blog xu hướng quà tặng","","planned",3,5,4,1,69120,null],
      [13,1,"Lên kế hoạch email chăm sóc khách","","doing",2,3,2,1,67680,null],
      [14,1,"Đặt lịch quay video giới thiệu","","planned",2,8,1,1,66240,null],
      [15,1,"Báo cáo kết quả chiến dịch quý IV","","planned",2,12,1,1,64800,null],
      [16,1,"Họp tổng kết chiến dịch Tết","","doing",3,16,null,1,63360,null],
      [17,1,"Nghiên cứu đối thủ cạnh tranh","","planned",3,null,4,1,61920,null],
      [18,1,"Cập nhật logo trên website","","planned",2,null,3,1,60480,null],
      [19,1,"Soạn mẫu thư cảm ơn khách hàng","","doing",2,null,null,1,59040,null],
      [20,1,"Lập danh sách quà tặng đối tác","","planned",2,null,null,1,57600,null],
      [21,1,"Đăng bài khuyến mãi tuần 1","","done",2,-6,2,1,56160,2880],
      [22,1,"Duyệt mẫu thiệp chúc Tết","","done",2,-4,1,1,54720,4320],
      [23,1,"Thanh toán hoá đơn Facebook Ads","","done",2,-2,4,1,53280,5760],
      [24,1,"Họp khởi động chiến dịch Tết","","done",2,-9,1,1,51840,7200],
      [25,2,"Chốt địa điểm tiệc tất niên","Ưu tiên nhà hàng có sân khấu, sức chứa trên 120 khách.","doing",1,-1,1,1,50400,null],
      [26,2,"Duyệt kịch bản chương trình","","planned",2,2,1,1,48960,null],
      [27,2,"Lập ngân sách tiệc","","planned",2,null,1,1,47520,null],
      [28,2,"Gửi thư mời khách đối tác","","doing",2,1,4,1,46080,null],
      [29,2,"Chuẩn bị quà bốc thăm","","planned",2,0,4,1,44640,null],
      [30,2,"Thuê ban nhạc và MC","","planned",2,6,3,1,43200,null],
      [31,2,"Thanh toán cọc địa điểm","","done",2,-5,3,1,41760,2880],
      [32,2,"Đặt xe đưa đón khách","","planned",3,7,null,1,40320,null],
      [33,3,"Sửa lỗi nút đặt hàng trên điện thoại","Nút không bấm được trên iPhone cũ.","planned",1,-1,1,2,38880,null],
      [34,3,"Thiết kế lại trang chủ","Theo bản phác thảo của anh Khoa.","doing",2,3,2,2,37440,null],
      [35,3,"Tối ưu tốc độ tải ảnh","","planned",2,4,1,2,36000,null],
      [36,3,"Viết nội dung trang Giới thiệu","","planned",2,null,1,2,34560,null],
      [37,3,"Kiểm tra form liên hệ","","doing",2,1,null,2,33120,null],
      [38,3,"Chốt tên miền và hosting","","done",2,-8,2,2,31680,5760]
    ];
    // [việc, nhãn]
    var taskLabels = [[1,1],[2,2],[2,1],[3,3],[4,4],[4,5],[5,2],[6,1],[7,4],[8,2],[10,2],[11,4],[13,2],[14,5],[15,3],[16,3],[18,4],[19,2],[22,5],[23,3],[25,6],[28,7],[31,6],[32,6],[33,8],[34,9],[37,8]];
    // [id, việc, tên, xong]
    var subs = [
      [1,1,"Soát chính tả",1],
      [2,1,"Gửi chị Hoa duyệt",0],
      [3,4,"Chốt phương án trình bày",1],
      [4,4,"Xin ý kiến chị Hoa",0],
      [5,4,"In bản duyệt",0],
      [6,6,"Chốt kích thước",1],
      [7,6,"Duyệt bản in",0],
      [8,6,"Liên hệ nhà in",0],
      [9,7,"Phác thảo ý tưởng",1],
      [10,7,"Chọn màu chủ đạo",0],
      [11,7,"Gửi bản nháp",0],
      [12,7,"Chỉnh sửa theo góp ý",0],
      [13,11,"Chuẩn bị phông nền",0],
      [14,11,"Chụp bộ quà lớn",0],
      [15,13,"Lập danh sách khách",1],
      [16,13,"Soạn 3 mẫu email",0],
      [17,13,"Chọn khung giờ gửi",0]
    ];
    db.tasks = tasks.map(function (r) {
      return {
        id: r[0], ws: r[1], title: r[2], description: r[3], status: r[1] * 100 + { planned: 1, doing: 2, done: 3 }[r[4]], due: r[6] === null ? null : iso(r[6]),
        assignee: r[7], createdBy: r[8], completedAt: r[10] === null ? null : ago(r[10]), createdAt: ago(r[9]),
        labels: taskLabels.filter(function (x) { return x[0] === r[0]; }).map(function (x) { return x[1]; }),
        subtasks: subs.filter(function (s) { return s[1] === r[0]; }).map(function (s) { return { id: s[0], title: s[2], done: !!s[3] }; })
      };
    });
    // [id, việc, tác giả, nội dung, phút trước (tạo), phút trước (sửa)]
    db.comments = [
      [1,4,2,"Mình đã gửi bản phác thảo thứ hai vào thư mục chung rồi nhé.",1560,1560],
      [2,4,3,"Màu nền hơi tối so với bộ nhận diện, bạn xem lại giúp.",1200,1200],
      [3,4,1,"Ok, chiều nay họp mình chốt luôn.",180,170],
      [4,1,1,"Chị Hoa muốn bỏ câu cuối, mình đang sửa.",3000,3000],
      [5,1,2,"Bản nháp để trong thư mục chung nhé.",1800,1800],
      [6,2,2,"Khách hỏi thêm gói 6 tháng, mình sẽ báo giá riêng.",300,300],
      [7,2,1,"Nhớ ghi rõ thuế VAT trong báo giá.",120,120],
      [8,2,3,"Mình có mẫu báo giá cũ, gửi bạn tham khảo.",40,40]
    ].map(function (r) { return { id: r[0], task: r[1], user: r[2], body: r[3], at: ago(r[4]), edited: r[4] !== r[5], files: [] }; });
    // [id, chủ, tiêu đề, nội dung, phút trước (tạo), phút trước (sửa)]
    db.notes = [
      [1,1,"Ý tưởng cho chiến dịch Tết","Thử hai mẫu tiêu đề cho bài ra mắt. Chuẩn bị một ảnh bìa có chỗ cho ngày mở bán.",60,0],
      [2,1,"Chuẩn bị họp đầu tuần","Hỏi nhóm về lịch chốt nội dung và người duyệt bản in.",1500,1440],
      [3,1,"Danh sách tài liệu cần đọc","Tổng hợp báo cáo tháng trước và ghi lại các câu hỏi còn mở.",2940,2880],
      [4,4,"Ghi chú trước buổi duyệt","Đối chiếu lời dẫn với bản gửi chiều qua.",120,60]
    ].map(function (r) { return { id: r[0], owner: r[1], title: r[2], body: r[3], updatedAt: ago(r[5]) }; });
    // [id, nhóm, người mời, người được mời, trạng thái, phút trước]
    db.invitations = [
      [1,3,2,4,"pending",1440]
    ].map(function (r) { return { id: r[0], ws: r[1], from: r[2], to: r[3], status: r[4], at: ago(r[5]) }; });
    // [id, người nhận, người làm, loại, nhóm, việc, lời mời, phút trước]
    db.notifications = [
      [1,4,2,"invited",3,null,1,1440],
      [2,1,2,"commented",1,1,null,60],
      [3,1,2,"assigned",3,33,null,300],
      [4,4,1,"assigned",1,5,null,480]
    ].map(function (r) { return { id: r[0], to: r[1], actor: r[2], type: r[3], ws: r[4], task: r[5], invitation: r[6], at: ago(r[7]), read: false }; });
    return db;
  };
})();
