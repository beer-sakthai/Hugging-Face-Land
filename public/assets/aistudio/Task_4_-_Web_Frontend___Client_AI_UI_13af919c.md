# Task 4: Web App Frontend, Interactive UI & Client-Side AI

* **Phase:** 4 of 6 (Web Frontend + In-Browser ML)
* **HF Tools:** `Huggingface.js`, `Transformers.js`, `Chat UI` *(reference)*, `Gradio` *(optional rapid demo)*
* **Prerequisite:** Task 3 completed (`POST /api/inference` working)

---

## Prompt for AI Studio

> Execute **Task 4** from `00_main_project.md`. Build a clean, responsive frontend UI that consumes our streaming inference API from Task 3, and optionally integrates **Transformers.js** for zero-cost in-browser ML tasks.

---

## Step-by-Step Requirements

1. **Core Interactive Web Interface (`web/src/components/`)**
   * Build the main application workspace tailored to the project modality (e.g., chat interface inspired by **Chat UI**, prompt-to-image studio, or semantic search dashboard).
   * Connect the UI to `POST /api/inference` with live token streaming, abort/cancel button, retry handling, and clear loading/error states.
   * Add a collapsible settings drawer for inference parameters (temperature, max tokens, model selector).

2. **Optional Client-Side In-Browser ML (`Transformers.js`)**
   * Create a lightweight Web Worker (`web/src/workers/transformers.worker.ts`) using **Transformers.js** for an instant local feature (e.g., client-side sentiment check, local embeddings, quick text classification, or browser-side preprocessing) with model download progress indicators.

3. **Optional Rapid Prototype Fallback (`Gradio`)**
   * Include a minimal `ml/demo/app.py` using **Gradio** if we also want a quick Python demo hosted directly on Hugging Face Spaces alongside the main JS/TS web app.

---

## Deliverables

- [ ] Main responsive page and modular UI components (`web/src/components/`)
- [ ] Streaming API hook (`web/src/hooks/useInference.ts`)
- [ ] Optional **Transformers.js** Web Worker (`web/src/workers/transformers.worker.ts`)
- [ ] Responsive mobile and desktop layout with clean dark/light styling

---

## Verification Checklist

- [ ] Users can submit input and watch streamed responses render smoothly in real time.
- [ ] Network errors, empty inputs, and model cold-start messages are handled gracefully in the UI.
- [ ] Zero API keys or secrets appear in browser DevTools or client bundles.
- [ ] Frontend is complete and ready for agent logic & testing in **Task 5**.