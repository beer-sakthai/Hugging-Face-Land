# Accessibility Statement & Guidelines

**Patchline** is committed to providing an accessible experience for all engineers, reviewers, and contributors, aiming to align with the **Web Content Accessibility Guidelines (WCAG) 2.1 Level AA**.

## Accessibility Practices in Patchline

- **Semantic Landmarks & Native Controls**: Views use native HTML landmarks (`<main>`, `<nav>`, `<footer>`) and native interactive elements (`<button>`, `<input>`, `<select>`, `<label>`) rather than clickable generic containers.
- **Keyboard Navigation**:
  - Global workspace navigation supports keyboard focus and `⌘K` / `Ctrl+K` Command Palette quick-jump.
  - The footer D3 pipeline latency sparkline supports `ArrowLeft` and `ArrowRight` keyboard inspection across the last 10 runs.
  - Interactive Pipeline Health stage controls expose focusable buttons alongside D3 chart visualizations.
- **Non-Color Status Cues & Contrast**: Pipeline states (`Synced`, `Reconnecting`, `Offline`), SLA health (`Healthy`, `Elevated`, `Degraded`), and migration statuses always pair color indicators with explicit text labels and accessible `role="status"` / `aria-label` descriptions on a high-contrast dark obsidian palette.
- **Assistive Technology Metadata**: Icon-only buttons, status indicators, and SVG charts include descriptive `aria-label` or `role="img"` summaries.

## Known Limitations & Alternatives

- **3D Spatial Studio (Three.js/WebGL)**: Spatial 3D canvas interactions rely on pointer/viewport controls; numeric coordinate controls and iterative solver actions are provided in standard DOM controls alongside the canvas.
- **Dense Data Visualizations (D3/Recharts)**: While summary metrics and stage inspectors are exposed as accessible DOM controls, full tabular CSV/JSON export or detailed screen-reader narration for every chart point is an ongoing improvement area.

## Reporting an Accessibility Issue

If you encounter a keyboard trap, missing screen-reader label, focus visibility problem, or contrast issue, please open a report using the **[Accessibility Issue Template](./.github/ISSUE_TEMPLATE/accessibility_report.md)**.

Helpful details to include:
- The workspace or component where the barrier occurred
- Assistive technology and browser/OS combination (e.g., NVDA, VoiceOver, JAWS, keyboard-only)
- What you expected to happen and what happened instead

## Contributor Accessibility Checklist

When submitting UI changes to Patchline:

- [ ] Interactive controls use native `<button>`, `<a href>`, `<input>`, or `<select>` elements
- [ ] All icon-only controls have clear, specific `aria-label` attributes
- [ ] Full keyboard navigation works (`Tab`, `Shift+Tab`, `Enter`, `Space`, `Escape` for overlays/dialogs) with visible focus rings
- [ ] Status, errors, and chart insights do not rely on color alone
- [ ] Form inputs have associated `<label>` elements and clear error messages
