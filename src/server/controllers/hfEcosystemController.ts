import express from "express";
import { z } from "zod";
import {
	DEFAULT_STACK_IDS,
	HF_ECOSYSTEM_PRODUCTS,
} from "../../lib/hfEcosystemCatalog.ts";

const VALID_PRODUCT_IDS = new Set(HF_ECOSYSTEM_PRODUCTS.map((p) => p.id));

const StackUpdateSchema = z.object({
	selectedIds: z
		.array(z.string().min(1))
		.max(38)
		.refine((ids) => ids.every((id) => VALID_PRODUCT_IDS.has(id)), {
			message: "Contains an unknown Hugging Face ecosystem tool ID.",
		}),
});

export function createHfEcosystemRouter(): express.Router {
	const router = express.Router();
	let selectedIds: string[] = [...DEFAULT_STACK_IDS];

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
		res.json({ selectedIds });
	});

	router.post("/stack/reset", (_req, res) => {
		selectedIds = [...DEFAULT_STACK_IDS];
		res.json({ selectedIds });
	});

	return router;
}
