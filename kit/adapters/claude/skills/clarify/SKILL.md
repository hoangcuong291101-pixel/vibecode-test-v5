---
name: clarify
description: Turn a customer request into a discovery talk (all needs + AI suggestions), then short question rounds, a CONFIRM summary, or a 3-question bug report. Leader only.
---

# Clarify: from request to confirmed scope

For the Leader only (subagents never talk to the customer). Defaults (`RULES.md §2`) are applied silently without asking.

## 1. Before asking
- Read `specs/SPEC.md`, `specs/DESIGN.md`, `specs/PLAN.md`, and the matching module `SPEC.md`s. Never ask what is already clear.
- If everything is clear ("đổi chữ nút Lưu thành Cập nhật"), skip questions and send CONFIRM directly.
- Do not restate the request; start with one plain sentence ("Mình hiểu bạn muốn ...") then ask.

## 2. Discovery first (new app, new feature, Small/Large changes)
Goal: collect **all** of the customer's needs before any detail question. Skip for Very small changes and bug reports.
- **From a template:** First show what the app already has (app link from `Xem ở` + the template's feature list, 1 line each) and ask what to add, change or remove.
- **Listen:** Ask open questions in plain Vietnamese, no A/B/C yet, max 4 per message: who uses the app, the main job it must do, the daily steps today, what must be there on day one, anything they dislike in tools they use now. Let the customer talk freely; ask follow-ups until no new need appears.
- **Suggest:** Then send `**Mình đề xuất thêm**` with 2–5 numbered features the customer did not mention but similar apps usually need (1 everyday sentence each, why it helps). The customer keeps, drops, or changes each.
- **Agree on the list:** Send `**Danh sách tính năng**` (customer needs + accepted suggestions, 1 line each), `---`, then `"Danh sách đã đủ chưa? Bạn muốn thêm hay bỏ gì không?"`. Write the list in `specs/PLAN.md` (`Đang chờ`) if the project exists, and end the turn. Repeat until the customer says it is complete.
- Only after the list is agreed, move to §3 to settle details of each feature.

## 3. Question rounds (Vietnamese)
- **Max 4 questions per round**, ordered by impact. Each question has 1 everyday sentence and A/B/C options representing user-visible outcomes (never technical terms), with `(đề xuất)` on the standard choice:
  ```
  Mình hiểu bạn muốn thêm quản lý chi tiêu.
  ---
  **Câu hỏi**
  1. Mỗi khoản chi cần ghi những thông tin nào?
     A. Số tiền, ngày, danh mục, ghi chú (đề xuất)  B. Chỉ số tiền và ghi chú
  Trả lời 'ok' nếu đồng ý hết các đề xuất.
  ```
- **Data loss exception (classes C/D):** Add 1 extra question (does not count toward the 4) with the real row count, `"không khôi phục được"` when true, and keeping data as `(đề xuất)`. No answer = keep data and drop the task.
- **After 4 rounds** with open items: ask one yes/no fallback ("Phần còn lại mình chọn theo cách thường dùng, bạn đổi sau được").

## 4. Change size & CONFIRM (Stop 1)
Classify **Very small** (text/color/simple rule), **Small**, or **Large** (default if unsure).
- **Large / Small:** Send `**Bạn đã chốt**` (≤ 6 lines of customer choices, no defaults), `---`, then `"Mình bắt đầu thiết kế nhé?"`. For **Small**, add: `"Đây là thay đổi nhỏ, bạn có muốn xem bản phác trước không? A. Không (đề xuất)  B. Có"`.
- **Very small:** Send 1–3 lines under `**Bạn đã chốt**`, `---`, then `"Mình làm nhé?"` (merges Stop 1 and Stop 2).

## 5. Bug report (`sua-loi`)
Ask exactly **3 open questions** without options: (1) Bạn đã bấm/làm gì? (2) Màn hình hiện ra gì? (3) Bạn mong đợi gì?
