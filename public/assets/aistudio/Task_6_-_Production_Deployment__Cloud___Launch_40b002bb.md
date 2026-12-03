# Task 6: Production Deployment, Cloud Scaling & Launch

* **Phase:** 6 of 6 (Production Hosting, Cloud & Ecosystem Publishing)
* **HF Tools:** `Hub (Spaces)`, `Inference Endpoints`, `Deploying on AWS`, `Microsoft Azure`, `Google Cloud`, `Leaderboards`, `Xet`
* **Prerequisite:** Task 5 completed (tests passing and benchmarks verified)

---

## Prompt for AI Studio

> Execute **Task 6** from `00_main_project.md`. Prepare production build artifacts, deployment configurations, environment secret checklists, and final documentation to launch the model and web app cleanly.

---

## Step-by-Step Requirements

1. **Production Container & Hosting Config**
   * Generate a production `Dockerfile` and `.dockerignore` suitable for **Hugging Face Spaces (Docker)**, **AWS**, **Google Cloud**, or **Microsoft Azure**.
   * Include exact environment variable setup instructions (`HF_TOKEN`, `ENDPOINT_URL`, rate-limiting/CORS settings) for the chosen hosting platform.

2. **Model & Artifact Publishing Checklist**
   * Verify large model weights and datasets are stored cleanly on the **Hub** (leveraging **Xet** storage under the hood and **Safetensors** weights).
   * Configure auto-scaling / scale-to-zero settings on **Inference Endpoints** (or enterprise deployment specs for **AWS SageMaker / Azure / Google Cloud**) to control GPU costs.

3. **Final Documentation & Launch Assets**
   * Write a complete root `README.md` with architecture diagram, local setup, API reference, and deployment steps.
   * Generate a Hub **Model Card** (`ml/MODEL_CARD.md`) documenting dataset provenance, training settings, limitations, and **Lighteval** benchmark scores (plus optional **Leaderboard** submission config).

---

## Deliverables

- [ ] Production `Dockerfile` and cloud/Spaces deployment config
- [ ] Production environment & security checklist (`docs/deploy_checklist.md`)
- [ ] Complete `README.md` and `ml/MODEL_CARD.md`

---

## Verification Checklist

- [ ] Production build succeeds locally (`npm run build` / `docker build`) with zero TypeScript or lint errors.
- [ ] Live deployed web app connects to production inference securely over HTTPS.
- [ ] Scale-to-zero / spending limits and monitoring alerts are configured.
- [ ] `README.md` and Model Card are published and up to date.