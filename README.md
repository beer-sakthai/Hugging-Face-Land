<div align="center">

<img src="assets/patchline-banner.jpg" alt="Patchline — Obsidian & Precious Metals Engineering Telemetry Platform" width="100%" />

# ⚡ Patchline

### *Where live data pipelines, D3 telemetry, protobuf RFCs, 3D spatial layouts, and 38 Hugging Face tools live under one obsidian roof.* ✨

<p>
  <img src="https://img.shields.io/badge/CI-Lint%20%7C%2095%20Tests%20%7C%20Build-d9a73e?style=for-the-badge&logo=githubactions&logoColor=050505" alt="CI Status" />
  <img src="https://img.shields.io/badge/Node.js-22%20LTS-151310?style=for-the-badge&logo=nodedotjs&logoColor=f5d887" alt="Node 22" />
  <img src="https://img.shields.io/badge/Bun-Lockfile%20Ready-151310?style=for-the-badge&logo=bun&logoColor=f5d887" alt="Bun Ready" />
  <img src="https://img.shields.io/badge/React-19-151310?style=for-the-badge&logo=react&logoColor=e8ecf2" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-5.9-151310?style=for-the-badge&logo=typescript&logoColor=e8ecf2" alt="TypeScript 5.9" />
  <img src="https://img.shields.io/badge/D3.js-v7-151310?style=for-the-badge&logo=d3dotjs&logoColor=e59363" alt="D3 v7" />
  <img src="https://img.shields.io/badge/Express-5-151310?style=for-the-badge&logo=express&logoColor=e8ecf2" alt="Express 5" />
  <img src="https://img.shields.io/badge/Accessibility-WCAG%202.1%20AA-d9a73e?style=for-the-badge" alt="WCAG 2.1 AA" />
  <a href="./LICENSE.md"><img src="https://img.shields.io/badge/License-MIT-e59363?style=for-the-badge" alt="MIT License" /></a>
</p>

</div>

---

## 📊 Repository Status Bar

| Module | Status | Progress | Highlights |
| --- | --- | --- | --- |
| 🔄 **Pipeline Health & Migration** | 🟢 Live | `██████████` 100% | D3 ridgeline/boxplot distributions, Stream v2 cutover, SSE re-sync |
| 🔶 **Sparkline Heuristic Alert** | 🟢 Live | `██████████` 100% | Copper pulse alert when last-3-run average exceeds `1.2s` |
| 📐 **Design Docs Studio** | 🟢 Live | `██████████` 100% | Live Express + Protobuf scanner, drift sync & review threads |
| 🤗 **HF Ecosystem & Design Studio** | 🟢 Live | `██████████` 100% | 38-tool stack builder, live Hub proxy & YAML Model Cards |
| 🧊 **3D Spatial & Link Tree** | 🟢 Live | `██████████` 100% | Three.js overlap solver + CSV dependency explorer |
| 🛡️ **Full-Stack Persistence & Hardening** | 🟢 Live | `██████████` 100% | Atomic `.data/` store, rate limits, `X-Request-Id`, health check |
| 🧪 **Automated Quality Gate** | 🟢 Passing | `██████████` 95/95 | Unit tests (`tsx --test`), ESLint, TypeScript & Vite build |

---

## 🖼️ Live Workspace Preview

<div align="center">
  <img src="assets/patchline-dashboard.png" alt="Patchline Pipeline Health D3 Distribution & Backend Migration Dashboard" width="100%" />
  <p><em>Pipeline Health D3 per-stage latency distributions, live SLA inspector, and zero-downtime REST v1 → Stream v2 cutover console.</em></p>
</div>

---

## 🚀 Core Workspaces & Fun Highlights

- **📈 Pipeline Health & Backend Migration**: Cut over live dashboard data pipelines from Legacy REST v1 → Dual-Write Shadow → Unified Event Stream v2 with zero broken workflows. Includes an interactive D3 stage latency distribution & run breakdown chart (`PipelineHealthD3Panel`), live SSE re-sync progress, bounded auto-retry on network blips, and a **copper-pulsing footer sparkline alert** (`FooterResyncSparkline`) that fires automatically whenever the last 3 runs average above `1.2s`.
- **📝 Design Docs Studio**: Draft engineering RFCs grounded directly in live repository Express controllers and Protobuf service definitions—complete with automated alignment scoring, one-click contract sync, and team review threads.
- **🤗 Hugging Face Ecosystem (38) & Live Hub**: Filter, search, and assemble production stacks across 38 Hugging Face tools, browse live Hub Models, Datasets, Spaces, and Daily Papers, and author YAML Model Cards in the HF Design Studio.
- **🧊 3D Spatial Studio & 🌳 Family/Link Tree**: Watch Three.js iteratively untangle overlapping room layouts to 100% spec match, or explore CSV-backed dependency graphs.
- **🎓 Learn Hub, 🏋️ Dataset & Train, ⚡ Inference Lab & 🧪 Ops/QA**: Track 12 Hugging Face courses, take the interactive Chapter 1 quiz, tune six-phase training blueprints, inspect inference latency curves, and triage QA/audit tickets.
- **🤖 Server-Side AI Sidekick**: Optional Gemini-powered pipeline diagnosis, RFC drafting/alignment reviews, and ecosystem stack recommendations via `/api/ai/*` (with snappy local fallbacks when no `GEMINI_API_KEY` is configured).

