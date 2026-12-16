# follow-ups (frontend): kiểm bằng máy

- U1 · test: U1 màn `/follow-ups` render 4 tab Hôm nay/Quá hạn/Sắp tới/Đã xong kèm số đếm, bấm tích xong ngay trên dòng, hạn quá hiển thị badge/màu đỏ → `tests/follow-ups-ui.test.ts`, `screens/FollowUpsScreen.tsx`
- U2 · test: U2 mở sheet thêm nhắc từ `/follow-ups` hoặc `/contacts/:id` (điền sẵn khách); sidebar hiển thị số việc quá hạn + hôm nay → `tests/follow-ups-ui.test.ts`, `components/FollowUpSheet.tsx`
- lint: `npm run ui-lint` đạt 0 FAIL
