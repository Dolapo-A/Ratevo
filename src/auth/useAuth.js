import { createContext, useContext } from "react";

/** Filled by AuthProvider; see AuthProvider.jsx for what each field means. */
export const AuthContext = createContext(null);

const OUTSIDE_PROVIDER = {
	status: "disabled",
	user: null,
	enabled: false,
	sendCode: async () => ({ error: { code: "auth_disabled" } }),
	verifyCode: async () => ({ error: { code: "auth_disabled" } }),
	callbackError: null,
	accountExists: async () => ({ exists: null }),
	signInWithGoogle: async () => ({ error: { code: "auth_disabled" } }),
	signOut: async () => ({ error: null }),
};

/** The current account. Outside a provider (some tests) it reads as "disabled". */
export function useAuth() {
	return useContext(AuthContext) ?? OUTSIDE_PROVIDER;
}
