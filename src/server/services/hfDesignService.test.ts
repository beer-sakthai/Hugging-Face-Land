import test from "node:test";
import assert from "node:assert/strict";
import {
	createHfDesignService,
	DomainError,
	type HfDesignRepositoryPort,
} from "./hfDesignService";
import {
	PUBLIC_HF_DESIGN_SHOWCASE,
	type AuthUserProfile,
	type HfDesignFeatureDto,
	type HfDesignProjectDto,
	type HfReviewNoteDto,
} from "../../shared/hfDesignContracts";

const ARCHITECT_USER: AuthUserProfile = {
	id: 1,
	uid: "uid-arch",
	email: "arch@patchline.dev",
	displayName: "Lead Architect",
	orgId: "org-hf-1",
	role: "architect",
};

const VIEWER_USER: AuthUserProfile = {
	id: 2,
	uid: "uid-viewer",
	email: "viewer@patchline.dev",
	displayName: "External Viewer",
	orgId: "org-hf-1",
	role: "viewer",
};

function makeFeature(overrides: Partial<HfDesignFeatureDto> = {}): HfDesignFeatureDto {
	return {
		id: 101,
		orgId: "org-hf-1",
		projectId: 10,
		category: "model-card",
		title: "Model Card YAML Spec",
		specification: "Include license, eval metrics, and hardware tier metadata.",
		priority: "p0",
		status: "verified",
		designTokens: { accent: "#D4AF37" },
		updatedByUid: "uid-arch",
		createdAt: "2026-12-01T00:00:00.000Z",
		updatedAt: "2026-12-01T00:00:00.000Z",
		...overrides,
	};
}

function makeProject(overrides: Partial<HfDesignProjectDto> = {}): HfDesignProjectDto {
	return {
		id: 10,
		orgId: "org-hf-1",
		ownerUid: "uid-arch",
		slug: "llama-space-abc123",
		title: "Llama Space",
		hfRepoId: "patchline/llama-space",
		modality: "llm-chat",
		hardwareTier: "l4-24gb",
		servingMode: "inference-providers",
		designSystemTheme: "obsidian-gold",
		license: "apache-2.0",
		status: "draft",
		summary: "Production inference space blueprint.",
		tags: ["llm"],
		createdAt: "2026-12-01T00:00:00.000Z",
		updatedAt: "2026-12-01T00:00:00.000Z",
		features: [],
		reviewNotes: [],
		readinessPct: 0,
		...overrides,
	};
}

function makeStubRepo(
	overrides: Partial<HfDesignRepositoryPort> = {},
): HfDesignRepositoryPort {
	return {
		ensureStarterProjects: async () => {},
		listProjectsWithDetails: async () => [],
		findProjectById: async () => null,
		createProject: async ({ slug }) => makeProject({ slug }),
		updateProject: async () => makeProject(),
		deleteProject: async () => true,
		createFeature: async () => makeFeature(),
		updateFeature: async () => makeFeature(),
		deleteFeature: async () => true,
		createReviewNote: async ({ authorUid, authorEmail, input }) =>
			({
				id: 501,
				orgId: "org-hf-1",
				projectId: 10,
				authorUid,
				authorEmail,
				body: input.body,
				verdict: input.verdict,
				createdAt: "2026-12-04T09:00:00.000Z",
			}) satisfies HfReviewNoteDto,
		...overrides,
	};
}

test("getPublicShowcase returns unauthenticated showcase and getWorkspaceForUser bootstraps org projects", async () => {
	let ensuredOrg = "";
	const project = makeProject();
	const service = createHfDesignService(
		makeStubRepo({
			ensureStarterProjects: async (orgId) => {
				ensuredOrg = orgId;
			},
			listProjectsWithDetails: async () => [project],
		}),
	);

	const showcase = service.getPublicShowcase();
	assert.equal(showcase.authenticated, false);
	assert.equal(showcase.user, null);
	assert.equal(showcase.projects, PUBLIC_HF_DESIGN_SHOWCASE);

	const workspace = await service.getWorkspaceForUser(ARCHITECT_USER);
	assert.equal(ensuredOrg, ARCHITECT_USER.orgId);
	assert.equal(workspace.authenticated, true);
	assert.deepEqual(workspace.user, ARCHITECT_USER);
	assert.equal(workspace.projects.length, 1);
});

test("viewer accounts are blocked with 403 FORBIDDEN on project and feature mutations", async () => {
	const service = createHfDesignService(makeStubRepo());

	const assertForbidden = async (fn: () => Promise<unknown>) => {
		await assert.rejects(fn, (err: unknown) => {
			assert.ok(err instanceof DomainError);
			assert.equal(err.statusCode, 403);
			assert.equal(err.code, "FORBIDDEN");
			return true;
		});
	};

	await assertForbidden(() =>
		service.createProject(VIEWER_USER, {
			title: "New Card",
			hfRepoId: "org/new-card",
			modality: "llm-chat",
			hardwareTier: "cpu-basic",
			servingMode: "inference-providers",
			designSystemTheme: "obsidian-gold",
			license: "apache-2.0",
			summary: "Summary for test",
			tags: [],
		}),
	);
	await assertForbidden(() =>
		service.updateProject(VIEWER_USER, 10, { status: "in-review" }),
	);
	await assertForbidden(() => service.deleteProject(VIEWER_USER, 10));
	await assertForbidden(() =>
		service.addFeature(VIEWER_USER, 10, {
			category: "model-card",
			title: "Spec",
			specification: "Details",
			priority: "p1",
			status: "planned",
			designTokens: {},
		}),
	);
	await assertForbidden(() =>
		service.updateFeature(VIEWER_USER, 10, 101, { status: "verified" }),
	);
	await assertForbidden(() => service.deleteFeature(VIEWER_USER, 10, 101));
});

