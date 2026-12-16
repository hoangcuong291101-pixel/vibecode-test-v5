// Template catalog for vibecode/kit/preview/index.html.
window.VIBE_CATALOG = {
  "templates": [
    {
      "id": "starter",
      "titleVi": "Dự án trống",
      "descVi": "Khung trống để bắt đầu từ con số không: thanh trên cùng, giao diện sáng tối, chưa có đăng nhập.",
      "featuresVi": [
        "Thanh trên cùng có tên ứng dụng và nút sáng/tối",
        "Một trang chủ trống, sẵn sàng để bạn nói với AI muốn làm gì",
        "Bộ thành phần giao diện dùng sẵn (nút, ô nhập, thẻ, cửa sổ, thông báo...)",
        "Chưa có đăng nhập, chưa có dữ liệu mẫu"
      ],
      "chipsVi": [
        "Trống",
        "Sáng / Tối",
        "Trang chủ"
      ],
      "code": "VIBECODE-3 | template:starter",
      "hasAuth": false,
      "pages": [
        {
          "id": "home",
          "titleVi": "Trang chủ",
          "file": "pages/starter/home.html",
          "cover": true
        }
      ]
    },
    {
      "id": "team-checklist",
      "titleVi": "Checklist công việc nhóm",
      "descVi": "Giao việc trong nhóm với trạng thái tuỳ chỉnh, Kanban, việc con, bình luận và thông báo.",
      "featuresVi": [
        "Đăng ký và đăng nhập bằng tên đăng nhập và mật khẩu; mật khẩu mới 6–128 ký tự, không dấu và không khoảng trắng",
        "Mời nhiều thành viên, sao chép liên kết đăng ký và chuyển quyền chủ nhóm",
        "Việc có trạng thái tuỳ chỉnh theo nhóm, người làm, hạn chót, nhãn, việc con và bình luận kèm ảnh",
        "Việc của tôi có Danh sách, Theo hạn và Kanban kéo thả",
        "Tìm việc có dấu hoặc không dấu, lọc và sắp xếp danh sách nhóm, phân trang 20 việc",
        "Thông báo trong ứng dụng và ghi chú cá nhân",
        "Chủ nhóm và quản lý có thể tạo sẵn tài khoản cho thành viên, đặt lại mật khẩu, khoá tài khoản",
        "Đổi hồ sơ, mật khẩu, ảnh đại diện và giao diện sáng hoặc tối",
        "Tài khoản thử demo / demo123 kèm dữ liệu mẫu (chỉ chạy trên máy bạn)"
      ],
      "chipsVi": [
        "Nhóm và vai trò",
        "Giao việc",
        "Bình luận",
        "Thông báo"
      ],
      "code": "VIBECODE-3 | template:team-checklist",
      "hasAuth": true,
      "demo": {
        "username": "demo",
        "password": "demo123"
      },
      "pages": [
        {
          "id": "sketch",
          "titleVi": "Bản xem thử",
          "file": "pages/team-checklist/index.html",
          "cover": true
        }
      ]
    },
    {
      "id": "timesheet",
      "titleVi": "Chấm công và tính lương",
      "descVi": "Quản lý lịch làm việc hành chính và theo ca, chấm công, đơn xin nghỉ, ứng lương và tính lương tự động theo kỳ.",
      "featuresVi": [
        "Đăng nhập cho quản trị viên và nhân viên do quản trị viên cấp tài khoản",
        "Hai kiểu lịch làm việc: Hành chính (giờ cố định mỗi ngày) và Theo ca (xếp nhân viên vào ca mẫu, có thể cấp quyền tự đổi ca)",
        "Chấm công vào/ra ca, tự động tính đi muộn và tăng ca theo cài đặt cửa hàng",
        "Đơn xin nghỉ (nghỉ phép có lương, nghỉ không lương) và ứng lương trong hạn mức",
        "Kỳ công và kỳ lương tự động tạo theo ngày cài đặt, nhân viên báo sai để quản trị viên chỉnh trước khi chốt",
        "Xuất bảng công và bảng lương CSV chuẩn Excel, thông báo trong ứng dụng",
        "Tài khoản thử demo / demo123 (quản trị viên) và minh / demo123 (nhân viên) kèm dữ liệu mẫu"
      ],
      "chipsVi": [
        "Chấm công",
        "Lịch làm việc",
        "Nghỉ & Ứng lương",
        "Tính lương"
      ],
      "code": "VIBECODE-3 | template:timesheet",
      "hasAuth": true,
      "demo": {
        "username": "demo",
        "password": "demo123"
      },
      "pages": [
        {
          "id": "sketch",
          "titleVi": "Bản xem thử",
          "file": "pages/timesheet/index.html",
          "cover": true
        }
      ]
    },
    {
      "id": "cashbook",
      "titleVi": "Sổ thu chi",
      "descVi": "Ghi thu chi hằng ngày trong vài giây, quản lý nhiều ví, ngân sách tháng, mục tiêu tiết kiệm, công nợ và báo cáo.",
      "featuresVi": [
        "Đăng ký và đăng nhập bằng tên đăng nhập và mật khẩu; dữ liệu riêng từng tài khoản",
        "Nhiều ví (tiền mặt, ngân hàng, ví điện tử) với thẻ màu kiểu ngân hàng, số dư luôn đúng",
        "Ghi thu, chi, chuyển ví trong vài giây; gõ tắt 45k, tìm kiếm có dấu hoặc không dấu",
        "Giao dịch định kỳ (ngày, tuần, tháng) tự động ghi đúng hạn khi mở ứng dụng",
        "Mục tiêu tiết kiệm với vòng tiến độ, góp tiền và rút tiền qua chuyển ví",
        "Ngân sách tháng theo hạng mục, công nợ cho vay / đi vay và báo cáo biểu đồ Recharts",
        "Xuất CSV theo bộ lọc hiện tại và tài khoản thử demo / demo123 kèm dữ liệu mẫu"
      ],
      "chipsVi": [
        "Thu chi",
        "Ví",
        "Ngân sách",
        "Mục tiêu",
        "Công nợ",
        "Báo cáo"
      ],
      "code": "VIBECODE-3 | template:cashbook",
      "hasAuth": true,
      "demo": {
        "username": "demo",
        "password": "demo123"
      },
      "pages": [
        {
          "id": "sketch",
          "titleVi": "Bản xem thử",
          "file": "pages/cashbook/index.html",
          "cover": true
        }
      ]
    },
    {
      "id": "hr-management",
      "titleVi": "Quản lý nhân sự & tuyển dụng",
      "descVi": "Đăng tin tuyển dụng lên trang công khai, nhận hồ sơ và CV, kéo ứng viên qua bảng kanban, lên lịch phỏng vấn và chấm phiếu đánh giá, quản lý hồ sơ nhân sự.",
      "featuresVi": [
        "Đăng ký, đăng nhập chia đôi và quản lý nhiều doanh nghiệp với 4 vai trò (Quản trị chủ, Quản trị, Tuyển dụng, Người phỏng vấn)",
        "Trang tuyển dụng công khai nhận hồ sơ và CV (PDF, DOC, DOCX) lưu trữ trên R2",
        "Bảng kanban kéo thả ứng viên qua 5 vòng, loại có lý do và khôi phục",
        "Lịch phỏng vấn dạng danh sách và lưới theo người phỏng vấn, chấm phiếu đánh giá 1–5",
        "Soạn email từ mẫu có sẵn biến, dòng thời gian hoạt động và nhắc việc",
        "Chuyển ứng viên nhận việc thành hồ sơ nhân sự, ẩn thông tin nhạy cảm theo vai trò",
        "Tổng quan KPI, biểu đồ hồ sơ theo tuần, nguồn ứng viên và xuất CSV",
        "Quản trị có thể tạo sẵn tài khoản cho nhân sự, đặt lại mật khẩu, khoá tài khoản",
        "Tài khoản thử demo / demo123 kèm dữ liệu mẫu (chỉ chạy trên máy bạn)"
      ],
      "chipsVi": [
        "Tuyển dụng ATS",
        "Kanban",
        "Phỏng vấn",
        "Nhân sự"
      ],
      "code": "VIBECODE-3 | template:hr-management",
      "hasAuth": true,
      "demo": {
        "username": "demo",
        "password": "demo123"
      },
      "pages": [
        {
          "id": "sketch",
          "titleVi": "Bản xem thử",
          "file": "pages/hr-management/index.html",
          "cover": true
        }
      ]
    },
    {
      "id": "inventory",
      "titleVi": "Quản lý sản phẩm và kho",
      "descVi": "Bán hàng tại quầy (POS), in phiếu A5/K80, nhập/xuất kho, kiểm kho và cân bằng, khách hàng, báo cáo doanh thu và lãi gộp cho cửa hàng bán lẻ nhỏ.",
      "featuresVi": [
        "Đăng ký, đăng nhập và quản lý cửa hàng với vai trò Chủ cửa hàng và Nhân viên",
        "Bán hàng tại quầy (POS) tính tiền nhanh, giảm giá đ/% và tiền thừa, in phiếu A5 / 80mm",
        "Quản lý sản phẩm, danh mục, nhà cung cấp, cảnh báo sắp hết hàng và hết hàng",
        "Phiếu nhập/xuất kho, sổ kho ghi mọi biến động, chặn tồn âm và huỷ phiếu an toàn",
        "Kiểm kho theo phạm vi, đối chiếu chênh lệch và cân bằng tồn kho tự động",
        "Quản lý khách hàng kèm lịch sử mua hàng, báo cáo doanh thu, lãi gộp và xuất CSV",
        "Chủ cửa hàng có thể tạo sẵn tài khoản cho nhân viên, đặt lại mật khẩu, khoá tài khoản",
        "Tài khoản thử demo / demo123 kèm dữ liệu mẫu (chỉ chạy trên máy bạn)"
      ],
      "chipsVi": [
        "Bán hàng POS",
        "Kho hàng",
        "Kiểm kho",
        "Báo cáo"
      ],
      "code": "VIBECODE-3 | template:inventory",
      "hasAuth": true,
      "demo": {
        "username": "demo",
        "password": "demo123"
      },
      "pages": [
        {
          "id": "sketch",
          "titleVi": "Bản xem thử",
          "file": "pages/inventory/index.html",
          "cover": true
        }
      ]
    },
    {
      "id": "crm-mini",
      "titleVi": "CRM mini",
      "descVi": "Sổ khách hàng và bảng cơ hội bán hàng cho nhóm bán hàng 2–15 người hoặc người bán hàng cá nhân: theo dõi khách hàng, cơ hội theo giai đoạn, lịch sử chăm sóc và nhắc gọi lại.",
      "featuresVi": [
        "Đăng nhập, phân quyền nhóm bán hàng (Chủ nhóm, Quản lý, Nhân viên) và tạo tài khoản nhân viên",
        "Bảng kanban cơ hội bán hàng kéo thả qua các giai đoạn có thể tuỳ chỉnh, tổng giá trị từng cột",
        "Sổ khách hàng dạng lưới hoặc bảng có lọc nhãn, người phụ trách và tìm kiếm có dấu/không dấu",
        "Hồ sơ khách 2 cột với dòng thời gian chăm sóc, ghi chú nhanh và liên kết cơ hội, nhắc việc",
        "Nhắc gọi lại nhóm theo Quá hạn, Hôm nay, Sắp tới, Đã xong; đánh dấu xong nhanh",
        "Tổng quan KPI, cơ hội theo giai đoạn và việc cần làm hôm nay",
        "Tài khoản thử demo / demo123 kèm dữ liệu mẫu (chỉ chạy trên máy bạn)"
      ],
      "chipsVi": [
        "Khách hàng",
        "Kanban",
        "Cơ hội",
        "Nhắc gọi lại",
        "Ghi chú",
        "Nhóm bán hàng"
      ],
      "code": "VIBECODE-3 | template:crm-mini",
      "hasAuth": true,
      "demo": {
        "username": "demo",
        "password": "demo123"
      },
      "pages": [
        {
          "id": "sketch",
          "titleVi": "Bản xem thử",
          "file": "pages/crm-mini/index.html",
          "cover": true
        }
      ]
    }
  ]
};
