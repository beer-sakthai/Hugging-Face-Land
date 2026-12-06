import assert from "node:assert/strict";
import test from "node:test";
import {
	FALLBACK_REPO_SERVICES,
	REPO_PROTO_SCHEMAS,
	analyzeSpecAlignment,
	createInitialStudioDocs,
	draftGroundedRfc,
	extractExpressEndpointsFromSource,
	formatDesignDocMarkdown,
	parseProtoSchemaDetailed,
} from "./designDocsEngine";

test("parseProtoSchemaDetailed extracts service, package, streaming RPCs, and typed fields", () => {
	const schema = REPO_PROTO_SCHEMAS[0];
	const ast = parseProtoSchemaDetailed(schema.source);

	assert.equal(ast.syntax, "proto3");
	assert.equal(ast.packageName, "huggingface.serving.v2");
	assert.equal(ast.serviceName, "InferenceServingRegistry");
	assert.equal(ast.rpcs.length, 3);

	const streamRpc = ast.rpcs.find((r) => r.name === "StreamCompletion");
	assert.ok(streamRpc);
	assert.equal(streamRpc.serverStreaming, true);
	assert.equal(streamRpc.clientStreaming, false);
	assert.equal(streamRpc.requestType, "CompletionRequest");
	assert.equal(streamRpc.responseType, "CompletionChunk");

	const specMsg = ast.messages.find((m) => m.name === "ModelEndpointSpec");
	assert.ok(specMsg);
	assert.equal(specMsg.fields.length, 5);
	assert.equal(specMsg.fields[0].name, "repo_id");
	assert.equal(specMsg.fields[0].number, 1);
});

test("extractExpressEndpointsFromSource extracts HTTP methods, mount paths, and exported symbols", () => {
	const sampleController = `
export const PatchSchema = {};
export function createSampleRouter() {
  router.get("/state", handler);
  router.patch("/state", handler);
  router.post("/resync", handler);
}
`;
	const result = extractExpressEndpointsFromSource(
		sampleController,
		"/api/quick-actions",
		"src/server/controllers/quickActionsController.ts",
	);

	assert.equal(result.endpoints.length, 3);
	assert.equal(result.endpoints[0].method, "GET");
	assert.equal(result.endpoints[0].path, "/api/quick-actions/state");
	assert.equal(result.endpoints[2].method, "POST");
	assert.equal(result.endpoints[2].path, "/api/quick-actions/resync");
	assert.ok(result.exportedSymbols.includes("createSampleRouter"));
});

test("draftGroundedRfc produces 100% interface alignment across selected schemas and services", () => {
	const draft = draftGroundedRfc({
		title: "Serving Telemetry & Partition Drain Unification",
		templateId: "pipeline-architecture",
		schemaIds: ["proto-batch-pipeline", "proto-hf-inference"],
		serviceIds: ["svc-quick-actions"],
	});

	const report = analyzeSpecAlignment(
		{
			...draft,
			schemaIds: ["proto-batch-pipeline", "proto-hf-inference"],
			serviceIds: ["svc-quick-actions"],
			comments: [],
		},
		REPO_PROTO_SCHEMAS,
		FALLBACK_REPO_SERVICES,
	);

	assert.equal(report.alignmentPct, 100);
	assert.equal(report.missingSymbols.length, 0);
	assert.equal(report.missingEndpoints.length, 0);
	assert.equal(report.diagnostics.length, 0);
	assert.ok(report.reviewChecks.every((c) => c.passed));
});

test("analyzeSpecAlignment flags missing protobuf symbols and deprecated/drifted field names", () => {
	const report = analyzeSpecAlignment(
		{
			overview: "Migrates batch_limit from legacy_v1_payload without drain.",
			architectureNotes: "Calls approve_gate directly on worker boot.",
			contractSection: "Service BatchIngestCoordinator",
			rolloutPlan: "Ship straight to production.",
			schemaIds: ["proto-batch-pipeline"],
			serviceIds: ["svc-quick-actions"],
			comments: [],
		},
		REPO_PROTO_SCHEMAS,
		FALLBACK_REPO_SERVICES,
	);

	assert.ok(report.alignmentPct < 50);
	assert.ok(report.missingSymbols.includes("SubmitPartitionBatch"));
	assert.ok(report.diagnostics.some((d) => d.token === "batch_limit"));
	assert.ok(report.diagnostics.some((d) => d.token === "legacy_v1_payload"));
	assert.ok(report.diagnostics.some((d) => d.token === "approve_gate"));
	const rollbackCheck = report.reviewChecks.find(
		(c) => c.id === "rollback-guardrail",
	);
	assert.equal(rollbackCheck?.passed, false);
});

test("formatDesignDocMarkdown outputs YAML frontmatter, bound schemas, and review comments", () => {
	const docs = createInitialStudioDocs();
	const rfc = docs[0];
	const report = analyzeSpecAlignment(rfc);
	const md = formatDesignDocMarkdown(rfc, report);

	assert.ok(md.startsWith("---\nrfc: RFC-042"));
	assert.ok(md.includes("interface_alignment_pct: 100"));
	assert.ok(md.includes("proto/huggingface/serving/v2/hf_inference_registry.proto"));
	assert.ok(md.includes("## 3. Verified Protobuf & Service Contracts"));
	assert.ok(md.includes("Marcus Chen"));
});

test("formatDesignDocMarkdown safely escapes backslashes and quotes in YAML frontmatter", () => {
	const docs = createInitialStudioDocs();
	const rfc = {
		...docs[0],
		title: 'Path C:\\tmp\\"quoted" RFC',
		author: 'Jane "Ops" \\ Lead',
	};
	const report = analyzeSpecAlignment(rfc);
	const md = formatDesignDocMarkdown(rfc, report);

	assert.ok(md.includes(`title: ${JSON.stringify(rfc.title)}`));
	assert.ok(md.includes(`author: ${JSON.stringify(rfc.author)}`));
});
