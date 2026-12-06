import crypto from "node:crypto";
import { hfDesignRepository } from "../repositories/hfDesignRepository.ts";
import {
	canRoleMutate,
	PUBLIC_HF_DESIGN_SHOWCASE,
	slugifyHfTitle,
	type AuthUserProfile,
	type CreateHfFeatureInput,
	type CreateHfProjectInput,
	type CreateHfReviewInput,
	type HfDesignFeatureDto,
	type HfDesignProjectDto,
	type HfDesignStudioPayload,
	type HfReviewNoteDto,
	type UpdateHfFeatureInput,
	type UpdateHfProjectInput,
} from "../../shared/hfDesignContracts.ts";

export class DomainError extends Error {
	readonly statusCode: number;
	readonly code: string;

	constructor(statusCode: number, code: string, message: string) {
		super(message);
		this.statusCode = statusCode;
		this.code = code;
	}
}

export type HfDesignRepositoryPort = typeof hfDesignRepository;

export function createHfDesignService(repo: HfDesignRepositoryPort) {
	return {
		getPublicShowcase(): HfDesignStudioPayload {
			return {
				authenticated: false,
				user: null,
				projects: PUBLIC_HF_DESIGN_SHOWCASE,
			};
		},

		async getWorkspaceForUser(
			user: AuthUserProfile,
		): Promise<HfDesignStudioPayload> {
			await repo.ensureStarterProjects(user.orgId, user.uid);
			const projects = await repo.listProjectsWithDetails(user.orgId);
			return {
				authenticated: true,
				user,
				projects,
			};
		},

		async createProject(
			user: AuthUserProfile,
			input: CreateHfProjectInput,
		): Promise<HfDesignProjectDto> {
			if (!canRoleMutate(user.role)) {
				throw new DomainError(
					403,
					"FORBIDDEN",
					"Viewer accounts cannot create new Hugging Face design projects.",
				);
			}

			const suffix = crypto.randomBytes(3).toString("hex");
			const slug = `${slugifyHfTitle(input.title)}-${suffix}`;

			return repo.createProject({
				orgId: user.orgId,
				ownerUid: user.uid,
				slug,
				input,
			});
		},

		async updateProject(
			user: AuthUserProfile,
			projectId: number,
			input: UpdateHfProjectInput,
		): Promise<HfDesignProjectDto> {
			if (!canRoleMutate(user.role)) {
				throw new DomainError(
					403,
					"FORBIDDEN",
					"Viewer accounts cannot modify design projects.",
				);
			}

			const existing = await repo.findProjectById(user.orgId, projectId);
			if (!existing) {
				throw new DomainError(
					404,
					"PROJECT_NOT_FOUND",
					"Hugging Face design project not found in your organization.",
				);
			}

			if (input.status === "published" && existing.features.length === 0) {
				throw new DomainError(
					409,
					"INCOMPLETE_DESIGN_SPEC",
					"Add at least one design feature specification before publishing this Model Card.",
				);
			}

			const updated = await repo.updateProject({
				orgId: user.orgId,
				projectId,
				input,
			});
			if (!updated) {
				throw new DomainError(
					404,
					"PROJECT_NOT_FOUND",
					"Design project not found.",
				);
			}
			return updated;
		},

		async deleteProject(
			user: AuthUserProfile,
			projectId: number,
		): Promise<void> {
			if (!canRoleMutate(user.role)) {
				throw new DomainError(
					403,
					"FORBIDDEN",
					"Only admins and architects can delete design projects.",
				);
			}

			const deleted = await repo.deleteProject(user.orgId, projectId);
			if (!deleted) {
				throw new DomainError(
					404,
					"PROJECT_NOT_FOUND",
					"Design project not found.",
				);
			}
		},

		async addFeature(
			user: AuthUserProfile,
			projectId: number,
			input: CreateHfFeatureInput,
		): Promise<HfDesignFeatureDto> {
			if (!canRoleMutate(user.role)) {
				throw new DomainError(
					403,
					"FORBIDDEN",
					"Viewer accounts cannot add feature specifications.",
				);
			}

			const existing = await repo.findProjectById(user.orgId, projectId);
			if (!existing) {
				throw new DomainError(
					404,
					"PROJECT_NOT_FOUND",
					"Design project not found.",
				);
			}

			return repo.createFeature({
				orgId: user.orgId,
				projectId,
				updatedByUid: user.uid,
				input,
			});
		},

		async updateFeature(
			user: AuthUserProfile,
			projectId: number,
			featureId: number,
			input: UpdateHfFeatureInput,
		): Promise<HfDesignFeatureDto> {
			if (!canRoleMutate(user.role)) {
				throw new DomainError(
					403,
					"FORBIDDEN",
					"Viewer accounts cannot update feature specifications.",
				);
			}

			const updated = await repo.updateFeature({
				orgId: user.orgId,
				projectId,
				featureId,
				updatedByUid: user.uid,
				input,
			});
			if (!updated) {
				throw new DomainError(
					404,
					"FEATURE_NOT_FOUND",
					"Design feature not found.",
				);
			}
			return updated;
		},

		async deleteFeature(
			user: AuthUserProfile,
			projectId: number,
			featureId: number,
		): Promise<void> {
			if (!canRoleMutate(user.role)) {
				throw new DomainError(
					403,
					"FORBIDDEN",
					"Viewer accounts cannot remove feature specifications.",
				);
			}

			const deleted = await repo.deleteFeature({
				orgId: user.orgId,
				projectId,
				featureId,
			});
			if (!deleted) {
				throw new DomainError(
					404,
					"FEATURE_NOT_FOUND",
					"Design feature not found.",
				);
			}
		},

		async addReviewNote(
			user: AuthUserProfile,
			projectId: number,
			input: CreateHfReviewInput,
		): Promise<HfReviewNoteDto> {
			const existing = await repo.findProjectById(user.orgId, projectId);
			if (!existing) {
				throw new DomainError(
					404,
					"PROJECT_NOT_FOUND",
					"Design project not found.",
				);
			}

			if (input.verdict === "approved" && !canRoleMutate(user.role)) {
				throw new DomainError(
					403,
					"FORBIDDEN",
					"Viewer accounts can leave comments, but only admins or architects can approve releases.",
				);
			}

			return repo.createReviewNote({
				orgId: user.orgId,
				projectId,
				authorUid: user.uid,
				authorEmail: user.email,
				input,
			});
		},
	};
}

export const hfDesignService = createHfDesignService(hfDesignRepository);
