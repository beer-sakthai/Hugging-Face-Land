import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
	createWorkspaceStateStore,
	resolveSafeNamespaceFile,
} from "./workspaceStateStore";

test("workspaceStateStore persists and reloads namespace state atomically", () => {
	const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "ws-store-test-"));
	try {
		const store = createWorkspaceStateStore(tempDir);
		const saved = store.save("dashboard-migration", {
			stage: "stream-v2",
			elapsedHours: 3.6,
		});
		assert.equal(saved, true);

		const reloaded = store.load(
			"dashboard-migration",
			() => ({ stage: "dual-write", elapsedHours: 0 }),
		);
		assert.deepEqual(reloaded, {
			stage: "stream-v2",
			elapsedHours: 3.6,
		});

		const diagnostics = store.getDiagnostics();
		assert.equal(diagnostics.writable, true);
		assert.equal(diagnostics.namespaces["dashboard-migration"].exists, true);
		assert.ok(diagnostics.namespaces["dashboard-migration"].sizeBytes > 0);
		assert.equal(diagnostics.namespaces["quick-actions"].exists, false);
	} finally {
		fs.rmSync(tempDir, { recursive: true, force: true });
	}
});

test("workspaceStateStore falls back cleanly on corrupt JSON or failed validation", () => {
	const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "ws-store-corrupt-"));
	try {
		const store = createWorkspaceStateStore(tempDir);
		const target = resolveSafeNamespaceFile(tempDir, "quick-actions");
		fs.writeFileSync(target, "{not-valid-json", "utf8");

		const fromCorrupt = store.load("quick-actions", () => ({ ok: true }));
		assert.deepEqual(fromCorrupt, { ok: true });

		store.save("quick-actions", { unexpectedShape: 123 });
		const fromInvalidShape = store.load<{ count: number }>(
			"quick-actions",
			() => ({ count: 42 }),
			(candidate): candidate is { count: number } =>
				Boolean(
					candidate &&
						typeof candidate === "object" &&
						typeof (candidate as Record<string, unknown>).count === "number",
				),
		);
		assert.deepEqual(fromInvalidShape, { count: 42 });
	} finally {
		fs.rmSync(tempDir, { recursive: true, force: true });
	}
});

test("resolveSafeNamespaceFile blocks path traversal and unknown namespaces", () => {
	const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "ws-store-safe-"));
	try {
		assert.throws(
			() => resolveSafeNamespaceFile(tempDir, "../etc/passwd"),
			/Invalid workspace storage namespace/,
		);
		assert.throws(
			() => resolveSafeNamespaceFile(tempDir, "arbitrary-file"),
			/Invalid workspace storage namespace/,
		);
		const valid = resolveSafeNamespaceFile(tempDir, "hf-ecosystem");
		assert.ok(valid.startsWith(path.resolve(tempDir) + path.sep));
	} finally {
		fs.rmSync(tempDir, { recursive: true, force: true });
	}
});
