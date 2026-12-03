# Task 2: Model Fine-Tuning, Optimization & Evaluation

* **Phase:** 2 of 6 (Core ML Libraries + Training & Optimization)
* **HF Tools:** `Transformers` (or `Diffusers` / `timm` / `Sentence Transformers`), `PEFT`, `Bitsandbytes`, `Accelerate`, `Optimum`, `TRL`, `Trackio`, `Safetensors`, `Lighteval`
* **Prerequisite:** Task 1 completed (`prepare_dataset.py` and dataset splits ready)

---

## Prompt for AI Studio

> Execute **Task 2** from `00_main_project.md`. Build a reproducible fine-tuning, experiment tracking, and evaluation pipeline using memory-efficient Hugging Face training libraries, and export the trained weights securely in Safetensors format to the Hub.

---

## Step-by-Step Requirements

1. **Core Model & Training Configuration (`ml/train/config.yaml`)**
   * Select the right core library for the modality (`Transformers`, `Diffusers`, `timm`, or `Sentence Transformers`).
   * Define hyperparameters (learning rate, batch size, epochs, max sequence length, precision).

2. **Memory-Efficient Fine-Tuning Script (`ml/train/train.py`)**
   * Integrate **PEFT** (e.g., LoRA/QLoRA) and **Bitsandbytes** (4-bit/8-bit quantization) so training runs on consumer or single cloud GPUs.
   * Support multi-GPU / mixed-precision scaling with **Accelerate** (and note optional **Optimum** config for **AWS Trainium** or **Google TPUs**).
   * If training an LLM for instruction-following or alignment, use **TRL** (`SFTTrainer` / `DPOTrainer` / `GRPOTrainer`).
   * Log loss, metrics, and configs locally using **Trackio**.

3. **Safe Export & Benchmarking (`ml/train/evaluate.py`)**
   * Save final checkpoints strictly in **Safetensors** format and push the model + auto-generated model card to the **Hub**.
   * Add an evaluation script using **Lighteval** (or task-appropriate metrics) to compare the base model vs. the fine-tuned model.

---

## Deliverables

- [ ] `ml/train/config.yaml` (Hyperparameters and model settings)
- [ ] `ml/train/train.py` (Fine-tuning script with PEFT + Bitsandbytes + Accelerate/TRL + Trackio)
- [ ] `ml/train/evaluate.py` (Evaluation & Lighteval benchmark runner)
- [ ] Dry-run command (`--max_steps 10`) to validate the loop before full training

---

## Verification Checklist

- [ ] Dry-run completes without OOM (out-of-memory) errors.
- [ ] **Trackio** records training and validation loss curves.
- [ ] Final weights are saved as `.safetensors` and uploaded to the Hub repo.
- [ ] Baseline vs. fine-tuned benchmark scores are logged before moving to **Task 3**.