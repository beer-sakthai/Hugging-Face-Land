import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
	plugins: [react(), tailwindcss()],
	resolve: {
		dedupe: ["react", "react-dom"],
	},
	optimizeDeps: {
		include: ["react", "react-dom", "lucide-react"],
	},
	server: {
		host: "0.0.0.0",
		port: 3000,
		hmr: false,
	},
	build: {
		rollupOptions: {
			output: {
				manualChunks(id) {
					if (!id.includes("node_modules")) return undefined;
					if (id.includes("/three/")) return "vendor-three";
					if (id.includes("/recharts/") || id.includes("/victory-vendor/")) {
						return "vendor-recharts";
					}
					if (id.includes("/d3") || id.includes("/internmap/")) {
						return "vendor-d3";
					}
					if (id.includes("/firebase/") || id.includes("/@firebase/")) {
						return "vendor-firebase";
					}
					if (id.includes("/@tanstack/")) return "vendor-query";
					if (id.includes("/lucide-react/")) return "vendor-icons";
					if (
						id.includes("/react/") ||
						id.includes("/react-dom/") ||
						id.includes("/scheduler/")
					) {
						return "vendor-react";
					}
					return undefined;
				},
			},
		},
	},
});
