# UI Review Checklist

Check only judgment items (token/css/`data-test`/overflow rules are enforced by `verify`):

- **Sketch & DESIGN match**: Smoke screenshots (`test-results/`) match `specs/DESIGN.md` and `sketch/` layout, hierarchy, and visual mood.
- **Light & dark contrast**: Text, borders, badges, and primary/danger buttons remain readable in both light and dark modes.
- **Shell & forms**: Full-screen `AppLayout` sidebar grouping is clear; edit forms use `RightSheet` or full page (not cramped modals).
- **Auth split screen**: Login/register uses desktop split layout (primary intro band + form) and stacks cleanly at 390px.
- **Visual polish**: Spacing, alignment, typography, and motion feel consistent; no clipped text or overlapping controls.
