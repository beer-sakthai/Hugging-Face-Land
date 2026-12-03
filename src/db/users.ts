import { db } from "./index.ts";
import { users } from "./schema.ts";
import type { AuthUserProfile, UserRole } from "../shared/hfDesignContracts.ts";

const INITIAL_ADMIN_EMAIL = "beernanthasit@gmail.com";

export async function getOrCreateUser(params: {
	uid: string;
	email: string;
	displayName: string;
}): Promise<AuthUserProfile> {
	const normalizedEmail = params.email.trim().toLowerCase();
	const defaultRole: UserRole =
		normalizedEmail === INITIAL_ADMIN_EMAIL ? "admin" : "architect";
	const safeName =
		params.displayName.trim().slice(0, 80) ||
		normalizedEmail.split("@")[0] ||
		"HF Architect";

	try {
		const [row] = await db
			.insert(users)
			.values({
				uid: params.uid,
				email: normalizedEmail,
				displayName: safeName,
				role: defaultRole,
				orgId: "org-hf-land",
			})
			.onConflictDoUpdate({
				target: users.uid,
				set: {
					email: normalizedEmail,
					displayName: safeName,
					updatedAt: new Date(),
				},
			})
			.returning();

		return {
			id: row.id,
			uid: row.uid,
			email: row.email,
			displayName: row.displayName,
			role:
				row.role === "admin" || row.role === "architect" || row.role === "viewer"
					? row.role
					: "architect",
			orgId: row.orgId,
		};
	} catch (error) {
		console.error("Database user sync failed:", error);
		throw new Error("Unable to synchronize user profile. Please try again.", {
			cause: error,
		});
	}
}
