import test from "node:test";
import assert from "node:assert/strict";
import { HF_ECOSYSTEM_PRODUCTS } from "./hfEcosystemCatalog";
import {
	HF_STACK_PRESETS,
	searchCommandPaletteItems,
} from "./uxNavigationEngine";

test("HF_STACK_PRESETS reference only valid Hugging Face ecosystem product IDs", () => {
	const validIds = new Set(HF_ECOSYSTEM_PRODUCTS.map((p) => p.id));
	assert.ok(HF_STACK_PRESETS.length >= 4);

	for (const preset of HF_STACK_PRESETS) {
		assert.ok(preset.toolIds.length >= 4);
		for (const id of preset.toolIds) {
			assert.ok(
				validIds.has(id),
				`Preset "${preset.id}" references unknown tool "${id}"`,
			);
		}
	}
});

test("searchCommandPaletteItems ranks exact tools, workspaces, and quick actions accurately", () => {
	const xetResults = searchCommandPaletteItems("xet");
	assert.ok(xetResults.length >= 1);
	assert.equal(xetResults[0].kind, "tool");
	assert.equal(xetResults[0].toolId, "xet");

	const maintResults = searchCommandPaletteItems("maintenance");
	assert.ok(
		maintResults.some(
			(item) => item.kind === "action" && item.actionId === "toggle-maintenance",
		),
	);

	const migrationResults = searchCommandPaletteItems("dashboard migration");
	assert.ok(
		migrationResults.some(
			(item) =>
				item.kind === "workspace" && item.section === "dashboard-migration",
		),
	);

	const defaultResults = searchCommandPaletteItems("");
	assert.ok(defaultResults.length > 0);
});
