import { createContext, useContext } from "react";
import type { User } from "firebase/auth";

export interface AuthContextValue {
	firebaseUser: User | null;
	authReady: boolean;
	authBusy: boolean;
	authError: string | null;
	getAccessToken: () => Promise<string | null>;
	signInWithGoogle: () => Promise<void>;
	logout: () => Promise<void>;
	clearAuthError: () => void;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
	const ctx = useContext(AuthContext);
	if (!ctx) {
		throw new Error("useAuth must be used inside AuthProvider");
	}
	return ctx;
}