---

## 🏗️ Full-Stack Architecture

### 🎨 Frontend
- **Stack**: React 19 · TypeScript 5.9 · Vite 7 · Tailwind CSS v4 · TanStack React Query · D3.js v7 · Recharts · Three.js
- **Resilient API Client** (`src/lib/apiClient.ts`): `AbortController` timeouts, normalized error parsing across flat/nested server envelopes, and smart React Query retries (skips `4xx`, retries transient `5xx`/network hiccups).
- **Keyboard-First & Accessible**: `⌘K` / `Ctrl+K` Command Palette, arrow-key scrubbing on the footer sparkline, non-color status labels, and `prefers-reduced-motion` support.

### ⚙️ Backend (`server.ts`)
- **Runtime**: Express 5 serving REST APIs, Server-Sent Events (SSE), and WebSockets (`/ws`) on port `3000`, mounting Vite middleware in dev and static `dist/` in production.
- **💾 Durable Atomic Persistence** (`src/server/services/workspaceStateStore.ts`): Temp-file + rename JSON writes confined strictly to `.data/` with namespace allowlisting so changes survive restarts across:
  - `quick-actions` (maintenance toggle, auto-retry setting, 10-run latency history)
  - `dashboard-migration` (active stage, work items, workflows, parity log)
  - `design-docs` (RFC specs, interface syncs, review comments)
  - `hf-ecosystem` (saved 38-tool stack builder selections)
- **🐘 PostgreSQL + Drizzle ORM** (`src/db/`): Relational persistence backing HF Design Studio when database env vars are configured.
- **🛡️ Hardening & Observability** (`src/server/middleware/apiHardening.ts`):
  - `X-Request-Id` correlation headers on every request
  - Safe response headers (`X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `X-DNS-Prefetch-Control`, `x-powered-by` disabled)
  - Sliding-window rate limiting on `/api/ai` (24 req/min) and `/api/quick-actions/resync` (30 req/min)
  - Structured JSON `404` / `400` / `500` envelopes (zero leaked stack traces)
  - `GET /api/system/health` diagnostics + graceful `SIGTERM` / `SIGINT` shutdown

---

## 🔌 Key API Routes

| Endpoint / Prefix | What It Does |
| --- | --- |
| `GET /api/system/health` | 🩺 Uptime, persistence store diagnostics, optional DB reachability & readiness flags |
| `/api/dashboard-migration/*` | 🔄 Stage cutover, shadow parity sweeps, work-item status & workflow checks |
| `/api/quick-actions/*` | ⚡ Quick-action toggles (`GET`/`PATCH /state`) & SSE pipeline re-sync (`POST /resync`) |
| `/api/design-docs-studio/*` | 📐 Live controller scanner, RFC CRUD, contract sync & review comments |
| `/api/hf/ecosystem/*` | 🤗 38-tool ecosystem stack persistence & reset |
| `/api/hf/live/*` | 🌐 Cached Hugging Face Hub proxy (Models, Datasets, Spaces, Daily Papers) |
| `/api/hf-design/*` | 📄 YAML Model Card studio & RBAC-guarded project endpoints |
| `/api/ai/*` | 🤖 Rate-limited server-side Gemini endpoints for diagnosis, RFCs & stack advice |
| `WS /ws?instanceId=...` | 📡 Real-time workflow status stream |

---

## 🛠️ Quick Start

### Prerequisites
- **Node.js 22+** and **Bun 1.x** (recommended—matches `bun.lock` used in CI)

### 1. Install Dependencies
```bash
bun install --frozen-lockfile
```

### 2. Configure Optional Environment Variables
```bash
cp .env.example .env
```
Keep secrets strictly server-side (never expose them to the browser):
- `PORT` — Server port (defaults to `3000`)
- `GEMINI_API_KEY` — Optional Gemini API key for live AI endpoints
- `HF_TOKEN` — Optional Hugging Face token for authenticated Hub calls
- `SQL_HOST`, `SQL_USER`, `SQL_PASSWORD`, `SQL_DB_NAME` — Optional PostgreSQL settings

### 3. Launch Dev Server 🚀
```bash
npm run dev
```
Open **[http://localhost:3000](http://localhost:3000)** and hit **`⌘K`** (or **`Ctrl+K`**) to jump straight into any workspace!

### 4. Production Build & Preview 📦
```bash
npm run build
npm run preview
```

---

## 🧪 Testing & CI Verification

The GitHub Actions CI workflow (`.github/workflows/ci.yml`) installs cleanly from `bun.lock` and runs the exact checks below on every push and pull request:

```bash
# 🔍 Lint TypeScript & React
npm run lint

# 🧪 Run all 95 unit tests (Node test runner via tsx)
npm test

# 🏗️ Type-check and compile production bundle
npm run build
```

---

## 🤝 Community & Standards

- 🧭 [Contributing Guide](./CONTRIBUTING.md)
- 💙 [Code of Conduct](./CODE_OF_CONDUCT.md)
- ♿ [Accessibility Statement](./ACCESSIBILITY.md)
- 🔐 [Security Policy](./SECURITY.md)
- 📜 [MIT License](./LICENSE.md)
