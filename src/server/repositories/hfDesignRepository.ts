import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { db } from "../../db/index.ts";
import {
	hfDesignFeatures,
	hfDesignProjects,
	hfReviewNotes,
} from "../../db/schema.ts";
import {
	computeDesignReadiness,
	PUBLIC_HF_DESIGN_SHOWCASE,
	type CreateHfFeatureInput,
	type CreateHfProjectInput,
	type CreateHfReviewInput,
	type HfDesignFeatureDto,
	type HfDesignModality,
	type HfDesignProjectDto,
	type HfDesignServingMode,
	type HfDesignTheme,
	type HfFeatureCategory,
	type HfFeaturePriority,
	type HfFeatureStatus,
	type HfHardwareTier,
	type HfProjectStatus,
	type HfReviewNoteDto,
	type HfReviewVerdict,
	type UpdateHfFeatureInput,
	type UpdateHfProjectInput,
} from "../../shared/hfDesignContracts.ts";

function safeParseJsonArray(raw: string): string[] {
	try {
		const parsed = JSON.parse(raw) as unknown;
		if (Array.isArray(parsed)) {
			return parsed.filter((item): item is string => typeof item === "string");
		}
		return [];
	} catch {
		return [];
	}
}

function safeParseJsonRecord(raw: string): Record<string, string> {
	try {
		const parsed = JSON.parse(raw) as unknown;
		if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
			const out: Record<string, string> = {};
			for (const [k, v] of Object.entries(parsed)) {
				if (typeof v === "string") out[k] = v;
			}
			return out;
		}
		return {};
	} catch {
		return {};
	}
}

function mapFeatureRow(
	row: typeof hfDesignFeatures.$inferSelect,
): HfDesignFeatureDto {
	return {
		id: row.id,
		orgId: row.orgId,
		projectId: row.projectId,
		category: row.category as HfFeatureCategory,
		title: row.title,
		specification: row.specification,
		priority: row.priority as HfFeaturePriority,
		status: row.status as HfFeatureStatus,
		designTokens: safeParseJsonRecord(row.designTokensJson),
		updatedByUid: row.updatedByUid,
		createdAt: row.createdAt.toISOString(),
		updatedAt: row.updatedAt.toISOString(),
	};
}

function mapReviewRow(
	row: typeof hfReviewNotes.$inferSelect,
): HfReviewNoteDto {
	return {
		id: row.id,
		orgId: row.orgId,
		projectId: row.projectId,
		authorUid: row.authorUid,
		authorEmail: row.authorEmail,
		body: row.body,
		verdict: row.verdict as HfReviewVerdict,
		createdAt: row.createdAt.toISOString(),
	};
}

function mapProjectRow(
	row: typeof hfDesignProjects.$inferSelect,
	features: HfDesignFeatureDto[],
	reviewNotes: HfReviewNoteDto[],
): HfDesignProjectDto {
	return {
		id: row.id,
		orgId: row.orgId,
		ownerUid: row.ownerUid,
		slug: row.slug,
		title: row.title,
		hfRepoId: row.hfRepoId,
		modality: row.modality as HfDesignModality,
		hardwareTier: row.hardwareTier as HfHardwareTier,
		servingMode: row.servingMode as HfDesignServingMode,
		designSystemTheme: row.designSystemTheme as HfDesignTheme,
		license: row.license,
		status: row.status as HfProjectStatus,
		summary: row.summary,
		tags: safeParseJsonArray(row.tagsJson),
		createdAt: row.createdAt.toISOString(),
		updatedAt: row.updatedAt.toISOString(),
		features,
		reviewNotes,
		readinessPct: computeDesignReadiness(features),
	};
}

