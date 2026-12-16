# Bộ kit AI thực chiến

Thư mục này là một bộ kit: một đội AI làm ứng dụng web tiếng Việt cho bạn. Bạn là khách hàng, chỉ cần nói bạn muốn gì. Không cần biết code.

## Chuẩn bị

Bộ kit chạy trên **macOS và Linux**. Windows dùng **WSL** (xem cuối mục này). Làm một lần:

1. **Cài Node.js.** Vào https://nodejs.org, tải bản **LTS** (khuyên dùng Node 24 LTS, tối thiểu 22.12) và cài như phần mềm bình thường. Mở Terminal mới, gõ `node -v`: ra số từ `v22.12` trở lên là được.
2. **Kiểm tra Python 3.** Trong Terminal gõ `python3 --version`. Phải ra số phiên bản (ví dụ `Python 3.12.4`). Trên Mac, nếu máy hỏi cài "Command Line Tools", bấm **Cài đặt** và chờ xong một lần là có Python 3. Thiếu Python 3 thì các hook bảo vệ của kit không chạy.
3. **Biết cách mở Terminal trong một thư mục.** (Dùng sau khi tải bộ kit về.)
   - **Mac:** bấm Cmd+Space, gõ "Terminal", Enter. Gõ `cd ` (có dấu cách sau `cd`), kéo **thư mục gốc của bộ kit** (thư mục bạn tải về ở "Bước 0" bên dưới) thả vào cửa sổ Terminal, bấm Enter.
   - **Linux:** mở Terminal (Ctrl+Alt+T), gõ `cd ` rồi kéo thư mục gốc của bộ kit thả vào cửa sổ, bấm Enter.
   - **Windows:** cài WSL theo https://learn.microsoft.com/windows/wsl/install, mở Ubuntu (WSL) và làm như Linux. Đặt thư mục bộ kit trong ổ WSL (ví dụ `~/vibecode`), không để trong ổ `C:`.

## 3 bước bắt đầu

**Bước 0: Tải bộ kit về máy.** Bạn đang đọc trang GitHub của bộ kit (https://github.com/hoangcuong291101-pixel/vibecode-test-v5). Chọn một trong hai cách:

- **Cách dễ (không cần cài gì thêm):** bấm nút xanh **Code** ở đầu trang GitHub, chọn **Download ZIP**. Tải xong, bấm đúp tệp ZIP để giải nén, rồi chuyển thư mục vừa giải nén ra chỗ riêng của bạn (ví dụ `Documents`).
- **Cách dùng git** (nếu máy đã có git): mở Terminal, gõ `git clone https://github.com/hoangcuong291101-pixel/vibecode-test-v5.git vibecode` rồi Enter. Thư mục `vibecode` sẽ xuất hiện trong thư mục hiện tại.

Thư mục vừa tải về (có `README.md`, `AGENTS.md` và thư mục `kit` bên trong) chính là **thư mục gốc** của bạn: mọi dự án sẽ được tạo trong đó. Từ đây gọi tắt là "thư mục gốc".

1. **Cài AI của bạn.** Dùng **Claude Code** (`kit/adapters/claude/SETUP.md`) hoặc **Codex** (`kit/adapters/codex/SETUP.md`).
2. **Chọn mẫu.** Bấm đúp `kit/preview/index.html` để xem mẫu, chọn một mẫu và bấm **"Sao chép mã"** (hoặc cứ mô tả thẳng ý tưởng của bạn cho AI).
3. **Giao việc.** Dùng AI để **mở thư mục gốc** (bước chọn thư mục để làm việc; hoặc trong Terminal đã `cd` vào thư mục gốc, gõ `claude` hoặc `codex`), dán mã (hoặc gõ ý tưởng) rồi gửi. Hãy mở đúng thư mục gốc, đừng mở thư mục cha hay thư mục con.

## Cách làm việc với AI

1. **Bắt đầu (`bat-dau`):** Với ý tưởng mới, AI hỏi bạn toàn bộ nhu cầu trước, đề xuất thêm tính năng nên có, rồi cùng bạn chốt **danh sách tính năng**. Sau đó AI tạo dự án trong `projects/<tên>/` (tên tiếng Anh, AI sẽ báo bạn), cài đặt và mở ứng dụng kèm đường dẫn dùng thử.
2. **Thiết kế (`thiet-ke`):** Muốn thêm, sửa, bỏ tính năng hay đổi giao diện, cứ nói bằng tiếng Việt. AI hỏi vài câu ngắn để chốt yêu cầu, vẽ bản phác để bạn xem và góp ý trước khi viết code.
3. **Làm & Kiểm duyệt (`lam`):** AI tự viết kiểm thử, kiểm tra chéo, hoàn thiện tính năng và mở ứng dụng cho bạn kiểm tra trước khi chốt phiên bản.
4. **Sửa lỗi (`sua-loi`):** Thấy chỗ nào chạy sai, chỉ cần mô tả bạn đã bấm gì, thấy gì và mong đợi gì — AI tự tái hiện, sửa và kiểm tra lại.
5. **Tạm dừng & Làm tiếp:** Nói **"tạm dừng"** để AI lưu lại và tắt hết ứng dụng. Lần sau mở lại, nói **"làm tiếp"** để AI liệt kê dự án và làm tiếp đúng chỗ đang dở.
- Xem tiến độ hiện tại ở `projects/<tên>/specs/PLAN.md`. Hướng dẫn có hình: bấm đúp `kit/preview/huong-dan.html`. Đừng sửa gì trong `kit/`.

## Đưa lên mạng (`dua-len-mang`)

Muốn người khác mở được ứng dụng, nói **"đưa lên mạng"**. AI sẽ hỏi lại một lần rồi làm gần hết; bạn chỉ cần:
- Có hai tài khoản miễn phí: **GitHub** (github.com) và **Cloudflare** (cloudflare.com).
- Bấm vào đường dẫn AI gửi để đồng ý đăng nhập (riêng GitHub có thêm một mã để dán), và bấm **Cho phép** nếu máy hiện hộp thoại xin quyền. (Dự phòng: mở Terminal trong thư mục gốc và chạy `sh kit/tools/setup-accounts.sh`.)
- Khi chốt bản mới hoặc nói **"cập nhật lên mạng"**, AI tự cập nhật bản trực tuyến. Nói **"quay lại bản cũ"** để về phiên bản trước (dữ liệu trong ứng dụng không quay lại theo).
- Mã nguồn lưu trong kho GitHub **riêng tư**; ứng dụng thì ai có đường dẫn đều mở được.
