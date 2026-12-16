# Bộ kit AI thực chiến

Bộ kit này không phải một ứng dụng. Nó là bộ luật và công cụ giúp AI (Claude Code hoặc Codex) làm ứng dụng web tiếng Việt cho bạn. Bạn chỉ trò chuyện với AI trong khung chat, không cần biết code, không cần mở Terminal.

## Bắt đầu trong 3 bước

1. **Mở AI trong một thư mục trống.** Tạo một thư mục mới (ví dụ `Documents/vibecode`). Mở thư mục đó trong ứng dụng **Claude** (mục Code) hoặc **Codex**.
2. **Dán câu này vào khung chat rồi gửi:**

   ```
   Cài bộ kit https://github.com/hoangcuong291101-pixel/vibecode-test-v5 vào thư mục này và bắt đầu
   ```

   AI tự tải bộ kit vào đúng thư mục đang mở, kiểm tra máy và cài đặt. Khi AI hỏi xác nhận, bạn trả lời **"có"**. Khi máy hiện hộp thoại xin quyền, bấm **Cho phép**.
3. **Chọn chế độ và điểm bắt đầu.** AI giới thiệu 2 chế độ làm việc: **Nhanh** (mặc định) và **Chi tiết**. Muốn giữ Nhanh thì không cần trả lời gì. Sau đó bạn chọn một mẫu có sẵn (AI gửi đường dẫn xem mẫu), hoặc chọn dự án trống, hoặc nói ý tưởng để AI gợi ý mẫu gần nhất.

Muốn xem trước từng bước có ảnh chụp thật: mở `huong-dan/index.html` (sau khi cài).

Máy cần **macOS hoặc Linux** (Windows dùng WSL). Thiếu gì (Node.js, Python 3), AI sẽ báo và hướng dẫn từng bước ngắn.

## Dành cho AI: cài bộ kit (English, for the AI)

When the customer asks to install this kit from its GitHub link:
1. **Install into the folder that is open now** (the session's working folder). Never create a subfolder. If the folder already has `AGENTS.md` and `kit/`, skip to step 3. If it has other files, list them and ask before continuing.
2. **Download** (no git needed), after one short yes/no confirmation:
   `curl -fsSL https://codeload.github.com/hoangcuong291101-pixel/vibecode-test-v5/tar.gz/refs/heads/main | tar -xz --strip-components=1`
3. **Check the machine:** `node -v` (need ≥ 22.12) and `python3 --version`. If missing, give the customer 1–3 short click-only steps (download link, installer), then re-check yourself.
4. **Install the adapter:** tell the customer in one sentence that it adds the kit's roles, skills, guard hooks and permission settings to this folder, ask for one "có", then run it yourself: `sh kit/adapters/claude/install.sh` (Claude Code) or `sh kit/adapters/codex/install.sh` (Codex; also ask the customer to trust the folder and approve hooks with `/hooks`).
5. **Start now, in this session:** read `AGENTS.md`, `kit/RULES.md`, then follow `kit/workflows/bat-dau.md` from step 2 (work mode, then template or empty project). If the new roles or skills are not loaded yet in this session, play the roles in sequence as `AGENTS.md` allows. Tell the customer the guards will be fully active the next time they open this folder; do not ask them to restart now.

## Cách làm việc với AI

1. **Bắt đầu (`bat-dau`):** AI giới thiệu 2 chế độ (Nhanh / Chi tiết), bạn chọn mẫu hoặc dự án trống. AI tạo dự án trong `projects/<tên>/` (tên tiếng Anh, AI sẽ báo bạn), cài đặt và mở ứng dụng kèm đường dẫn dùng thử.
2. **Thiết kế (`thiet-ke`):** AI cho bạn xem mẫu đang có những gì, hỏi toàn bộ nhu cầu, đề xuất thêm tính năng nên có, rồi cùng bạn chốt **danh sách tính năng**. Sau đó AI vẽ bản phác để bạn xem, góp ý và duyệt trước khi viết code.
3. **Làm & Kiểm duyệt (`lam`):** AI viết test cho từng tính năng, viết code đến khi test đạt, kiểm duyệt rồi sửa một lượt, sau đó mở ứng dụng cho bạn kiểm tra trước khi chốt phiên bản.
   - **Nhanh (mặc định):** không test thao tác trình duyệt. 2 lượt kiểm duyệt: mã nguồn và ảnh chụp màn hình app thật. Ra sản phẩm nhanh, tốn ít token hơn.
   - **Chi tiết:** test cả thao tác trên trình duyệt, kiểm duyệt test trước khi code, 5 lượt kiểm duyệt. Chắc chắn hơn nhưng lâu hơn. Nói **"chi tiết"** lúc bắt đầu để chọn.
4. **Sửa lỗi (`sua-loi`):** Thấy chỗ nào chạy sai, chỉ cần mô tả bạn đã bấm gì, thấy gì và mong đợi gì — AI tự tái hiện, sửa và kiểm tra lại.
5. **Tạm dừng & Làm tiếp:** Nói **"tạm dừng"** để AI lưu lại và tắt hết ứng dụng. Lần sau mở lại, nói **"làm tiếp"** để AI liệt kê dự án và làm tiếp đúng chỗ đang dở.
- Xem tiến độ hiện tại ở `projects/<tên>/specs/PLAN.md`. Hướng dẫn có hình: bấm đúp `huong-dan/index.html`. Đừng sửa gì trong `kit/`.

<!-- Tạm ẩn với học viên: đưa lên mạng, gỡ, xoá dự án (AI vẫn làm được khi được nhờ).
## Đưa lên mạng (`dua-len-mang`)

Muốn người khác mở được ứng dụng, nói **"đưa lên mạng"**. AI sẽ hỏi lại một lần rồi làm gần hết; bạn chỉ cần:
- Có hai tài khoản miễn phí: **GitHub** (github.com) và **Cloudflare** (cloudflare.com).
- Bấm vào đường dẫn AI gửi để đồng ý đăng nhập (riêng GitHub có thêm một mã để dán), và bấm **Cho phép** nếu máy hiện hộp thoại xin quyền.
- Khi chốt bản mới hoặc nói **"cập nhật lên mạng"**, AI tự cập nhật bản trực tuyến. Nói **"quay lại bản cũ"** để về phiên bản trước (dữ liệu trong ứng dụng không quay lại theo).
- Mã nguồn lưu trong kho GitHub **riêng tư**; ứng dụng thì ai có đường dẫn đều mở được.
-->
