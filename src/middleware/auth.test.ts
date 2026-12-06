import test from "node:test";
import assert from "node:assert/strict";
import type { NextFunction, Response } from "express";
import type { DecodedIdToken } from "firebase-admin/auth";
import {
	createRequireAuth,
	requireRole,
	type AuthRequest,
} from "./auth";
import type { AuthUserProfile } from "../shared/hfDesignContracts";

function createMockResponse() {
	let statusCode = 200;
	let jsonBody: unknown = null;
	const res = {
		status(code: number) {
			statusCode = code;
			return this;
		},
		json(body: unknown) {
			jsonBody = body;
			return this;
		},
	} as unknown as Response;
	return {
		res,
		getStatus: () => statusCode,
		getBody: () => jsonBody as { error?: { code: string; message: string } },
	};
}

test("createRequireAuth rejects missing, non-Bearer, and empty Bearer tokens with 401 UNAUTHORIZED", async () => {
	const middleware = createRequireAuth({
		verifyIdToken: async () => {
			throw new Error("should not be called");
		},
		getOrCreateUser: async () => {
			throw new Error("should not be called");
		},
	});

	for (const authorization of [undefined, "Basic abc123", "Bearer   "]) {
		const req = { headers: authorization ? { authorization } : {} } as AuthRequest;
		const { res, getStatus, getBody } = createMockResponse();
		let nextCalled = false;
		const next: NextFunction = () => {
			nextCalled = true;
		};

		await middleware(req, res, next);
		assert.equal(nextCalled, false);
		assert.equal(getStatus(), 401);
		assert.equal(getBody().error?.code, "UNAUTHORIZED");
	}
});

test("createRequireAuth verifies Bearer token, hydrates req.firebaseToken & req.authUser, and applies email/name fallbacks", async () => {
	let receivedToken = "";
	let receivedUserArgs: { uid: string; email: string; displayName: string } | null = null;
	const fakeProfile: AuthUserProfile = {
		id: 1,
		uid: "uid-42",
		email: "uid-42@users.hf-land.local",
		displayName: "HF Architect",
		orgId: "org-1",
		role: "architect",
	};

	const middleware = createRequireAuth({
		verifyIdToken: async (token) => {
			receivedToken = token;
			return { uid: "uid-42" } as DecodedIdToken;
		},
		getOrCreateUser: async (params) => {
			receivedUserArgs = params;
			return fakeProfile;
		},
	});

	const req = { headers: { authorization: "Bearer token-xyz" } } as AuthRequest;
	const { res, getStatus } = createMockResponse();
	let nextCalled = false;

	await middleware(req, res, () => {
		nextCalled = true;
	});

	assert.equal(nextCalled, true);
	assert.equal(getStatus(), 200);
	assert.equal(receivedToken, "token-xyz");
	assert.deepEqual(receivedUserArgs, {
		uid: "uid-42",
		email: "uid-42@users.hf-land.local",
		displayName: "HF Architect",
	});
	assert.equal(req.firebaseToken?.uid, "uid-42");
	assert.deepEqual(req.authUser, fakeProfile);
});

test("createRequireAuth returns 401 INVALID_TOKEN when token verification fails", async (t) => {
	const originalConsoleError = console.error;
	console.error = () => {};
	t.after(() => {
		console.error = originalConsoleError;
	});

	const middleware = createRequireAuth({
		verifyIdToken: async () => {
			throw new Error("Token expired");
		},
		getOrCreateUser: async () => {
			throw new Error("should not be called");
		},
	});

	const req = { headers: { authorization: "Bearer expired-token" } } as AuthRequest;
	const { res, getStatus, getBody } = createMockResponse();
	let nextCalled = false;

	await middleware(req, res, () => {
		nextCalled = true;
	});

	assert.equal(nextCalled, false);
	assert.equal(getStatus(), 401);
	assert.equal(getBody().error?.code, "INVALID_TOKEN");
});

test("requireRole enforces 401 without user, 403 for disallowed roles, and passes allowed roles", () => {
	const guard = requireRole(["admin", "architect"]);

	// Missing req.authUser -> 401
	{
		const req = {} as AuthRequest;
		const { res, getStatus, getBody } = createMockResponse();
		let nextCalled = false;
		guard(req, res, () => {
			nextCalled = true;
		});
		assert.equal(nextCalled, false);
		assert.equal(getStatus(), 401);
		assert.equal(getBody().error?.code, "UNAUTHORIZED");
	}

	// Viewer role -> 403
	{
		const req = {
			authUser: {
				id: 2,
				uid: "u-viewer",
				email: "viewer@example.com",
				displayName: "Viewer",
				orgId: "org-1",
				role: "viewer",
			},
		} as AuthRequest;
		const { res, getStatus, getBody } = createMockResponse();
		let nextCalled = false;
		guard(req, res, () => {
			nextCalled = true;
		});
		assert.equal(nextCalled, false);
		assert.equal(getStatus(), 403);
		assert.equal(getBody().error?.code, "FORBIDDEN");
	}

	// Architect role -> next()
	{
		const req = {
			authUser: {
				id: 3,
				uid: "u-arch",
				email: "arch@example.com",
				displayName: "Architect",
				orgId: "org-1",
				role: "architect",
			},
		} as AuthRequest;
		const { res, getStatus } = createMockResponse();
		let nextCalled = false;
		guard(req, res, () => {
			nextCalled = true;
		});
		assert.equal(nextCalled, true);
		assert.equal(getStatus(), 200);
	}
});
