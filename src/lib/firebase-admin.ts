import { initializeApp, getApps } from "firebase-admin/app";
import { getAuth, type Auth } from "firebase-admin/auth";

let cachedAdminAuth: Auth | null = null;

export function getAdminAuth(): Auth {
	if (cachedAdminAuth) {
		return cachedAdminAuth;
	}
	const projectId =
		process.env.FIREBASE_PROJECT_ID?.trim() ||
		process.env.GOOGLE_CLOUD_PROJECT?.trim() ||
		process.env.GCLOUD_PROJECT?.trim() ||
		undefined;

	if (!getApps().length) {
		initializeApp(projectId ? { projectId } : undefined);
	}
	cachedAdminAuth = getAuth();
	return cachedAdminAuth;
}