test("createProject generates a slugified suffix and delegates with org scope", async () => {
	let capturedSlug = "";
	let capturedOrgId = "";
	const service = createHfDesignService(
		makeStubRepo({
			createProject: async ({ orgId, slug }) => {
				capturedOrgId = orgId;
				capturedSlug = slug;
				return makeProject({ slug });
			},
		}),
	);

	const created = await service.createProject(ARCHITECT_USER, {
		title: "Vision Eval Dashboard",
		hfRepoId: "patchline/vision-eval",
		modality: "vision-timm",
		hardwareTier: "l4-24gb",
		servingMode: "inference-endpoints",
		designSystemTheme: "copper-foundry",
		license: "mit",
		summary: "Vision evaluation space.",
		tags: ["vision"],
	});

	assert.equal(capturedOrgId, "org-hf-1");
	assert.match(capturedSlug, /^vision-eval-dashboard-[0-9a-f]{6}$/);
	assert.equal(created.slug, capturedSlug);
});

test("updateProject enforces 404 for missing projects and 409 INCOMPLETE_DESIGN_SPEC when publishing without features", async () => {
	const emptyProject = makeProject({ features: [] });
	const readyProject = makeProject({ features: [makeFeature()] });

	// 404 when project does not exist in org
	const notFoundService = createHfDesignService(
		makeStubRepo({ findProjectById: async () => null }),
	);
	await assert.rejects(
		() => notFoundService.updateProject(ARCHITECT_USER, 999, { title: "Updated" }),
		(err: unknown) =>
			err instanceof DomainError &&
			err.statusCode === 404 &&
			err.code === "PROJECT_NOT_FOUND",
	);

	// 409 when publishing with zero features
	const emptyFeatureService = createHfDesignService(
		makeStubRepo({ findProjectById: async () => emptyProject }),
	);
	await assert.rejects(
		() =>
			emptyFeatureService.updateProject(ARCHITECT_USER, 10, {
				status: "published",
			}),
		(err: unknown) =>
			err instanceof DomainError &&
			err.statusCode === 409 &&
			err.code === "INCOMPLETE_DESIGN_SPEC",
	);

	// Succeeds when project has at least one feature
	const publishService = createHfDesignService(
		makeStubRepo({
			findProjectById: async () => readyProject,
			updateProject: async () => makeProject({ status: "published", features: readyProject.features }),
		}),
	);
	const published = await publishService.updateProject(ARCHITECT_USER, 10, {
		status: "published",
	});
	assert.equal(published.status, "published");
});

test("deleteProject, feature mutations, and addReviewNote enforce 404 and review approval RBAC", async () => {
	const project = makeProject({ features: [makeFeature()] });

	// deleteProject / updateFeature / deleteFeature -> 404 when repo returns null/false
	const missingRepoService = createHfDesignService(
		makeStubRepo({
			deleteProject: async () => false,
			findProjectById: async () => null,
			updateFeature: async () => null,
			deleteFeature: async () => false,
		}),
	);

	await assert.rejects(
		() => missingRepoService.deleteProject(ARCHITECT_USER, 10),
		(err: unknown) => err instanceof DomainError && err.statusCode === 404,
	);
	await assert.rejects(
		() =>
			missingRepoService.addFeature(ARCHITECT_USER, 10, {
				category: "evaluation-badge",
				title: "Bench",
				specification: "MMLU",
				priority: "p0",
				status: "planned",
				designTokens: {},
			}),
		(err: unknown) => err instanceof DomainError && err.statusCode === 404,
	);
	await assert.rejects(
		() =>
			missingRepoService.updateFeature(ARCHITECT_USER, 10, 101, {
				status: "verified",
			}),
		(err: unknown) =>
			err instanceof DomainError &&
			err.statusCode === 404 &&
			err.code === "FEATURE_NOT_FOUND",
	);
	await assert.rejects(
		() => missingRepoService.deleteFeature(ARCHITECT_USER, 10, 101),
		(err: unknown) =>
			err instanceof DomainError &&
			err.statusCode === 404 &&
			err.code === "FEATURE_NOT_FOUND",
	);

	// Review notes: viewers can comment, cannot approve; architects can approve
	const reviewService = createHfDesignService(
		makeStubRepo({ findProjectById: async () => project }),
	);

	const viewerComment = await reviewService.addReviewNote(VIEWER_USER, 10, {
		body: "Looks sharp on mobile.",
		verdict: "comment",
	});
	assert.equal(viewerComment.verdict, "comment");
	assert.equal(viewerComment.authorUid, VIEWER_USER.uid);

	await assert.rejects(
		() =>
			reviewService.addReviewNote(VIEWER_USER, 10, {
				body: "Ship it!",
				verdict: "approved",
			}),
		(err: unknown) =>
			err instanceof DomainError &&
			err.statusCode === 403 &&
			err.code === "FORBIDDEN",
	);

	const architectApproval = await reviewService.addReviewNote(ARCHITECT_USER, 10, {
		body: "Verified parity and tokens.",
		verdict: "approved",
	});
	assert.equal(architectApproval.verdict, "approved");
});
