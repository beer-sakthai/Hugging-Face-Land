# Task 3: Inference Serving & Backend API Layer

* **Phase:** 3 of 6 (Deployment & Inference + Client SDK)
* **HF Tools:** `Inference Providers`, `Inference Endpoints`, `Text Embeddings Inference (TEI)`, `Huggingface.js`
* **Prerequisite:** Task 2 completed (model hosted on Hub or selected from Hub)

---

## Prompt for AI Studio

> Execute **Task 3** from `00_main_project.md`. Build the backend inference service and secure web API routes that connect our web app to Hugging Face models without exposing API tokens to the browser.

---

## Step-by-Step Requirements

1. **Serving Mode Architecture**
   * Implement a clean toggle via environment variables between:
     * **Development / Serverless Mode:** **Inference Providers** (fast, pay-per-request access to 200k+ hosted models).
     * **Production / Dedicated Mode:** **Inference Endpoints** (your fine-tuned model deployed on dedicated managed hardware).
   * *(Optional RAG/Search Mode)* Add a service client for **Text Embeddings Inference (TEI)** if the app performs semantic search or reranking.

2. **Backend API Routes (`web/src/app/api/...` or FastAPI/Express)**
   * Initialize the web project (`package.json`, TypeScript config, Tailwind CSS) if not yet initialized.
   * Create a reusable **Huggingface.js** client wrapper (`web/src/lib/hf-client.ts`) that reads `HF_TOKEN` and `MODEL_ID` strictly on the server.
   * Build `POST /api/inference` supporting:
     * Input validation and prompt sanitization.
     * Streaming responses (SSE / ReadableStream) for low-latency UX.
     * Graceful error handling (rate limits, cold starts, timeouts).
   * Build `GET /api/health` to verify inference connectivity.

---

## Deliverables

- [ ] Initialized `web/` project configuration (`package.json`, `.env.local.example`)
- [ ] `web/src/lib/hf-client.ts` (Unified Inference Providers / Endpoints / TEI wrapper)
- [ ] `web/src/app/api/inference/route.ts` (Streaming inference API route)
- [ ] `web/src/app/api/health/route.ts` (Health & config check)
- [ ] `curl` test commands for verifying the endpoints locally

---

## Verification Checklist

- [ ] `GET /api/health` returns `200 OK` without leaking `HF_TOKEN`.
- [ ] `POST /api/inference` successfully returns or streams predictions from Hugging Face.
- [ ] Switching between **Inference Providers** and a dedicated **Inference Endpoint** requires only changing `.env` variables.
- [ ] Backend API is tested and ready for frontend integration in **Task 4**.