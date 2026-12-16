# Cài đặt Codex cho bộ kit

Codex là trợ lý AI của OpenAI (bản dòng lệnh CLI và ứng dụng Codex app): bạn nói tiếng Việt, nó tự viết và chạy code trong thư mục `vibecode/`. Kit chạy trên **macOS và Linux; Windows dùng WSL** (xem `README.md` ở thư mục `vibecode`, mục "Chuẩn bị").

Có hai nơi để gõ, đừng nhầm: **Terminal** (cửa sổ gõ lệnh của máy; các bước 1 và 2) và **khung chat của Codex** (bước 3 trở đi). Lệnh `sh ...`, `npm ...` chỉ gõ ở Terminal (ngoại lệ: `/hooks` ở bước 3).

> **Cách dễ hơn:** làm theo mục "Bắt đầu trong 3 bước" ở `README.md` (dán link bộ kit cho AI, AI tự cài, bạn không cần mở Terminal). Trang này là cách cài tay, dùng khi cách dễ gặp trục trặc.

## 3 bước (làm một lần, đúng thứ tự)

1. **Chuẩn bị.** Làm mục "Chuẩn bị" trong `README.md` ở thư mục `vibecode` (Node.js 24 LTS, tối thiểu 22.12, kiểm tra bằng `node -v`; Python 3; cách mở Terminal trong thư mục). Rồi cài Codex CLI, trong Terminal gõ:

   ```
   curl -fsSL https://chatgpt.com/codex/install.sh | sh
   ```

   Cài xong, mở Terminal mới và gõ `codex --version` để kiểm tra. Cách khác (npm, Homebrew) và đăng nhập: xem https://learn.chatgpt.com/docs/codex/cli. Dùng Codex app thì cài theo trang đó, nhưng vẫn chạy lệnh ở bước 2 trong Terminal.
2. **Chạy lệnh cài kit.** **Trước khi mở Codex**, trong Terminal đứng trong thư mục `vibecode/` (thư mục chứa `kit/` và `AGENTS.md`) và gõ **một lệnh**:

   ```
   sh kit/adapters/codex/install.sh
   ```

   Lệnh chép 8 vai trò AI vào `.codex/agents/`, kỹ năng của Trưởng nhóm vào `.agents/skills/`, hook bảo vệ vào `.codex/hooks/`, rồi tạo hoặc gộp `.codex/config.toml` và `.codex/hooks.json`. Chạy lại nhiều lần cũng an toàn. Hãy cài xong rồi mới làm việc, vì trong lúc đang làm Codex có thể không cho đổi `.codex` và `.agents`.
3. **Mở Codex trong `vibecode/`.** Vẫn đứng trong `vibecode/`, gõ `codex` (hoặc mở thư mục `vibecode/` trong Codex app). Rồi:
   - Khi Codex hỏi có **tin tưởng thư mục này không**, chọn **tin tưởng (trust)**. Không thì cấu hình và hook của kit không chạy.
   - Gõ `/hooks` trong khung chat và **duyệt (approve)** các hook của kit (chạy lại lệnh cài thì phải duyệt lại).
   - Chọn mức suy nghĩ (effort) bình thường, **KHÔNG chọn "Ultra"**: Ultra cho nhiều vai chạy cùng lúc, kit cần từng vai làm một.

Khi AI xin chạy lệnh, máy hiện hộp thoại xin quyền: bạn bấm **Cho phép** (chọn "cho phép trong phiên" nếu có, để đỡ bị hỏi lại).

Xong. Cách dùng kit (chọn mẫu, dán mã, giao việc): xem `README.md` ở thư mục `vibecode`.

## Chọn mô hình (model)

Kit gợi ý sẵn model cho từng vai (`gpt-6.2-sol`, riêng `researcher` dùng `gpt-6.1-terra`). Riêng Trưởng nhóm dùng model bạn chọn khi mở Codex; nên chọn `gpt-6.2-sol`. Model `gpt-6.1-terra` cần Codex CLI bản 0.159.0 trở lên.

## Mở ứng dụng khi làm việc

Trưởng nhóm tự mở ứng dụng bằng `sh scripts/dev-open.sh` (chạy máy chủ ngầm bằng `nohup`, ghi log ở `.kit/server.log`). Codex có thể hỏi bạn duyệt lệnh này, hoặc hỏi duyệt khi mở trình duyệt; hãy duyệt (cho phép chạy ngoài sandbox khi Codex hỏi, vì sandbox có thể dọn tiến trình nền). Ứng dụng tự tắt sau khoảng 30 phút bỏ không; mở lại bằng `sh scripts/dev-open.sh`. Cổng của ứng dụng do kit tự chọn (từ 8787 đến 8799); Codex gửi bạn đường dẫn để bấm vào. Trong Codex app (ChatGPT), đường dẫn mở ngay trong trình duyệt tích hợp; không mở được thì chép dán vào Chrome. Muốn nghỉ thì nói "tạm dừng": Codex chạy `sh kit/tools/stop-all.sh` để tắt hết ứng dụng và tiến trình nền (lệnh này cũng cần xin chạy ngoài sandbox, như `dev-open.sh` và lệnh đăng nhập); lần sau nói "làm tiếp". Nếu bạn đã chép thư mục `vibecode` ra chỗ riêng, hãy luôn chạy lại lệnh cài ở bước 2 sau mỗi lần cập nhật bộ kit.

