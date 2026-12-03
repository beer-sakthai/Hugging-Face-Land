import { useCallback, useEffect, useState, type ReactNode } from "react";
import {
	onAuthStateChanged,
	signInWithPopup,
	signOut,
	type User,
} from "firebase/auth";
import { auth, googleAuthProvider } from "../lib/firebase";
import { AuthContext } from "./useAuth";

export function AuthProvider({ children }: { children: ReactNode }) {
	const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
	const [authReady, setAuthReady] = useState(false);
	const [authBusy, setAuthBusy] = useState(false);
	const [authError, setAuthError] = useState<string | null>(null);

	useEffect(() => {
		if (!auth) {
			setFirebaseUser(null);
			setAuthReady(true);
			return;
		}
		const unsubscribe = onAuthStateChanged(auth, (user) => {
			setFirebaseUser(user);
			setAuthReady(true);
		});
		return unsubscribe;
	}, []);

	// Retrieve Firebase ID token strictly in memory (never stored in localStorage)
	const getAccessToken = useCallback(async (): Promise<string | null> => {
		if (!auth?.currentUser) return null;
		try {
			return await auth.currentUser.getIdToken();
		} catch {
			return null;
		}
	}, []);

	const signInWithGoogle = useCallback(async () => {
		if (!auth) {
			setAuthError(
				"Firebase sign-in is not configured in this environment. Set VITE_FIREBASE_* environment variables to enable Google sign-in.",
			);
			return;
		}
		setAuthBusy(true);
		setAuthError(null);
		try {
			await signInWithPopup(auth, googleAuthProvider);
		} catch (error) {
			const message =
				error instanceof Error
					? error.message.replace(/^Firebase:\s*/i, "")
					: "Google sign-in could not complete. Please allow popups and try again.";
			setAuthError(message);
		} finally {
			setAuthBusy(false);
		}
	}, []);

	const logout = useCallback(async () => {
		if (!auth) {
			setFirebaseUser(null);
			return;
		}
		setAuthBusy(true);
		setAuthError(null);
		try {
			await signOut(auth);
		} catch {
			setAuthError("Sign-out failed. Please refresh and try again.");
		} finally {
			setAuthBusy(false);
		}
	}, []);

	return (
		<AuthContext.Provider
			value={{
				firebaseUser,
				authReady,
				authBusy,
				authError,
				getAccessToken,
				signInWithGoogle,
				logout,
				clearAuthError: () => setAuthError(null),
			}}
		>
			{children}
		</AuthContext.Provider>
	);
}
