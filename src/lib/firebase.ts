import { initializeApp, getApps, type FirebaseOptions } from "firebase/app";
import { getAuth, GoogleAuthProvider, type Auth } from "firebase/auth";

const firebaseConfig: FirebaseOptions = {
	apiKey: import.meta.env.VITE_FIREBASE_API_KEY?.trim() || undefined,
	authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN?.trim() || undefined,
	projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID?.trim() || undefined,
	storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET?.trim() || undefined,
	messagingSenderId:
		import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID?.trim() || undefined,
	appId: import.meta.env.VITE_FIREBASE_APP_ID?.trim() || undefined,
};

export const isFirebaseConfigured = Boolean(
	firebaseConfig.apiKey && firebaseConfig.projectId,
);

const app = isFirebaseConfigured
	? getApps().length
		? getApps()[0]
		: initializeApp(firebaseConfig)
	: null;

export const auth: Auth | null = app ? getAuth(app) : null;
export const googleAuthProvider = new GoogleAuthProvider();
googleAuthProvider.setCustomParameters({ prompt: "select_account" });
