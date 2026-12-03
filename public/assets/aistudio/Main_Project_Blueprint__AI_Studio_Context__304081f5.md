# Main Project Blueprint: Hugging Face Model-to-Web-App

> **How to use this file in Google AI Studio:**
> Paste or upload this file into **System Instructions** (or attach it as the first file in your AI Studio chat/Build workspace). Then execute `01_task_*.md` through `06_task_*.md` in order, one task per prompt.

---

## 1. Project Identity (Customize Before Running)

* **Project Name:** `[My HF AI Web App]`
* **Core Goal:** `[e.g., Fine-tune a Hugging Face model and ship a full-stack AI web app]`
* **Model Modality:** `[LLM / Chat | Vision (timm) | Image/Audio (Diffusers) | Embeddings/RAG (Sentence Transformers)]`
* **Target Web Stack:** `[Next.js / React + TypeScript + Tailwind CSS]` *(or Python + Gradio for fast MVP)*
* **Target Hardware / Cloud:** `[Google Colab / HF Spaces / AWS / Google Cloud / Microsoft Azure]`

---

## 2. Master Architecture Blueprint (Mermaid)

```mermaid
flowchart LR
    T1["Task 1: Hub & Data<br/>(Hub, CLI, Tasks, Datasets, Tokenizers)"]
    T2["Task 2: Train & Eval<br/>(Transformers, PEFT, Bitsandbytes, TRL, Trackio, Lighteval)"]
    T3["Task 3: Inference API<br/>(Inference Providers, Endpoints, TEI, Huggingface.js)"]
    T4["Task 4: Web Frontend<br/>(Web App UI, Transformers.js, Chat UI / Gradio)"]
    T5["Task 5: Agents & QA<br/>(smolagents, OpenEnv, E2E Testing)"]
    T6["Task 6: Ship & Scale<br/>(Spaces, AWS / GCP / Azure, Leaderboards, Xet)"]

    T1 --> T2 --> T3 --> T4 --> T5 --> T6
```

---

## 3. Official Hugging Face Ecosystem Stack

| Layer | Ecosystem Category | Primary Libraries / Services |
| :--- | :--- | :--- |
| **Workspace & Data** | Hub & Client Libraries | Hub, Hub Python Library, CLI, Tasks, Dataset viewer, Huggingface.js |
| **Core ML** | Core ML Libraries | Datasets, Tokenizers, Transformers, Diffusers, timm, Sentence Transformers, Kernels, Transformers.js |
| **Training & Optimization** | Training & Optimization | PEFT, Bitsandbytes, Accelerate, Optimum (AWS Trainium / Google TPUs), TRL, OpenEnv, Safetensors, Lighteval |
| **Serving & Cloud** | Deployment & Inference | Inference Providers, Inference Endpoints, Text Embeddings Inference (TEI), AWS, Microsoft Azure, Google Cloud |
| **App & Collaboration** | Collaboration & Extras | Trackio, Gradio, Chat UI, smolagents, Leaderboards, Xet |

---

## 4. Target Repository Structure

```text
project-root/
├── docs/
│   ├── 00_main_project.md
│   └── tasks/                  # Tasks 01 through 06
├── ml/
│   ├── data/                   # Task 1: Dataset prep & tokenizer scripts
│   ├── train/                  # Task 2: Training, PEFT/TRL, Trackio, Lighteval
│   └── agents/                 # Task 5: Optional smolagents / OpenEnv scripts
├── web/
│   ├── src/app/api/            # Task 3: Secure Huggingface.js / Inference routes
│   ├── src/components/         # Task 4: Frontend UI & Transformers.js client
│   └── tests/                  # Task 5: Integration & UI tests
├── .env.example                # HF_TOKEN, MODEL_ID, ENDPOINT_URL (never commit secrets)
└── README.md                   # Task 6: Setup, Model Card, Deployment guide
```

---

## 5. Rules for AI Studio (System Instructions)

1. **Work strictly one task at a time.** Do not jump ahead to future tasks until the current task's checklist is verified.
2. **Use official Hugging Face APIs** (`huggingface_hub`, `@huggingface/inference` / `Huggingface.js`, `transformers`, `peft`, `trl`, `safetensors`, etc.).
3. **Security first:** Never hardcode `HF_TOKEN` or cloud keys in frontend code. Route private model calls through server-side API endpoints.
4. **Output complete, runnable code** with exact file paths, setup commands, and a short verification test at the end of every task.
5. **Confirm before moving on:** At the end of each task response, summarize what was built and ask if I am ready for the next task file.

---

## 6. Step-by-Step Task Tracker

- [ ] **Task 1 (`01_task_hub_setup_and_data.md`):** Hub setup, task discovery & dataset pipeline
- [ ] **Task 2 (`02_task_training_and_optimization.md`):** Model fine-tuning, tracking & evaluation
- [ ] **Task 3 (`03_task_inference_and_api_backend.md`):** Inference serving & backend API routes
- [ ] **Task 4 (`04_task_web_frontend_and_ui.md`):** Web frontend UI & in-browser ML
- [ ] **Task 5 (`05_task_agents_testing_and_eval.md`):** Agent workflows, testing & benchmarking
- [ ] **Task 6 (`06_task_deployment_and_production.md`):** Production deployment, cloud scaling & launch