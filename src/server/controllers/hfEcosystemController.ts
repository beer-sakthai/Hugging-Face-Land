import express from "express";
import { z } from "zod";
import {
	DEFAULT_STACK_IDS,
	HF_ECOSYSTEM_PRODUCTS,
} from "../../lib/hfEcosystemCatalog.ts";
import {
	workspaceStateStore,
	type WorkspaceStateStore,
} from "../services/workspaceStateStore.ts";

const VALID_PRODUCT_IDS = new Set(HF_ECOSYSTEM_PRODUCTS.map((p) => p.id));

const StackUpdateSchema = z.object({
	selectedIds: z
		.array(z.string().min(1))
		.max(38)
		.refine((ids) => ids.every((id) => VALID_PRODUCT_IDS.has(id)), {
			message: "Contains an unknown Hugging Face ecosystem tool ID.",
		}),
});

interface PersistedStackSnapshot {
	selectedIds: string[];
}

function isValidStackSnapshot(
	candidate: unknown,
): candidate is PersistedStackSnapshot {
	if (!candidate || typeof candidate !== "object") return false;
	const rec = candidate as Record<string, unknown>;
	return (
		Array.isArray(rec.selectedIds) &&
		rec.selectedIds.every(
			(id) => typeof id === "string" && VALID_PRODUCT_IDS.has(id),
		)
	);
}

export function createHfEcosystemRouter(
	store: WorkspaceStateStore = workspaceStateStore,
): express.Router {
	const router = express.Router();
	const persisted = store.load<PersistedStackSnapshot>(
		"hf-ecosystem",
		() => ({ selectedIds: [...DEFAULT_STACK_IDS] }),
		isValidStackSnapshot,
	);
	let selectedIds: string[] = [...persisted.selectedIds];

	const persistStack = () => {
		store.save<PersistedStackSnapshot>("hf-ecosystem", { selectedIds });
	};

	router.get("/stack", (_req, res) => {
		res.json({ selectedIds });
	});

	router.put("/stack", (req, res) => {
		const parsed = StackUpdateSchema.safeParse(req.body);
		if (!parsed.success) {
			res.status(400).json({
				error: {
					code: "INVALID_STACK",
					message: "Provide a valid list of Hugging Face ecosystem tool IDs.",
				},
			});
			return;
		}
		selectedIds = Array.from(new Set(parsed.data.selectedIds));
		persistStack();
		res.json({ selectedIds });
	});

	router.post("/stack/reset", (_req, res) => {
		selectedIds = [...DEFAULT_STACK_IDS];
		persistStack();
		res.json({ selectedIds });
	});

	return router;
}