export const hfDesignRepository = {
	/**
	 * Idempotently seeds starter Hugging Face Design projects for an empty tenant org.
	 * Uses unique index (org_id, slug) with onConflictDoNothing to stay concurrency-safe.
	 */
	async ensureStarterProjects(orgId: string, ownerUid: string): Promise<void> {
		try {
			const existing = await db
				.select({ id: hfDesignProjects.id })
				.from(hfDesignProjects)
				.where(eq(hfDesignProjects.orgId, orgId))
				.limit(1);

			if (existing.length > 0) return;

			for (const seed of PUBLIC_HF_DESIGN_SHOWCASE) {
				const inserted = await db
					.insert(hfDesignProjects)
					.values({
						orgId,
						ownerUid,
						slug: seed.slug,
						title: seed.title,
						hfRepoId: seed.hfRepoId,
						modality: seed.modality,
						hardwareTier: seed.hardwareTier,
						servingMode: seed.servingMode,
						designSystemTheme: seed.designSystemTheme,
						license: seed.license,
						status: seed.status,
						summary: seed.summary,
						tagsJson: JSON.stringify(seed.tags),
					})
					.onConflictDoNothing({
						target: [hfDesignProjects.orgId, hfDesignProjects.slug],
					})
					.returning({ id: hfDesignProjects.id });

				const projectId = inserted[0]?.id;
				if (!projectId) continue;

				if (seed.features.length > 0) {
					await db.insert(hfDesignFeatures).values(
						seed.features.map((f) => ({
							orgId,
							projectId,
							category: f.category,
							title: f.title,
							specification: f.specification,
							priority: f.priority,
							status: f.status,
							designTokensJson: JSON.stringify(f.designTokens),
							updatedByUid: ownerUid,
						})),
					);
				}

				if (seed.reviewNotes.length > 0) {
					await db.insert(hfReviewNotes).values(
						seed.reviewNotes.map((r) => ({
							orgId,
							projectId,
							authorUid: ownerUid,
							authorEmail: r.authorEmail,
							body: r.body,
							verdict: r.verdict,
						})),
					);
				}
			}
		} catch (error) {
			console.error("Starter project seeding failed:", error);
			throw new Error("Unable to initialize workspace projects.", {
				cause: error,
			});
		}
	},

	/**
	 * Fetches all projects for an org along with features & review notes
	 * in 3 bounded indexed queries (zero N+1 queries).
	 */
	async listProjectsWithDetails(orgId: string): Promise<HfDesignProjectDto[]> {
		try {
			const projectRows = await db
				.select()
				.from(hfDesignProjects)
				.where(eq(hfDesignProjects.orgId, orgId))
				.orderBy(desc(hfDesignProjects.updatedAt), desc(hfDesignProjects.id));

			if (projectRows.length === 0) return [];

			const projectIds = projectRows.map((p) => p.id);

			const [featureRows, reviewRows] = await Promise.all([
				db
					.select()
					.from(hfDesignFeatures)
					.where(
						and(
							eq(hfDesignFeatures.orgId, orgId),
							inArray(hfDesignFeatures.projectId, projectIds),
						),
					)
					.orderBy(asc(hfDesignFeatures.priority), asc(hfDesignFeatures.id)),
				db
					.select()
					.from(hfReviewNotes)
					.where(
						and(
							eq(hfReviewNotes.orgId, orgId),
							inArray(hfReviewNotes.projectId, projectIds),
						),
					)
					.orderBy(desc(hfReviewNotes.createdAt)),
			]);

			const featuresByProject = new Map<number, HfDesignFeatureDto[]>();
			for (const row of featureRows) {
				const list = featuresByProject.get(row.projectId) ?? [];
				list.push(mapFeatureRow(row));
				featuresByProject.set(row.projectId, list);
			}

			const reviewsByProject = new Map<number, HfReviewNoteDto[]>();
			for (const row of reviewRows) {
				const list = reviewsByProject.get(row.projectId) ?? [];
				list.push(mapReviewRow(row));
				reviewsByProject.set(row.projectId, list);
			}

			return projectRows.map((p) =>
				mapProjectRow(
					p,
					featuresByProject.get(p.id) ?? [],
					reviewsByProject.get(p.id) ?? [],
				),
			);
		} catch (error) {
			console.error("Database listProjectsWithDetails failed:", error);
			throw new Error("Unable to load design projects right now.", {
				cause: error,
			});
		}
	},

	async findProjectById(
		orgId: string,
		projectId: number,
	): Promise<HfDesignProjectDto | null> {
		try {
			const [project] = await db
				.select()
				.from(hfDesignProjects)
				.where(
					and(
						eq(hfDesignProjects.orgId, orgId),
						eq(hfDesignProjects.id, projectId),
					),
				)
				.limit(1);

			if (!project) return null;

			const [featureRows, reviewRows] = await Promise.all([
				db
					.select()
					.from(hfDesignFeatures)
					.where(
						and(
							eq(hfDesignFeatures.orgId, orgId),
							eq(hfDesignFeatures.projectId, projectId),
						),
					)
					.orderBy(asc(hfDesignFeatures.priority), asc(hfDesignFeatures.id)),
				db
					.select()
					.from(hfReviewNotes)
					.where(
						and(
							eq(hfReviewNotes.orgId, orgId),
							eq(hfReviewNotes.projectId, projectId),
						),
					)
					.orderBy(desc(hfReviewNotes.createdAt)),
			]);

			return mapProjectRow(
				project,
				featureRows.map(mapFeatureRow),
				reviewRows.map(mapReviewRow),
			);
		} catch (error) {
			console.error("Database findProjectById failed:", error);
			throw new Error("Unable to load requested project.", { cause: error });
		}
	},

	async createProject(params: {
		orgId: string;
		ownerUid: string;
		slug: string;
		input: CreateHfProjectInput;
	}): Promise<HfDesignProjectDto> {
		try {
			const [created] = await db
				.insert(hfDesignProjects)
				.values({
					orgId: params.orgId,
					ownerUid: params.ownerUid,
					slug: params.slug,
					title: params.input.title,
					hfRepoId: params.input.hfRepoId,
					modality: params.input.modality,
					hardwareTier: params.input.hardwareTier,
					servingMode: params.input.servingMode,
					designSystemTheme: params.input.designSystemTheme,
					license: params.input.license,
					status: "draft",
					summary: params.input.summary,
					tagsJson: JSON.stringify(params.input.tags),
				})
				.returning();

			return mapProjectRow(created, [], []);
		} catch (error) {
			console.error("Database createProject failed:", error);
			throw new Error("Unable to create design project.", { cause: error });
		}
	},

	async updateProject(params: {
		orgId: string;
		projectId: number;
		input: UpdateHfProjectInput;
	}): Promise<HfDesignProjectDto | null> {
		try {
			const updatePayload: Partial<typeof hfDesignProjects.$inferInsert> = {
				updatedAt: new Date(),
			};
			if (params.input.title !== undefined) updatePayload.title = params.input.title;
			if (params.input.hfRepoId !== undefined)
				updatePayload.hfRepoId = params.input.hfRepoId;
			if (params.input.modality !== undefined)
				updatePayload.modality = params.input.modality;
			if (params.input.hardwareTier !== undefined)
				updatePayload.hardwareTier = params.input.hardwareTier;
			if (params.input.servingMode !== undefined)
				updatePayload.servingMode = params.input.servingMode;
			if (params.input.designSystemTheme !== undefined)
				updatePayload.designSystemTheme = params.input.designSystemTheme;
			if (params.input.license !== undefined)
				updatePayload.license = params.input.license;
			if (params.input.status !== undefined)
				updatePayload.status = params.input.status;
			if (params.input.summary !== undefined)
				updatePayload.summary = params.input.summary;
			if (params.input.tags !== undefined)
				updatePayload.tagsJson = JSON.stringify(params.input.tags);

			const [updated] = await db
				.update(hfDesignProjects)
				.set(updatePayload)
				.where(
					and(
						eq(hfDesignProjects.orgId, params.orgId),
						eq(hfDesignProjects.id, params.projectId),
					),
				)
				.returning({ id: hfDesignProjects.id });

			if (!updated) return null;
			return this.findProjectById(params.orgId, params.projectId);
		} catch (error) {
			console.error("Database updateProject failed:", error);
			throw new Error("Unable to update design project.", { cause: error });
		}
	},

	async deleteProject(orgId: string, projectId: number): Promise<boolean> {
		try {
			const deleted = await db
				.delete(hfDesignProjects)
				.where(
					and(
						eq(hfDesignProjects.orgId, orgId),
						eq(hfDesignProjects.id, projectId),
					),
				)
				.returning({ id: hfDesignProjects.id });
			return deleted.length > 0;
		} catch (error) {
			console.error("Database deleteProject failed:", error);
			throw new Error("Unable to delete design project.", { cause: error });
		}
	},

	async createFeature(params: {
		orgId: string;
		projectId: number;
		updatedByUid: string;
		input: CreateHfFeatureInput;
	}): Promise<HfDesignFeatureDto> {
		try {
			const [created] = await db
				.insert(hfDesignFeatures)
				.values({
					orgId: params.orgId,
					projectId: params.projectId,
					category: params.input.category,
					title: params.input.title,
					specification: params.input.specification,
					priority: params.input.priority,
					status: params.input.status,
					designTokensJson: JSON.stringify(params.input.designTokens),
					updatedByUid: params.updatedByUid,
				})
				.returning();

			await db
				.update(hfDesignProjects)
				.set({ updatedAt: new Date() })
				.where(
					and(
						eq(hfDesignProjects.orgId, params.orgId),
						eq(hfDesignProjects.id, params.projectId),
					),
				);

			return mapFeatureRow(created);
		} catch (error) {
			console.error("Database createFeature failed:", error);
			throw new Error("Unable to add design feature.", { cause: error });
		}
	},

	async updateFeature(params: {
		orgId: string;
		projectId: number;
		featureId: number;
		updatedByUid: string;
		input: UpdateHfFeatureInput;
	}): Promise<HfDesignFeatureDto | null> {
		try {
			const patch: Partial<typeof hfDesignFeatures.$inferInsert> = {
				updatedByUid: params.updatedByUid,
				updatedAt: new Date(),
			};
			if (params.input.category !== undefined)
				patch.category = params.input.category;
			if (params.input.title !== undefined) patch.title = params.input.title;
			if (params.input.specification !== undefined)
				patch.specification = params.input.specification;
			if (params.input.priority !== undefined)
				patch.priority = params.input.priority;
			if (params.input.status !== undefined) patch.status = params.input.status;
			if (params.input.designTokens !== undefined) {
				patch.designTokensJson = JSON.stringify(params.input.designTokens);
			}

			const [updated] = await db
				.update(hfDesignFeatures)
				.set(patch)
				.where(
					and(
						eq(hfDesignFeatures.orgId, params.orgId),
						eq(hfDesignFeatures.projectId, params.projectId),
						eq(hfDesignFeatures.id, params.featureId),
					),
				)
				.returning();

			if (!updated) return null;

			await db
				.update(hfDesignProjects)
				.set({ updatedAt: new Date() })
				.where(
					and(
						eq(hfDesignProjects.orgId, params.orgId),
						eq(hfDesignProjects.id, params.projectId),
					),
				);

			return mapFeatureRow(updated);
		} catch (error) {
			console.error("Database updateFeature failed:", error);
			throw new Error("Unable to update design feature.", { cause: error });
		}
	},

	async deleteFeature(params: {
		orgId: string;
		projectId: number;
		featureId: number;
	}): Promise<boolean> {
		try {
			const deleted = await db
				.delete(hfDesignFeatures)
				.where(
					and(
						eq(hfDesignFeatures.orgId, params.orgId),
						eq(hfDesignFeatures.projectId, params.projectId),
						eq(hfDesignFeatures.id, params.featureId),
					),
				)
				.returning({ id: hfDesignFeatures.id });
			return deleted.length > 0;
		} catch (error) {
			console.error("Database deleteFeature failed:", error);
			throw new Error("Unable to remove design feature.", { cause: error });
		}
	},

	async createReviewNote(params: {
		orgId: string;
		projectId: number;
		authorUid: string;
		authorEmail: string;
		input: CreateHfReviewInput;
	}): Promise<HfReviewNoteDto> {
		try {
			const [created] = await db
				.insert(hfReviewNotes)
				.values({
					orgId: params.orgId,
					projectId: params.projectId,
					authorUid: params.authorUid,
					authorEmail: params.authorEmail,
					body: params.input.body,
					verdict: params.input.verdict,
				})
				.returning();

			return mapReviewRow(created);
		} catch (error) {
			console.error("Database createReviewNote failed:", error);
			throw new Error("Unable to save design review note.", { cause: error });
		}
	},
};
