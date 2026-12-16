# Test Review Checklist

Check only judgment items (machine rules are enforced by `npm run check`):

- **Rule alignment**: Each R/U test verifies the rule's actual behavior, not a trivial proxy.
- **Boundary values**: Min/max lengths, numeric/date/page boundaries, and off-by-one edges are covered.
- **Error branches**: 400/401/403/404/409 paths assert status and exact Vietnamese error message.
- **Auth & isolation**: Permissions per role are tested; cross-user/workspace read and write are blocked.
- **Invalid inputs**: Empty/whitespace, wrong type, oversized, and malformed inputs are tested.
- **Fails on bug**: Assertions are strict enough to go red on wrong code; never mock the target behavior.
- **Config edits**: Any change to tsconfig, lint, or test config has a valid, documented reason.
