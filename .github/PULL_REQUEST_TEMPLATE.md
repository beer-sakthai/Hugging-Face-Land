<!-- PR Title Format (required by PR Lint): start with feat:, fix:, docs:, refactor:, test:, ci:, or chore: (e.g. "feat(ui): add theme colors") -->

## Summary
Briefly describe what this pull request changes and why.

## Related Issues
Closes #

## Verification
- [ ] `npm run lint` passes with zero errors
- [ ] `npm test` passes (and new logic includes unit tests)
- [ ] `npm run build` succeeds cleanly

## Accessibility Checklist (for UI changes)
- [ ] Native interactive elements (`<button>`, `<a>`, `<input>`, `<select>`) are used
- [ ] Icon-only controls and charts include descriptive `aria-label` or accessible text
- [ ] Keyboard navigation and visible focus indicators work end to end
- [ ] Status and error states are conveyed with text, not color alone

## Security & Privacy
- [ ] No secrets, API keys, or `.env` files are included in this PR
- [ ] Server-side inputs are validated and error payloads avoid leaking stack traces
