# Contributing to Patchline

Thank you for your interest in contributing to **Patchline**. Every bug report, documentation improvement, test case, and pull request helps make the project stronger.

Please read our [Code of Conduct](./CODE_OF_CONDUCT.md) before participating.

## Ways to Contribute

- **Report Bugs**: Open a GitHub issue with clear reproduction steps, expected vs. actual behavior, and relevant logs (never include secrets or API keys).
- **Suggest Enhancements**: Propose improvements to workspaces, D3 visualizations, API endpoints, or persistence layers with clear user motivation.
- **Submit Pull Requests**: Fix bugs, add unit tests, improve accessibility, or build new features.
- **Improve Documentation**: Clarify setup steps, architecture notes, or API contracts in `README.md`.

## Local Development Setup

### Prerequisites
- Node.js 20+
- npm

### Getting Started

1. Fork the repository and clone your fork locally.
2. Install dependencies:

   ```bash
   npm install
   ```

3. Copy the environment template and configure any optional server-side variables:

   ```bash
   cp .env.example .env
   ```

4. Start the full-stack development server (Express 5 + Vite on port `3000`):

   ```bash
   npm run dev
   ```

5. Open `http://localhost:3000` in your browser.

## Development Workflow & Quality Checks

Before opening a pull request, run all verification checks locally and ensure they pass cleanly:

```bash
# Run unit tests (Node built-in test runner via tsx)
npm test

# Lint TypeScript and React code
npm run lint

# Type-check and compile the production bundle
npm run build
```

## Coding Guidelines

- **TypeScript Strictness**: Keep new modules strictly typed. Prefer pure, decoupled logic in `src/lib/` or `src/server/services/` with matching `*.test.ts` unit tests.
- **API & Frontend Resilience**:
  - Validate request payloads on the server with `zod`.
  - Use `apiRequestJson` (`src/lib/apiClient.ts`) for frontend JSON API calls so timeouts and error envelopes are handled consistently.
  - Keep sensitive credentials (`GEMINI_API_KEY`, `HF_TOKEN`, database credentials) strictly server-side—never expose them in client bundles or commit `.env` files.
- **Persistence**: Any new local disk-backed state should go through `workspaceStateStore` (`src/server/services/workspaceStateStore.ts`) using allowlisted namespaces inside `.data/`.
- **Styling & Accessibility**: Use Tailwind CSS classes consistent with the existing theme tokens, semantic HTML elements (`<button>`, `<nav>`, `<main>`), and clear `aria-label` attributes on icon-only controls.

## Pull Request Process

1. Create a descriptive branch from `main` (e.g. `feat/pipeline-export` or `fix/rate-limit-header`).
2. Keep pull requests focused on a single concern and include unit tests for new logic or bug fixes.
3. Update `README.md` if you add or change API routes, environment variables, or scripts.
4. Reference any related issue numbers in your PR description (e.g. `Closes #123`).
5. Address review feedback promptly; once approved and all checks pass, maintainers will merge your PR.

## License

By contributing to Patchline, you agree that your contributions will be licensed under the project's [MIT License](./LICENSE.md).
