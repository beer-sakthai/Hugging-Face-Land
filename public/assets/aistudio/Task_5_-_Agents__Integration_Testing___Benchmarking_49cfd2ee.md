# Task 5: Agent Workflows, Testing & Quality Benchmarking

* **Phase:** 5 of 6 (Collaboration, Agents & QA)
* **HF Tools:** `smolagents`, `OpenEnv` *(if agentic RL)*, `Lighteval`, `Trackio`, `Leaderboards`
* **Prerequisite:** Task 4 completed (end-to-end frontend + backend working locally)

---

## Prompt for AI Studio

> Execute **Task 5** from `00_main_project.md`. Extend the app with structured tool/agent capabilities (if applicable), build an automated test suite across backend and UI, and benchmark real-world latency and model quality.

---

## Step-by-Step Requirements

1. **Agentic Capabilities (`ml/agents/agent.py` — Optional/Modular)**
   * Build a focused tool-using agent with **smolagents** (e.g., web search, dataset lookup via **Dataset viewer**, or custom Python tool) backed by our Hugging Face model.
   * If developing multi-step RL agent environments, outline the **OpenEnv** sandboxed environment wrapper.

2. **Automated Web & API Testing (`web/tests/`)**
   * Unit tests for prompt formatting, validation, and **Huggingface.js** response parsing.
   * Integration tests for `POST /api/inference` (mocked HF responses + error/timeout scenarios).
   * Basic end-to-end UI flow check (input -> stream -> render -> reset).

3. **Performance & Quality Audit**
   * Measure Time-to-First-Token (TTFT), total latency, and token throughput against our **Inference Providers** / **Inference Endpoints** setup.
   * Summarize final **Lighteval** + **Trackio** benchmark results into a structured markdown report ready to publish to a custom Hub **Leaderboard**.

---

## Deliverables

- [ ] `ml/agents/agent.py` (Modular **smolagents** script with custom tools)
- [ ] `web/tests/` (API and UI test suite + test runner command)
- [ ] `docs/benchmark_report.md` (Latency, cost estimate, and accuracy summary)

---

## Verification Checklist

- [ ] All automated tests pass with a single test command.
- [ ] Edge cases (very long inputs, special characters, dropped streams, rate limits) are handled cleanly.
- [ ] Latency and quality benchmarks meet target thresholds before deploying in **Task 6**.