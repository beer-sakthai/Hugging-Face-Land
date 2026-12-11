import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import "./index.css";
import App from "./App.tsx";
import { WorkspaceErrorBoundary } from "./components/hf/WorkspaceErrorBoundary.tsx";
import { AuthProvider } from "./context/AuthContext.tsx";
import { shouldRetryApiError } from "./lib/apiClient.ts";
import { applyThemeToRoot, readPersistedTheme } from "./lib/themeEngine.ts";

applyThemeToRoot(readPersistedTheme());

const queryClient = new QueryClient({
	defaultOptions: {
		queries: {
			staleTime: 30_000,
			retry: (failureCount, error) => shouldRetryApiError(failureCount, error, 2),
			refetchOnWindowFocus: false,
		},
	},
});

createRoot(document.getElementById("root")!).render(
	<StrictMode>
		<QueryClientProvider client={queryClient}>
			<AuthProvider>
				<WorkspaceErrorBoundary scopeLabel="Application">
					<App />
				</WorkspaceErrorBoundary>
			</AuthProvider>
		</QueryClientProvider>
	</StrictMode>,
);
