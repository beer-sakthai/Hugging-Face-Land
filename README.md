# Patchline

A full-stack engineering workspace combining a live backend data pipeline migration console, interactive D3 pipeline health telemetry, protobuf-grounded engineering design docs, a 38-tool Hugging Face Ecosystem & Design Studio, 3D spatial layout tooling, and automated workflow operations.

## Core Workspaces

- **Pipeline Health & Migration**: Cut over live dashboard data pipelines from Legacy REST v1 through Dual-Write Shadow parity checks to Unified Event Stream v2 with zero broken workflows. Includes an interactive D3 stage latency distribution & run breakdown chart (`PipelineHealthD3Panel`), live SLA budget inspection, SSE-streamed pipeline re-syncs, a persistent footer D3 latency sparkline, and bounded auto-retry on intermittent network failures.
- **Design Docs Studio**: Author engineering RFCs grounded in live repository Express controllers and Protobuf service definitions, with automated interface alignment scoring, one-click contract synchronization, and inline team review threads.
- **HF Ecosystem (38) & Live Hub**: Browse, filter, and assemble stacks across 38 Hugging Face ecosystem tools, inspect live Hugging Face Hub Models, Datasets, Spaces, and Daily Papers, and author YAML Model Card specifications in the HF Design Studio.
- **3D Spatial Studio & Family/Link Tree**: Iteratively resolve 3D room layout overlaps and clearance constraints with Three.js, and explore CSV-backed task dependencies and link trees.
- **Learn Hub, Dataset & Train, Inference Lab & Ops/QA**: Interactive 12-course Hugging Face curriculum tracker, Chapter 1 quiz, six-phase training blueprint, inference latency analytics, codebase audit tracker, and QA lab.
- **Server-Side AI Assistance**: Optional Gemini-backed pipeline diagnostics, RFC drafting/alignment review, and stack recommendations exposed through `/api/ai/*` (with deterministic offline/local fallbacks when `GEMINI_API_KEY` is not configured).

## Architecture

### Frontend
- **Stack**: React 19, TypeScript, Vite 7, Tailwind CSS v4, TanStack React Query, D3.js, Recharts, and Three.js.
- **Resilient API Client** (`src/lib/apiClient.ts` & `src/main.tsx`): Centralized `apiRequestJson` helper with `AbortController` timeouts, normalized error message extraction across flat/nested server envelopes, and React Query retry logic that skips `4xx` client errors while retrying transient `5xx` and network errors.

### Backend (`server.ts`)
- **Runtime**: Express 5 serving API routes, Server-Sent Events (SSE), and WebSockets (`/ws`), mounting Vite middleware in development and serving the compiled `dist/` bundle in production on port `3000`.
- **Durable Local Persistence** (`src/server/services/workspaceStateStore.ts`): Atomic temp-file-and-rename JSON persistence under `.data/` (gitignored) with strict namespace allowlisting and path-boundary enforcement. Preserves state across server restarts for:
  - `quick-actions` (maintenance mode, auto-retry toggle, bounded re-sync latency history)
  - `dashboard-migration` (active data source stage, work item statuses, workflow runs, parity audit log)
  - `design-docs` (RFC specs, interface syncs, review comments)
  - `hf-ecosystem` (saved stack builder selections)
- **PostgreSQL & Drizzle ORM** (`src/db/`): Relational persistence backing the Hugging Face Design Studio when database environment variables are configured.
- **Security & Observability** (`src/server/middleware/apiHardening.ts`):
  - `X-Request-Id` correlation headers on every request
  - Protective response headers (`X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, `X-DNS-Prefetch-Control`, with `x-powered-by` disabled)
  - Sliding-window rate limiting on `/api/ai` (24 req/min) and `/api/quick-actions/resync` (30 req/min)
  - Structured JSON `404` responses for unknown `/api/*` routes, `400` responses for malformed JSON bodies, and sanitized `500` error responses
  - Graceful `SIGTERM` and `SIGINT` shutdown closing active WebSockets and the HTTP server cleanly

## Key API Routes

| Prefix / Endpoint | Description |
| --- | --- |
| `GET /api/system/health` | Runtime uptime, persistence diagnostics, optional DB reachability, and integration readiness flags |
| `/api/dashboard-migration/*` | Pipeline stage cutover, parity sweeps, work-item status updates, and workflow verification |
| `/api/quick-actions/*` | Quick-action toggles (`GET`/`PATCH /state`) and SSE staged pipeline re-sync (`POST /resync`) |
| `/api/design-docs-studio/*` | Repository controller scanning, RFC CRUD, interface contract sync, and review comments |
| `/api/hf/ecosystem/*` | 38-tool ecosystem stack persistence and reset |
| `/api/hf/live/*` | Cached proxy for Hugging Face Hub Models, Datasets, Spaces, and Daily Papers |
| `/api/hf-design/*` | Model Card YAML studio persistence and RBAC-protected project endpoints |
| `/api/ai/*` | Rate-limited server-side Gemini endpoints for pipeline diagnosis, RFC assistance, and stack advice |
| `WS /ws?instanceId=...` | Real-time workflow execution status stream |

## Getting Started

### Prerequisites
- Node.js 20+
- npm

### Installation

```bash
npm install
```

### Environment Variables

Copy `.env.example` to `.env` and populate any optional server-side values (never expose secret keys to the browser):

```bash
cp .env.example .env
```

- `PORT` — Server port (defaults to `3000`)
- `GEMINI_API_KEY` — Optional server-side Gemini API key for live AI endpoints
- `HF_TOKEN` — Optional Hugging Face token for authenticated Hub/Inference calls
- `SQL_HOST`, `SQL_USER`, `SQL_PASSWORD`, `SQL_DB_NAME` — Optional PostgreSQL connection settings for Drizzle ORM

### Development

```bash
npm run dev
```

Open `http://localhost:3000` in your browser.

### Production Build & Preview

```bash
npm run build
npm run preview
```

## Testing & Verification

```bash
# Run unit tests (persistence store, API hardening, client resilience, domain engines)
npm test

# Lint codebase
npm run lint

# Type-check and build production bundle
npm run build
```

## Community & Standards

- [Contributing Guide](./CONTRIBUTING.md)
- [Code of Conduct](./CODE_OF_CONDUCT.md)
- [Accessibility Statement](./ACCESSIBILITY.md)
- [Security Policy](./SECURITY.md)
- [MIT License](./LICENSE.md)