## Lưu phiên bản và đưa lên mạng

Khi Trưởng nhóm lưu phiên bản (`git commit`, `git tag`) hoặc đẩy lên GitHub và Cloudflare (`git push`, `gh`, `wrangler`), Codex sẽ hiện **hộp thoại xin duyệt**. Đây là **hạn chế của nền tảng Codex**, không phải lỗi của kit: thư mục `.git` của dự án chỉ đọc trong sandbox của Codex, và `git push`, `gh`, `wrangler` cần mạng. Cách duyệt: đọc lệnh, nếu đúng việc bạn vừa nhờ thì chọn đồng ý (cho phép); chọn cho phép lệnh cùng loại trong phiên nếu Codex có lựa chọn đó, để đỡ bị hỏi lại. Đừng đồng ý các lệnh có `--force`, `reset --hard` hay `clean`: kit đã chặn chúng. Khi đưa ứng dụng lên mạng hoặc gỡ khỏi mạng, AI chạy `node kit/tools/cloud.mjs ...` (cần mạng nên xin chạy ngoài sandbox); bạn bấm duyệt, và kit chỉ chạy sau câu "có" của bạn. Việc đăng nhập GitHub và Cloudflare do AI tự làm; bạn chỉ bấm vào đường dẫn AI gửi rồi bấm đồng ý (GitHub có thêm một mã để dán). Vì lệnh đăng nhập (`setup-accounts.sh --ai`) chạy nền qua nhiều lượt, Trưởng nhóm sẽ xin chạy nó ngoài sandbox (như `dev-open.sh`); hãy cho phép. Đầu ra `npx wrangler whoami` báo "not authenticated" nghĩa là chưa đăng nhập, dù lệnh không báo lỗi.

## Gặp lỗi?

- **`command not found`** hoặc báo không tìm thấy tệp: chưa cài Codex/Node.js, hoặc bạn chưa đứng trong thư mục `vibecode/`; dùng `cd` để vào đúng thư mục.
- **`BLOCKED: one subagent at a time`**: bình thường, Codex đang chờ vai trước làm xong. Kẹt quá 1 giờ thì tự hết; hoặc bảo Codex xoá tệp `.kit/agent-running` nằm ngay trong thư mục `vibecode/` (không phải thư mục `.kit` trong `projects/<tên>/`; thư mục `.kit` chứa cờ của hook như `allow-test-edit` và `agent-running`).
- **`BLOCKED: ... may not write ...`**: bình thường, hook giữ đúng phân quyền ghi tệp (Trưởng nhóm chỉ ghi hồ sơ trong `docs/`, mỗi vai chỉ ghi phần của mình, `kit/` chỉ đọc).
- **`BLOCKED: ... is not one of the kit roles`**: bình thường, chỉ 8 vai của kit được phép làm subagent.
- **`BLOCKED: the subagent prompt must be a brief`** hoặc `Round 3`: bình thường, mỗi lần giao việc phải có dòng `Brief:` và `Round:`, và review chỉ chạy 1 lượt, không làm lại quá 2 lượt.
- **Hook không chạy**: kiểm tra đã chọn trust cho thư mục, đã duyệt bằng `/hooks`, và máy có `python3`.
- **Codex không tách vai riêng**: cập nhật Codex lên bản mới, hoặc dùng Claude Code.

## Chưa kiểm chứng

- Hook SessionStart/SessionEnd trên Codex chưa được kiểm; vòng canh 30 phút là dự phòng.
- Kit chưa được thử trên Codex thật với hook và cấu hình mới này. Bạn là người thử đầu tiên: gặp lỗi gì, hãy ghi lại để chỉnh kit.
- Codex không báo vai nào đang chạy trong từng lệnh ghi tệp. Hook phân biệt Trưởng nhóm với vai phụ bằng tệp `.kit/agent-running` (ghi lúc vai phụ bắt đầu). Nếu Codex không gọi hook lúc vai phụ bắt đầu hoặc không cho biết tên vai, hook chỉ chặn ghi vào `kit/`, còn phân quyền theo vai dựa vào luật trong `AGENTS.md` và `kit/RULES.md`.
- Tài liệu Codex nói tệp cấu hình của từng vai không đổi được chế độ sandbox của phiên chính, nên các vai chỉ đọc (reviewer, debugger, researcher) được giữ không ghi bằng hook chứ không bằng sandbox.
- Nếu một vai phụ bị lỗi giữa chừng, tệp `.kit/agent-running` có thể còn sót tới 1 giờ; trong thời gian đó Trưởng nhóm bị coi là vai phụ đó. Xoá tệp này nếu gặp chuyện lạ.
