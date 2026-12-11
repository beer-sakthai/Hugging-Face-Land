import { Router, type RequestHandler, type Response } from "express";
import { ZodError } from "zod";
import {
	requireAuth,
	requireRole,
	type AuthRequest,
} from "../../middleware/auth.ts";
import {
	CreateHfFeatureSchema,
	CreateHfProjectSchema,
	CreateHfReviewSchema,
	UpdateHfFeatureSchema,
	UpdateHfProjectSchema,
} from "../../shared/hfDesignContracts.ts";
import {
	DomainError,
	hfDesignService,
} from "../services/hfDesignService.ts";

export interface HfDesignControllerDeps {
	service: typeof hfDesignService;
	authMiddleware: RequestHandler;
	roleMiddleware: typeof requireRole;
}

function parsePositiveIntParam(raw: string | string[] | undefined): number | null {
	const value = Array.isArray(raw) ? raw[0] : raw;
	if (!value || !/^\d+$/.test(value)) return null;
	const parsed = Number.parseInt(value, 10);
	return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
}

function sendError(res: Response, error: unknown): void {
	if (error instanceof ZodError) {
		const details: Record<string, string[]> = {};
		for (const issue of error.issues) {
			const key = issue.path.join(".") || "_root";
			details[key] = [...(details[key] ?? []), issue.message];
		}
		res.status(400).json({
			error: {
				code: "VALIDATION_ERROR",
				message: error.issues[0]?.message ?? "Invalid request payload.",
				details,
			},
		});
		return;
	}

	if (error instanceof DomainError) {
		res.status(error.statusCode).json({
			error: {
				code: error.code,
				message: error.message,
			},
		});
		return;
	}

	console.error("HF Design Controller unexpected error:", error);
	res.status(500).json({
		error: {
			code: "INTERNAL_ERROR",
			message:
				error instanceof Error
					? error.message
					: "An unexpected error occurred. Please try again.",
		},
	});
}

export function createHfDesignRouter(
	deps: Partial<HfDesignControllerDeps> = {},
): Router {
	const service = deps.service ?? hfDesignService;
	const authMiddleware = deps.authMiddleware ?? requireAuth;
	const roleMiddleware = deps.roleMiddleware ?? requireRole;
	const router = Router();

	// Public curated showcase (read-only) for visitors prior to Google Sign-In
	router.get("/showcase", (_req, res) => {
		res.status(200).json(service.getPublicShowcase());
	});

	// Authenticated multi-tenant workspace loader
	router.get("/projects", authMiddleware, async (req: AuthRequest, res) => {
		try {
			const payload = await service.getWorkspaceForUser(req.authUser!);
			res.status(200).json(payload);
		} catch (error) {
			sendError(res, error);
		}
	});

	router.post(
		"/projects",
		authMiddleware,
		roleMiddleware(["admin", "architect"]),
		async (req: AuthRequest, res) => {
			try {
				const parsed = CreateHfProjectSchema.parse(req.body);
				const project = await service.createProject(
					req.authUser!,
					parsed,
				);
				res.status(201).json({ project });
			} catch (error) {
				sendError(res, error);
			}
		},
	);

	router.patch(
		"/projects/:id",
		authMiddleware,
		roleMiddleware(["admin", "architect"]),
		async (req: AuthRequest, res) => {
			try {
				const projectId = parsePositiveIntParam(req.params.id);
				if (!projectId) {
					res.status(400).json({
						error: {
							code: "INVALID_ID",
							message: "Project ID must be a positive integer.",
						},
					});
					return;
				}
				const parsed = UpdateHfProjectSchema.parse(req.body);
				const project = await service.updateProject(
					req.authUser!,
					projectId,
					parsed,
				);
				res.status(200).json({ project });
			} catch (error) {
				sendError(res, error);
			}
		},
	);

	router.delete(
		"/projects/:id",
		authMiddleware,
		roleMiddleware(["admin", "architect"]),
		async (req: AuthRequest, res) => {
			try {
				const projectId = parsePositiveIntParam(req.params.id);
				if (!projectId) {
					res.status(400).json({
						error: {
							code: "INVALID_ID",
							message: "Project ID must be a positive integer.",
						},
					});
					return;
				}
				await service.deleteProject(req.authUser!, projectId);
				res.status(200).json({ deletedId: projectId });
			} catch (error) {
				sendError(res, error);
			}
		},
	);

	router.post(
		"/projects/:id/features",
		authMiddleware,
		roleMiddleware(["admin", "architect"]),
		async (req: AuthRequest, res) => {
			try {
				const projectId = parsePositiveIntParam(req.params.id);
				if (!projectId) {
					res.status(400).json({
						error: {
							code: "INVALID_ID",
							message: "Project ID must be a positive integer.",
						},
					});
					return;
				}
				const parsed = CreateHfFeatureSchema.parse(req.body);
				const feature = await service.addFeature(
					req.authUser!,
					projectId,
					parsed,
				);
				res.status(201).json({ feature });
			} catch (error) {
				sendError(res, error);
			}
		},
	);

	router.patch(
		"/projects/:id/features/:featureId",
		authMiddleware,
		roleMiddleware(["admin", "architect"]),
		async (req: AuthRequest, res) => {
			try {
				const projectId = parsePositiveIntParam(req.params.id);
				const featureId = parsePositiveIntParam(req.params.featureId);
				if (!projectId || !featureId) {
					res.status(400).json({
						error: {
							code: "INVALID_ID",
							message: "Project ID and Feature ID must be positive integers.",
						},
					});
					return;
				}
				const parsed = UpdateHfFeatureSchema.parse(req.body);
				const feature = await service.updateFeature(
					req.authUser!,
					projectId,
					featureId,
					parsed,
				);
				res.status(200).json({ feature });
			} catch (error) {
				sendError(res, error);
			}
		},
	);

	router.delete(
		"/projects/:id/features/:featureId",
		authMiddleware,
		roleMiddleware(["admin", "architect"]),
		async (req: AuthRequest, res) => {
			try {
				const projectId = parsePositiveIntParam(req.params.id);
				const featureId = parsePositiveIntParam(req.params.featureId);
				if (!projectId || !featureId) {
					res.status(400).json({
						error: {
							code: "INVALID_ID",
							message: "Project ID and Feature ID must be positive integers.",
						},
					});
					return;
				}
				await service.deleteFeature(
					req.authUser!,
					projectId,
					featureId,
				);
				res.status(200).json({ deletedFeatureId: featureId });
			} catch (error) {
				sendError(res, error);
			}
		},
	);

	router.post(
		"/projects/:id/reviews",
		authMiddleware,
		async (req: AuthRequest, res) => {
			try {
				const projectId = parsePositiveIntParam(req.params.id);
				if (!projectId) {
					res.status(400).json({
						error: {
							code: "INVALID_ID",
							message: "Project ID must be a positive integer.",
						},
					});
					return;
				}
				const parsed = CreateHfReviewSchema.parse(req.body);
				const reviewNote = await service.addReviewNote(
					req.authUser!,
					projectId,
					parsed,
				);
				res.status(201).json({ reviewNote });
			} catch (error) {
				sendError(res, error);
			}
		},
	);

	return router;
}
