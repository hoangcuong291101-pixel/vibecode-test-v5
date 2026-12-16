# Cài đặt Claude Code cho bộ kit

Claude Code là trợ lý AI chạy trên máy bạn: bạn nói tiếng Việt, nó tự viết và chạy code trong thư mục `vibecode/`. Kit chạy trên **macOS và Linux; Windows dùng WSL** (xem `README.md` ở thư mục `vibecode`, mục "Chuẩn bị").

Có hai nơi để gõ, đừng nhầm: **Terminal** (cửa sổ gõ lệnh của máy; các bước 1 và 2) và **khung chat của Claude Code** (sau khi bạn gõ `claude`; bước 3 trở đi). Lệnh `sh ...`, `npm ...` chỉ gõ ở Terminal.

> **Cách dễ hơn:** làm theo mục "Bắt đầu trong 3 bước" ở `README.md` (dán link bộ kit cho AI, AI tự cài, bạn không cần mở Terminal). Trang này là cách cài tay, dùng khi cách dễ gặp trục trặc.

## 3 bước (làm một lần)

1. **Chuẩn bị.** Làm mục "Chuẩn bị" trong `README.md` ở thư mục `vibecode` (Node.js 24 LTS, tối thiểu 22.12, kiểm tra bằng `node -v`; Python 3; cách mở Terminal trong thư mục). Rồi cài Claude Code, trong Terminal gõ:

   ```
   curl -fsSL https://claude.ai/install.sh | bash
   ```

   Cài xong, **mở Terminal mới** và gõ `claude --version` để kiểm tra. Lệnh lỗi hoặc cách khác (Homebrew...): xem https://code.claude.com/docs/en/setup. Dùng Claude Code bản mới (giới hạn số subagent cần v2.1.217 trở lên).
2. **Chạy lệnh cài kit.** Mở Terminal đứng trong thư mục `vibecode/` (thư mục chứa `kit/` và `AGENTS.md`) và gõ **một lệnh**, chưa mở `claude`:

   ```
   sh kit/adapters/claude/install.sh
   ```

   Lệnh chép 8 vai trò AI vào `.claude/agents/`, kỹ năng của Trưởng nhóm vào `.claude/skills/`, hook bảo vệ vào `.claude/hooks/`, rồi tạo hoặc gộp `.claude/settings.json` và `CLAUDE.md`. Chạy lại nhiều lần cũng an toàn.
3. **Mở Claude Code trong `vibecode/`.** Vẫn đứng trong `vibecode/`, gõ `claude`, Enter, đăng nhập theo hướng dẫn. Nếu `claude` đang mở từ trước khi chạy bước 2, gõ `/exit` rồi `claude` lại để nhận cấu hình mới.

Khi AI xin chạy lệnh, máy hiện hộp thoại xin quyền: bạn bấm **Cho phép**. Khi cần đăng nhập GitHub và Cloudflare, AI tự làm; bạn chỉ bấm vào đường dẫn AI gửi rồi bấm đồng ý (GitHub có thêm một mã để dán). Trong ứng dụng Claude (desktop), đường dẫn mở ngay trong ô **Browser** tích hợp; không mở được thì chép đường dẫn dán vào Chrome. Muốn nghỉ thì nói "tạm dừng": AI tắt hết ứng dụng và tiến trình nền; lần sau nói "làm tiếp".

Bạn đã chép thư mục `vibecode` ra chỗ riêng của bạn thì luôn chạy lại lệnh ở bước 2 sau mỗi lần cập nhật bộ kit: lệnh cài đồng bộ lại hook và kỹ năng.

Khi Claude hỏi xin quyền chạy lệnh, chọn **Yes** (cho phép); hook của kit vẫn chặn những việc không đúng luật. Việc đưa lên mạng và gỡ khỏi mạng chạy bằng `node kit/tools/cloud.mjs`: lớp giữ ở đây là câu hỏi của Trưởng nhóm trong chat (bạn trả lời "có") và hook chặn `deploy`/`remove` khi không có cờ cho phép. Lớp chặn thật là câu "có" của bạn và cờ mà hook kiểm; máy có thể không hiện hộp thoại cho các lệnh này.

Xong. Cách dùng kit (chọn mẫu, dán mã, giao việc): xem `README.md` ở thư mục `vibecode`.

## Gặp lỗi?

- **`claude: command not found`**: chưa cài Claude Code, hoặc cần mở lại Terminal.
- **Lệnh cài kit báo không tìm thấy tệp**: bạn chưa đứng trong thư mục `vibecode/`; dùng `cd` để vào đúng thư mục.
- **Claude không làm theo kit**: gõ "Hãy đọc AGENTS.md và làm theo".
- **Claude bị chặn khi sửa test**: đó là hook bảo vệ, bình thường. Claude sẽ tự sửa code cho đúng test.
- **Claude không chịu dừng vì test đỏ**: bình thường, Trưởng nhóm phải giao cho vai làm lại (tối đa 2 lượt) hoặc cô lập test lỗi; nếu quá lâu, bảo nó "báo cáo lỗi còn lại bằng tiếng Việt".
- **`BLOCKED: one subagent at a time`**: bình thường, nó đang chờ vai trước làm xong. Kẹt quá 1 giờ thì tự hết; hoặc bảo Claude xoá tệp `.kit/agent-running` nằm ngay trong thư mục `vibecode/` (không phải thư mục `.kit` trong `projects/<tên>/`; thư mục `.kit` chứa cờ của hook như `allow-test-edit` và `agent-running`).
- **`BLOCKED: ... may not write ...`**: bình thường, hook giữ đúng phân quyền ghi tệp (Trưởng nhóm chỉ ghi hồ sơ trong `docs/`, mỗi vai chỉ ghi phần của mình, `kit/` chỉ đọc). Claude sẽ giao việc cho đúng vai.
- **`BLOCKED: ... is not one of the kit roles`**: bình thường, chỉ 8 vai của kit được phép làm subagent.
- **`BLOCKED: the subagent prompt must be a brief`** hoặc `Round 3`: bình thường, mỗi lần giao việc có dòng `Brief:` và `Round:`, và review chỉ chạy 1 lượt, không làm lại quá 2 lượt.
- **Máy không có `python3`**: hook sẽ không chạy; cài Python 3 (xem "Chuẩn bị") rồi chạy lại lệnh cài kit.

---

Hook bảo vệ test dựa trên ý tưởng của dự án karanb192/claude-code-hooks (giấy phép MIT): xem `kit/LICENSES/claude-code-hooks.LICENSE`.
