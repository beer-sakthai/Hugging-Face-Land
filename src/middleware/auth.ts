import type { NextFunction, Request, Response } from "express";
import type { DecodedIdToken } from "firebase-admin/auth";
import { getAdminAuth } from "../lib/firebase-admin.ts";
import { getOrCreateUser } from "../db/users.ts";
import type { AuthUserProfile, UserRole } from "../shared/hfDesignContracts.ts";

export interface AuthRequest extends Request {
	firebaseToken?: DecodedIdToken;
	authUser?: AuthUserProfile;
}

export interface RequireAuthDeps {
	verifyIdToken: (token: string) => Promise<DecodedIdToken>;
	getOrCreateUser: typeof getOrCreateUser;
}

export const createRequireAuth =
	(deps: RequireAuthDeps) =>
	async (
		req: AuthRequest,
		res: Response,
		next: NextFunction,
	): Promise<void> => {
		const authHeader = req.headers.authorization;
		if (!authHeader || !authHeader.startsWith("Bearer ")) {
			res.status(401).json({
				error: {
					code: "UNAUTHORIZED",
					message:
						"Sign in with Google to access your Hugging Face Design workspace.",
				},
			});
			return;
		}

		const token = authHeader.slice("Bearer ".length).trim();
		if (!token) {
			res.status(401).json({
				error: {
					code: "UNAUTHORIZED",
					message: "Missing authentication bearer token.",
				},
			});
			return;
		}

		try {
			const decoded = await deps.verifyIdToken(token);
			req.firebaseToken = decoded;
			const profile = await deps.getOrCreateUser({
				uid: decoded.uid,
				email: decoded.email ?? `${decoded.uid}@users.hf-land.local`,
				displayName:
					decoded.name ?? decoded.email?.split("@")[0] ?? "HF Architect",
			});
			req.authUser = profile;
			next();
		} catch (error) {
			console.error("Auth verification failed:", error);
			res.status(401).json({
				error: {
					code: "INVALID_TOKEN",
					message: "Your session expired or is invalid. Please sign in again.",
				},
			});
		}
	};

export const requireAuth = createRequireAuth({
	verifyIdToken: (token) => getAdminAuth().verifyIdToken(token),
	getOrCreateUser,
});

export const requireRole =
	(allowedRoles: UserRole[]) =>
	(req: AuthRequest, res: Response, next: NextFunction): void => {
		const user = req.authUser;
		if (!user) {
			res.status(401).json({
				error: {
					code: "UNAUTHORIZED",
					message: "Authentication required.",
				},
			});
			return;
		}
		if (!allowedRoles.includes(user.role)) {
			res.status(403).json({
				error: {
					code: "FORBIDDEN",
					message: `Role '${user.role}' is not permitted to perform this action.`,
				},
			});
			return;
		}
		next();
	};
