import { initializeApp, getApps } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";

const projectId =
	process.env.FIREBASE_PROJECT_ID?.trim() ||
	process.env.GOOGLE_CLOUD_PROJECT?.trim() ||
	process.env.GCLOUD_PROJECT?.trim() ||
	undefined;

if (!getApps().length) {
	initializeApp(projectId ? { projectId } : undefined);
}

export const adminAuth = getAuth();
