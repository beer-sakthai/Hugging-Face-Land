# Task 1: Hub Workspace, Task Discovery & Dataset Pipeline

* **Phase:** 1 of 6 (Hub & Client Libraries + Core ML Data)
* **HF Tools:** `Hub`, `Tasks`, `Dataset viewer`, `CLI`, `Hub Python Library`, `Datasets`, `Tokenizers`
* **Prerequisite:** `00_main_project.md` loaded in AI Studio

---

## Prompt for AI Studio

> Execute **Task 1** from `00_main_project.md`. Set up the project workspace, Hugging Face Hub repository workflow, and a clean dataset preprocessing & tokenization pipeline ready for training in Task 2.

---

## Step-by-Step Requirements

1. **Project & Environment Initialization**
   * Generate the folder structure under `ml/data/` and root `.env.example` (including `HF_TOKEN`, `HF_USERNAME`, `BASE_MODEL_ID`, `DATASET_ID`).
   * Provide exact setup commands for Python (`requirements.txt`) and the Hugging Face **CLI** (`hf auth login` / repo creation).

2. **Task & Baseline Selection**
   * Recommend 1–2 suitable open-weight base models and datasets aligned with the project's **Tasks** category in `00_main_project.md`.
   * Show how to inspect sample rows and dataset schema via the **Dataset viewer** API before downloading full splits.

3. **Data & Tokenization Script (`ml/data/prepare_dataset.py`)**
   * Load the dataset using **Datasets** (with streaming or split slicing option for fast prototyping).
   * Clean, format (e.g., chat template or task-specific columns), and split into `train` / `validation` / `test`.
   * Configure the tokenizer using **Tokenizers** / `AutoTokenizer`.
   * Push the processed dataset to a private or public **Hub** repository using the **Hub Python Library**.

---

## Deliverables

- [ ] `.env.example` and `ml/requirements.txt`
- [ ] CLI commands to authenticate and create model/dataset repos on the Hub
- [ ] `ml/data/inspect_dataset.py` (Dataset viewer API check)
- [ ] `ml/data/prepare_dataset.py` (Load, clean, tokenize, and push splits)

---

## Verification Checklist

- [ ] Running `inspect_dataset.py` prints schema and 3 sample rows without downloading the full dataset.
- [ ] Running `prepare_dataset.py` produces clean train/validation splits with zero empty or malformed records.
- [ ] Processed dataset is versioned on the Hub (or saved cleanly locally) ready for **Task 2**.