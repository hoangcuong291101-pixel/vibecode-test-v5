# Bộ kit AI thực chiến

Bộ kit này không phải một ứng dụng. Nó là bộ luật và công cụ giúp AI (Claude Code hoặc Codex) làm ứng dụng web tiếng Việt cho bạn. Bạn chỉ trò chuyện với AI trong khung chat, không cần biết code, không cần mở Terminal.

## Bắt đầu trong 3 bước

1. **Mở AI trong một thư mục trống.** Tạo một thư mục mới (ví dụ `Documents/vibecode`). Mở thư mục đó trong ứng dụng **Claude** (mục Code) hoặc **Codex**.
2. **Dán câu này vào khung chat rồi gửi:**

   ```
   Cài bộ kit https://github.com/hoangcuong291101-pixel/vibecode-test-v5 vào thư mục này và bắt đầu
   ```

   AI tự tải bộ kit vào đúng thư mục đang mở, kiểm tra máy và cài đặt. Khi AI hỏi xác nhận, bạn trả lời **"có"**. Khi máy hiện hộp thoại xin quyền, bấm **Cho phép**.
3. **Nói ý tưởng của bạn**, ví dụ "làm app quản lý chi tiêu gia đình". Bạn cũng có thể xem mẫu có sẵn trước (AI sẽ gửi đường dẫn) rồi chọn một mẫu.

Máy cần **macOS hoặc Linux** (Windows dùng WSL). Thiếu gì (Node.js, Python 3), AI sẽ báo và hướng dẫn từng bước ngắn.

## Dành cho AI: cài bộ kit (English, for the AI)

When the customer asks to install this kit from its GitHub link:
1. **Install into the folder that is open now** (the session's working folder). Never create a subfolder. If the folder already has `AGENTS.md` and `kit/`, skip to step 3. If it has other files, list them and ask before continuing.
2. **Download** (no git needed), after one short yes/no confirmation:
   `curl -fsSL https://codeload.github.com/hoangcuong291101-pixel/vibecode-test-v5/tar.gz/refs/heads/main | tar -xz --strip-components=1`
3. **Check the machine:** `node -v` (need ≥ 22.12) and `python3 --version`. If missing, give the customer 1–3 short click-only steps (download link, installer), then re-check yourself.
4. **Install the adapter:** tell the customer in one sentence that it adds the kit's roles, skills, guard hooks and permission settings to this folder, ask for one "có", then run it yourself: `sh kit/adapters/claude/install.sh` (Claude Code) or `sh kit/adapters/codex/install.sh` (Codex; also ask the customer to trust the folder and approve hooks with `/hooks`).
5. **Start now, in this session:** read `AGENTS.md`, `kit/RULES.md`, then follow `kit/workflows/bat-dau.md`. If the new roles or skills are not loaded yet in this session, play the roles in sequence as `AGENTS.md` allows. Tell the customer the guards will be fully active the next time they open this folder; do not ask them to restart now.
6. Send the template gallery as a link (`kit/preview/index.html`) and ask for their idea.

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
- Bấm vào đường dẫn AI gửi để đồng ý đăng nhập (riêng GitHub có thêm một mã để dán), và bấm **Cho phép** nếu máy hiện hộp thoại xin quyền.
- Khi chốt bản mới hoặc nói **"cập nhật lên mạng"**, AI tự cập nhật bản trực tuyến. Nói **"quay lại bản cũ"** để về phiên bản trước (dữ liệu trong ứng dụng không quay lại theo).
- Mã nguồn lưu trong kho GitHub **riêng tư**; ứng dụng thì ai có đường dẫn đều mở được.
