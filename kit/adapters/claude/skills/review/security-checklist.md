# Security Review Checklist

Check only judgment items (SQL concatenation/secrets in git are checked by `check`/release):

- **Role authorization**: Every endpoint enforces the exact role permissions defined in `specs/SPEC.md` (not just authentication).
- **Cross-user isolation**: Queries/mutations filter by `user_id` or workspace membership; accessing another user's record returns `404`/`403`.
- **Input & state trust**: Server never trusts client-sent `user_id`, `role`, prices, or status transitions without business-rule validation.
- **Sensitive data exposure**: API responses and logs omit password hashes, tokens, internal stack traces, and unneeded `user_id` fields.
- **Auth & session safety**: Cookies/tokens, password hashing, and rate/abuse guards on sensitive routes have no obvious bypass.
