# UX Review Checklist

Check only judgment items:

- **End-to-end flows**: Primary user journeys in `specs/SPEC.md` complete naturally without dead ends or confusing hops.
- **Vietnamese copy**: All labels, placeholders, error messages, and button verbs ("Thêm việc", not "OK") are natural Vietnamese.
- **4 states**: Loading, empty (with helpful guidance), error (inline under fields + retry/recovery), and sending (`"Đang lưu..."`) work properly.
- **Feedback & safety**: Saving shows a clear toast; destructive actions require confirmation; lists sort newest first and paginate > 20 rows.
- **390px mobile**: Touch targets, forms, tables/lists, and drawers remain comfortable and usable on narrow screens.
