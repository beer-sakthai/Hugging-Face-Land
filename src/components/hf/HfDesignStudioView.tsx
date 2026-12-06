import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
	Check,
	CheckCircle2,
	Code2,
	Copy,
	Cpu,
	Download,
	FileCode2,
	Layers,
	LogIn,
	LogOut,
	MessageSquare,
	Palette,
	Plus,
	ShieldCheck,
	Sparkles,
	Trash2,
} from "lucide-react";
import { useAuth } from "../../context/useAuth";
import {
	canRoleMutate,
	generateHfModelCardMarkdown,
	HF_DESIGN_THEME_PRESETS,
	HF_FEATURE_CATEGORY_META,
	HF_HARDWARE_META,
	type ApiErrorEnvelope,
	type CreateHfFeatureInput,
	type CreateHfProjectInput,
	type CreateHfReviewInput,
	type HfDesignModality,
	type HfDesignProjectDto,
	type HfDesignServingMode,
	type HfDesignStudioPayload,
	type HfDesignTheme,
	type HfFeatureCategory,
	type HfFeaturePriority,
	type HfFeatureStatus,
	type HfHardwareTier,
	type HfProjectStatus,
	type HfReviewVerdict,
} from "../../shared/hfDesignContracts";

const QUERY_KEY = ["hf-design-workspace"] as const;

async function fetchJsonWithAuth<T>(
	url: string,
	token: string | null,
	init?: RequestInit,
): Promise<T> {
	const headers = new Headers(init?.headers);
	if (init?.body && !headers.has("Content-Type")) {
		headers.set("Content-Type", "application/json");
	}
	if (token) {
		headers.set("Authorization", `Bearer ${token}`);
	}
	const res = await fetch(url, { ...init, headers });
	if (!res.ok) {
		const errBody = (await res.json().catch(() => null)) as
			| ApiErrorEnvelope
			| null;
		throw new Error(
			errBody?.error?.message ?? `Request failed with status ${res.status}`,
		);
	}
	return (await res.json()) as T;
}

export function HfDesignStudioView() {
	const queryClient = useQueryClient();
	const {
		firebaseUser,
		authReady,
		authBusy,
		authError,
		getAccessToken,
		signInWithGoogle,
		logout,
		clearAuthError,
	} = useAuth();

	const [selectedProjectId, setSelectedProjectId] = useState<number | null>(
		null,
	);
	const [categoryFilter, setCategoryFilter] = useState<
		HfFeatureCategory | "all"
	>("all");
	const [previewTab, setPreviewTab] = useState<
		"visual-card" | "yaml-markdown" | "tokens-json"
	>("visual-card");
	const [showNewProjectForm, setShowNewProjectForm] = useState(false);
	const [copiedExport, setCopiedExport] = useState(false);
	const [actionFeedback, setActionFeedback] = useState<{
		type: "ok" | "error";
		text: string;
	} | null>(null);

	// New Project form state
	const [projTitle, setProjTitle] = useState("");
	const [projRepoId, setProjRepoId] = useState("");
	const [projModality, setProjModality] =
		useState<HfDesignModality>("llm-chat");
	const [projHardware, setProjHardware] = useState<HfHardwareTier>("l4-24gb");
	const [projServing, setProjServing] =
		useState<HfDesignServingMode>("inference-endpoints");
	const [projTheme, setProjTheme] = useState<HfDesignTheme>("obsidian-gold");
	const [projLicense, setProjLicense] = useState("apache-2.0");
	const [projSummary, setProjSummary] = useState("");

	// New Feature form state
	const [featCategory, setFeatCategory] =
		useState<HfFeatureCategory>("spaces-ui");
	const [featTitle, setFeatTitle] = useState("");
	const [featSpec, setFeatSpec] = useState("");
	const [featPriority, setFeatPriority] = useState<HfFeaturePriority>("p1");

	// Review Note form state
	const [reviewBody, setReviewBody] = useState("");
	const [reviewVerdict, setReviewVerdict] =
		useState<HfReviewVerdict>("comment");

	const workspaceQuery = useQuery<HfDesignStudioPayload>({
		queryKey: [...QUERY_KEY, firebaseUser?.uid ?? "guest"],
		enabled: authReady,
		queryFn: async () => {
			if (!firebaseUser) {
				return fetchJsonWithAuth<HfDesignStudioPayload>(
					"/api/hf-design/showcase",
					null,
				);
			}
			const token = await getAccessToken();
			return fetchJsonWithAuth<HfDesignStudioPayload>(
				"/api/hf-design/projects",
				token,
			);
		},
	});

	const projects = useMemo(
		() => workspaceQuery.data?.projects ?? [],
		[workspaceQuery.data?.projects],
	);
	const currentUser = workspaceQuery.data?.user ?? null;
	const isAuthenticated = Boolean(workspaceQuery.data?.authenticated && currentUser);
	const canEdit = Boolean(isAuthenticated && currentUser && canRoleMutate(currentUser.role));

	const activeProject: HfDesignProjectDto | null = useMemo(() => {
		if (projects.length === 0) return null;
		return (
			projects.find((p) => p.id === selectedProjectId) ?? projects[0] ?? null
		);
	}, [projects, selectedProjectId]);

	const filteredFeatures = useMemo(() => {
		if (!activeProject) return [];
		if (categoryFilter === "all") return activeProject.features;
		return activeProject.features.filter((f) => f.category === categoryFilter);
	}, [activeProject, categoryFilter]);

	const modelCardMarkdown = useMemo(
		() => (activeProject ? generateHfModelCardMarkdown(activeProject) : ""),
		[activeProject],
	);

	const designTokensExport = useMemo(() => {
		if (!activeProject) return "{}";
		const theme = HF_DESIGN_THEME_PRESETS[activeProject.designSystemTheme];
		return JSON.stringify(
			{
				repository: activeProject.hfRepoId,
				theme: theme.label,
				palette: {
					surface: theme.surfaceHex,
					primary: theme.primaryHex,
					secondary: theme.secondaryHex,
					silver: "#e8ecf2",
					copper: "#e59363",
				},
				hardware: HF_HARDWARE_META[activeProject.hardwareTier],
				servingMode: activeProject.servingMode,
				features: activeProject.features.map((f) => ({
					category: f.category,
					title: f.title,
					priority: f.priority,
					status: f.status,
					tokens: f.designTokens,
				})),
			},
			null,
			2,
		);
	}, [activeProject]);

	const createProjectMutation = useMutation({
		mutationFn: async (input: CreateHfProjectInput) => {
			const token = await getAccessToken();
			return fetchJsonWithAuth<{ project: HfDesignProjectDto }>(
				"/api/hf-design/projects",
				token,
				{
					method: "POST",
					body: JSON.stringify(input),
				},
			);
		},
		onSuccess: async ({ project }) => {
			await queryClient.invalidateQueries({ queryKey: QUERY_KEY });
			setSelectedProjectId(project.id);
			setShowNewProjectForm(false);
			setProjTitle("");
			setProjRepoId("");
			setProjSummary("");
			setActionFeedback({
				type: "ok",
				text: `Created Hugging Face design project "${project.title}".`,
			});
		},
		onError: (err) => {
			setActionFeedback({
				type: "error",
				text: err instanceof Error ? err.message : "Could not create project.",
			});
		},
	});

	const updateProjectMutation = useMutation({
		mutationFn: async (params: {
			projectId: number;
			patch: {
				designSystemTheme?: HfDesignTheme;
				hardwareTier?: HfHardwareTier;
				servingMode?: HfDesignServingMode;
				status?: HfProjectStatus;
			};
		}) => {
			const token = await getAccessToken();
			return fetchJsonWithAuth<{ project: HfDesignProjectDto }>(
				`/api/hf-design/projects/${params.projectId}`,
				token,
				{
					method: "PATCH",
					body: JSON.stringify(params.patch),
				},
			);
		},
		onSuccess: async () => {
			await queryClient.invalidateQueries({ queryKey: QUERY_KEY });
			setActionFeedback({
				type: "ok",
				text: "Updated Hugging Face design configuration.",
			});
		},
		onError: (err) => {
			setActionFeedback({
				type: "error",
				text: err instanceof Error ? err.message : "Could not update project.",
			});
		},
	});

	const createFeatureMutation = useMutation({
		mutationFn: async (params: {
			projectId: number;
			input: CreateHfFeatureInput;
		}) => {
			const token = await getAccessToken();
			return fetchJsonWithAuth(
				`/api/hf-design/projects/${params.projectId}/features`,
				token,
				{
					method: "POST",
					body: JSON.stringify(params.input),
				},
			);
		},
		onSuccess: async () => {
			await queryClient.invalidateQueries({ queryKey: QUERY_KEY });
			setFeatTitle("");
			setFeatSpec("");
			setActionFeedback({
				type: "ok",
				text: "Added design feature specification to project.",
			});
		},
		onError: (err) => {
			setActionFeedback({
				type: "error",
				text: err instanceof Error ? err.message : "Could not add feature.",
			});
		},
	});

	const updateFeatureMutation = useMutation({
		mutationFn: async (params: {
			projectId: number;
			featureId: number;
			status: HfFeatureStatus;
		}) => {
			const token = await getAccessToken();
			return fetchJsonWithAuth(
				`/api/hf-design/projects/${params.projectId}/features/${params.featureId}`,
				token,
				{
					method: "PATCH",
					body: JSON.stringify({ status: params.status }),
				},
			);
		},
		onSuccess: async () => {
			await queryClient.invalidateQueries({ queryKey: QUERY_KEY });
		},
		onError: (err) => {
			setActionFeedback({
				type: "error",
				text: err instanceof Error ? err.message : "Could not update feature.",
			});
		},
	});

	const deleteFeatureMutation = useMutation({
		mutationFn: async (params: { projectId: number; featureId: number }) => {
			const token = await getAccessToken();
			return fetchJsonWithAuth(
				`/api/hf-design/projects/${params.projectId}/features/${params.featureId}`,
				token,
				{ method: "DELETE" },
			);
		},
		onSuccess: async () => {
			await queryClient.invalidateQueries({ queryKey: QUERY_KEY });
			setActionFeedback({
				type: "ok",
				text: "Removed design feature specification.",
			});
		},
		onError: (err) => {
			setActionFeedback({
				type: "error",
				text: err instanceof Error ? err.message : "Could not delete feature.",
			});
		},
	});

	const addReviewMutation = useMutation({
		mutationFn: async (params: {
			projectId: number;
			input: CreateHfReviewInput;
		}) => {
			const token = await getAccessToken();
			return fetchJsonWithAuth(
				`/api/hf-design/projects/${params.projectId}/reviews`,
				token,
				{
					method: "POST",
					body: JSON.stringify(params.input),
				},
			);
		},
		onSuccess: async () => {
			await queryClient.invalidateQueries({ queryKey: QUERY_KEY });
			setReviewBody("");
			setReviewVerdict("comment");
			setActionFeedback({
				type: "ok",
				text: "Posted design review note.",
			});
		},
		onError: (err) => {
			setActionFeedback({
				type: "error",
				text: err instanceof Error ? err.message : "Could not post review.",
			});
		},
	});

	const handleCopyExport = async () => {
		const content =
			previewTab === "tokens-json" ? designTokensExport : modelCardMarkdown;
		try {
			await navigator.clipboard.writeText(content);
			setCopiedExport(true);
			window.setTimeout(() => setCopiedExport(false), 1800);
		} catch {
			setActionFeedback({
				type: "error",
				text: "Clipboard access blocked — use Download README.md instead.",
			});
		}
	};

	const handleDownloadModelCard = () => {
		if (!activeProject) return;
		const blob = new Blob([modelCardMarkdown], { type: "text/markdown" });
		const url = URL.createObjectURL(blob);
		const a = document.createElement("a");
		a.href = url;
		a.download = `${activeProject.slug}-README.md`;
		document.body.appendChild(a);
		a.click();
		a.remove();
		URL.revokeObjectURL(url);
	};

	const totalVerifiedFeatures = useMemo(
		() =>
			projects.reduce(
				(acc, p) =>
					acc + p.features.filter((f) => f.status === "verified").length,
				0,
			),
		[projects],
	);
	const totalFeatures = useMemo(
		() => projects.reduce((acc, p) => acc + p.features.length, 0),
		[projects],
	);

	return (
		<section
			aria-label="Hugging Face Design Feature Studio"
			data-testid="hf-design-studio"
			className="space-y-6"
		>
			{/* Top Studio Header & Account Bar */}
			<div className="rounded-2xl border border-[var(--border-clover-strong)] bg-[var(--surface-clover-secondary)] p-5 sm:p-6">
				<div className="flex flex-col xl:flex-row xl:items-end justify-between gap-5">
					<div className="space-y-2.5 max-w-3xl">
						<div className="flex flex-wrap items-center gap-2 text-[11px] font-mono tracking-wider uppercase">
							<span className="px-2.5 py-0.5 rounded-md bg-[var(--surface-active)] border border-[var(--accent-gold-rich)]/55 text-[var(--accent-gold)] font-semibold">
								HUGGING FACE DESIGN STUDIO
							</span>
							<span className="px-2.5 py-0.5 rounded-md bg-[var(--surface-clover-elevated)] border border-[var(--border-clover)] text-[var(--accent-silver)]">
								MODEL CARDS · SPACES UI · INFERENCE WIDGETS
							</span>
							{currentUser ? (
								<span className="px-2.5 py-0.5 rounded-md bg-[var(--surface-critical)] border border-[var(--accent-copper)]/55 text-[var(--accent-copper)] font-semibold">
									ROLE: {currentUser.role.toUpperCase()}
								</span>
							) : (
								<span className="px-2.5 py-0.5 rounded-md bg-[var(--surface-clover-elevated)] border border-[var(--border-clover)] text-[var(--accent-silver-muted)]">
									SHOWCASE PREVIEW
								</span>
							)}
						</div>

						<h1 className="font-editorial text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--accent-gold)]">
							Hugging Face Design Feature Architecture
						</h1>
						<p className="text-sm text-[var(--accent-silver-muted)] leading-relaxed">
							Author and govern Hugging Face Hub design specifications—from YAML
							Model Card frontmatter and Gradio Spaces interfaces to streaming
							inference widgets, dataset viewers, and metallic brand tokens.
						</p>
					</div>

					{/* Auth & Primary Actions */}
					<div className="flex flex-wrap items-center gap-2.5 shrink-0">
						{isAuthenticated && currentUser ? (
							<>
								<div className="px-3.5 py-2 rounded-xl border border-[var(--border-clover)] bg-[var(--surface-clover-secondary)] text-xs">
									<div className="font-medium text-[var(--accent-silver)]">
										{currentUser.displayName}
									</div>
									<div className="text-[11px] font-mono text-[var(--accent-silver-muted)]">
										{currentUser.email}
									</div>
								</div>
								{canEdit && (
									<button
										type="button"
										data-testid="hf-new-project-btn"
										onClick={() => setShowNewProjectForm((v) => !v)}
										className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold bg-[var(--cta-bg)] text-[var(--cta-ink)] hover:bg-[var(--cta-hover)] transition-colors cursor-pointer"
									>
										<Plus className="w-3.5 h-3.5" />
										New HF Design Project
									</button>
								)}
								<button
									type="button"
									disabled={authBusy}
									onClick={() => void logout()}
									className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-medium border border-[var(--border-clover-strong)] bg-[var(--surface-clover-secondary)] text-[var(--accent-silver)] hover:border-[var(--accent-copper)]/60 hover:text-[var(--accent-copper)] transition-colors cursor-pointer"
								>
									<LogOut className="w-3.5 h-3.5" />
									Sign Out
								</button>
							</>
						) : (
							<button
								type="button"
								data-testid="hf-google-signin-btn"
								disabled={authBusy}
								onClick={() => void signInWithGoogle()}
								className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-[var(--cta-bg)] text-[var(--cta-ink)] hover:bg-[var(--cta-hover)] disabled:opacity-50 transition-colors cursor-pointer shadow-[0_0_24px_-8px_rgba(245,216,135,0.55)]"
							>
								<LogIn className="w-3.5 h-3.5" />
								{authBusy
									? "Connecting Google..."
									: "Sign In with Google to Save & Edit"}
							</button>
						)}

						<button
							type="button"
							disabled={!activeProject}
							onClick={handleDownloadModelCard}
							className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-medium border border-[var(--border-clover-strong)] bg-[var(--surface-clover-secondary)] text-[var(--accent-silver)] hover:border-[var(--accent-gold-rich)]/60 hover:text-[var(--accent-gold)] disabled:opacity-45 transition-colors cursor-pointer"
						>
							<Download className="w-3.5 h-3.5" />
							Export README.md
						</button>
					</div>
				</div>

				{/* Feedback / Error Banners */}
				{(authError || actionFeedback || workspaceQuery.isError) && (
					<div
						role="alert"
						className={`mt-4 px-4 py-2.5 rounded-xl text-xs border flex items-center justify-between gap-3 ${
							authError ||
							workspaceQuery.isError ||
							actionFeedback?.type === "error"
								? "bg-[var(--surface-critical)] border-[var(--accent-copper)]/60 text-[var(--accent-copper)]"
								: "bg-[var(--surface-active)] border-[var(--accent-gold-rich)]/55 text-[var(--accent-gold)]"
						}`}
					>
						<span>
							{authError ??
								(workspaceQuery.isError
									? workspaceQuery.error instanceof Error
										? workspaceQuery.error.message
										: "Failed to load design workspace."
									: actionFeedback?.text)}
						</span>
						<button
							type="button"
							onClick={() => {
								clearAuthError();
								setActionFeedback(null);
							}}
							className="underline text-[var(--accent-gold)] cursor-pointer shrink-0"
						>
							Dismiss
						</button>
					</div>
				)}

				{/* Collapsible Create Project Form (Authenticated Architects/Admins) */}
				{showNewProjectForm && canEdit && (
					<form
						onSubmit={(e) => {
							e.preventDefault();
							createProjectMutation.mutate({
								title: projTitle,
								hfRepoId: projRepoId,
								modality: projModality,
								hardwareTier: projHardware,
								servingMode: projServing,
								designSystemTheme: projTheme,
								license: projLicense,
								summary: projSummary,
								tags: [projModality, "safetensors", "transformers"],
							});
						}}
						className="mt-5 pt-5 border-t border-[var(--border-clover)] grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"
					>
						<label className="block space-y-1">
							<span className="text-[11px] font-mono uppercase text-[var(--accent-silver-muted)]">
								Design Project Title
							</span>
							<input
								required
								minLength={3}
								maxLength={90}
								placeholder="Qwen 2.5 Coder · Hub & Spaces UI"
								value={projTitle}
								onChange={(e) => setProjTitle(e.target.value)}
								className="w-full rounded-xl border border-[var(--border-clover)] bg-[var(--surface-control)] px-3 py-2 text-xs text-[var(--accent-silver)] focus:outline-none focus:border-[var(--accent-gold-rich)]"
							/>
						</label>

						<label className="block space-y-1">
							<span className="text-[11px] font-mono uppercase text-[var(--accent-silver-muted)]">
								Hugging Face Repo ID
							</span>
							<input
								required
								placeholder="Qwen/Qwen2.5-Coder-7B-Instruct"
								value={projRepoId}
								onChange={(e) => setProjRepoId(e.target.value)}
								className="w-full rounded-xl border border-[var(--border-clover)] bg-[var(--surface-control)] px-3 py-2 text-xs font-mono text-[var(--accent-silver)] focus:outline-none focus:border-[var(--accent-gold-rich)]"
							/>
						</label>

						<label className="block space-y-1">
							<span className="text-[11px] font-mono uppercase text-[var(--accent-silver-muted)]">
								Modality
							</span>
							<select
								value={projModality}
								onChange={(e) =>
									setProjModality(e.target.value as HfDesignModality)
								}
								className="w-full rounded-xl border border-[var(--border-clover)] bg-[var(--surface-control)] px-3 py-2 text-xs text-[var(--accent-silver)]"
							>
								<option value="llm-chat">LLM Chat &amp; Text Generation</option>
								<option value="diffusers-media">Diffusers Media Studio</option>
								<option value="embeddings-rag">Embeddings &amp; TEI RAG</option>
								<option value="vision-timm">Vision &amp; Timm</option>
								<option value="audio-speech">Audio &amp; Speech</option>
							</select>
						</label>

						<label className="block space-y-1">
							<span className="text-[11px] font-mono uppercase text-[var(--accent-silver-muted)]">
								Target Hardware
							</span>
							<select
								value={projHardware}
								onChange={(e) =>
									setProjHardware(e.target.value as HfHardwareTier)
								}
								className="w-full rounded-xl border border-[var(--border-clover)] bg-[var(--surface-control)] px-3 py-2 text-xs text-[var(--accent-silver)]"
							>
								{(Object.keys(HF_HARDWARE_META) as HfHardwareTier[]).map(
									(hw) => (
										<option key={hw} value={hw}>
											{HF_HARDWARE_META[hw].label} ({HF_HARDWARE_META[hw].vram})
										</option>
									),
								)}
							</select>
						</label>

						<label className="block space-y-1">
							<span className="text-[11px] font-mono uppercase text-[var(--accent-silver-muted)]">
								Serving Mode
							</span>
							<select
								value={projServing}
								onChange={(e) =>
									setProjServing(e.target.value as HfDesignServingMode)
								}
								className="w-full rounded-xl border border-[var(--border-clover)] bg-[var(--surface-control)] px-3 py-2 text-xs text-[var(--accent-silver)]"
							>
								<option value="inference-providers">Inference Providers</option>
								<option value="inference-endpoints">Dedicated Endpoints</option>
								<option value="tei-embeddings">TEI Embeddings</option>
							</select>
						</label>

						<label className="block space-y-1">
							<span className="text-[11px] font-mono uppercase text-[var(--accent-silver-muted)]">
								Metallic Theme &amp; License
							</span>
							<div className="grid grid-cols-2 gap-2">
								<select
									value={projTheme}
									onChange={(e) =>
										setProjTheme(e.target.value as HfDesignTheme)
									}
									className="rounded-xl border border-[var(--border-clover)] bg-[var(--surface-control)] px-2.5 py-2 text-xs text-[var(--accent-silver)]"
								>
									<option value="obsidian-gold">Obsidian Gold</option>
									<option value="silver-editorial">Silver Editorial</option>
									<option value="copper-foundry">Copper Foundry</option>
								</select>
								<input
									value={projLicense}
									onChange={(e) => setProjLicense(e.target.value)}
									placeholder="apache-2.0"
									className="rounded-xl border border-[var(--border-clover)] bg-[var(--surface-control)] px-2.5 py-2 text-xs font-mono text-[var(--accent-silver)]"
								/>
							</div>
						</label>

						<label className="block space-y-1 md:col-span-2 lg:col-span-3">
							<span className="text-[11px] font-mono uppercase text-[var(--accent-silver-muted)]">
								Architecture &amp; Design Summary
							</span>
							<textarea
								required
								minLength={8}
								maxLength={420}
								rows={2}
								placeholder="Describe the Hugging Face Model Card structure, Spaces UI layout, and target latency experience..."
								value={projSummary}
								onChange={(e) => setProjSummary(e.target.value)}
								className="w-full rounded-xl border border-[var(--border-clover)] bg-[var(--surface-control)] px-3 py-2 text-xs text-[var(--accent-silver)] focus:outline-none focus:border-[var(--accent-gold-rich)]"
							/>
						</label>

						<div className="md:col-span-2 lg:col-span-3 flex items-center justify-end gap-2">
							<button
								type="button"
								onClick={() => setShowNewProjectForm(false)}
								className="px-3.5 py-2 rounded-xl text-xs border border-[var(--border-clover)] text-[var(--accent-silver-muted)] hover:text-[var(--accent-silver)] cursor-pointer"
							>
								Cancel
							</button>
							<button
								type="submit"
								disabled={createProjectMutation.isPending}
								className="px-4 py-2 rounded-xl text-xs font-semibold bg-[var(--cta-bg)] text-[var(--cta-ink)] hover:bg-[var(--cta-hover)] disabled:opacity-50 cursor-pointer"
							>
								{createProjectMutation.isPending
									? "Saving Project..."
									: "Create Design Project"}
							</button>
						</div>
					</form>
				)}
			</div>

			{/* 4 Metallic KPI Cards */}
			<div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
				<div className="card-clover-interactive rounded-2xl border border-[var(--border-clover)] bg-[var(--surface-clover-dark)] p-4">
					<div className="text-[11px] font-mono uppercase tracking-wider text-[var(--accent-silver-muted)]">
						HF Design Projects
					</div>
					<div
						data-testid="kpi-hf-projects"
						className="mt-1.5 text-2xl font-semibold text-[var(--accent-gold)] tabular-nums"
					>
						{projects.length}
					</div>
					<div className="mt-1 text-xs text-[var(--accent-silver-muted)]">
						Active Hub blueprints
					</div>
				</div>

				<div className="card-clover-interactive rounded-2xl border border-[var(--border-clover)] bg-[var(--surface-clover-dark)] p-4">
					<div className="text-[11px] font-mono uppercase tracking-wider text-[var(--accent-silver-muted)]">
						Verified Feature Specs
					</div>
					<div
						data-testid="kpi-hf-verified"
						className="mt-1.5 text-2xl font-semibold text-[var(--accent-silver)] tabular-nums"
					>
						{totalVerifiedFeatures}/{totalFeatures}
					</div>
					<div className="mt-1 text-xs text-[var(--accent-silver-muted)]">
						Model Cards, Spaces &amp; Widgets
					</div>
				</div>

				<div className="card-clover-interactive rounded-2xl border border-[var(--border-clover)] bg-[var(--surface-clover-dark)] p-4">
					<div className="text-[11px] font-mono uppercase tracking-wider text-[var(--accent-silver-muted)]">
						Selected Readiness
					</div>
					<div
						data-testid="kpi-hf-readiness"
						className="mt-1.5 text-2xl font-semibold text-[var(--accent-copper)] tabular-nums"
					>
						{activeProject ? `${activeProject.readinessPct}%` : "0%"}
					</div>
					<div className="mt-1 text-xs text-[var(--accent-silver-muted)]">
						Weighted by P0/P1/P2 priority
					</div>
				</div>

				<div className="card-clover-interactive rounded-2xl border border-[var(--border-clover)] bg-[var(--surface-clover-dark)] p-4">
					<div className="text-[11px] font-mono uppercase tracking-wider text-[var(--accent-silver-muted)]">
						Active Hardware Tier
					</div>
					<div className="mt-1.5 text-lg font-semibold text-[var(--accent-gold)] truncate">
						{activeProject
							? HF_HARDWARE_META[activeProject.hardwareTier].vram
							: "—"}
					</div>
					<div className="mt-1 text-xs text-[var(--accent-silver-muted)] truncate">
						{activeProject
							? HF_HARDWARE_META[activeProject.hardwareTier].label
							: "Select a project"}
					</div>
				</div>
			</div>

			{/* Loading / Empty / Main 12-Col Workbench */}
			{workspaceQuery.isLoading ? (
				<div
					aria-busy="true"
					className="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-pulse"
				>
					<div className="lg:col-span-4 h-96 rounded-2xl border border-[var(--border-clover)] bg-[var(--surface-clover-dark)]" />
					<div className="lg:col-span-8 h-96 rounded-2xl border border-[var(--border-clover)] bg-[var(--surface-clover-dark)]" />
				</div>
			) : !activeProject ? (
				<div className="rounded-2xl border border-[var(--border-clover)] bg-[var(--surface-clover-dark)] p-10 text-center space-y-3">
					<Sparkles className="w-7 h-7 text-[var(--accent-gold)] mx-auto" />
					<h2 className="text-base font-semibold text-[var(--accent-silver)]">
						No Hugging Face Design Projects Yet
					</h2>
					<p className="text-xs text-[var(--accent-silver-muted)] max-w-md mx-auto">
						Create your first Hugging Face Model Card &amp; Spaces UI blueprint to
						track feature specifications, hardware profiles, and design reviews.
					</p>
				</div>
			) : (
				<div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
					{/* Left 4 Columns: Project Directory + Quick Design Controls */}
					<div className="lg:col-span-4 space-y-5">
						<div className="rounded-2xl border border-[var(--border-clover)] bg-[var(--surface-clover-dark)] p-4 space-y-3">
							<div className="flex items-center justify-between">
								<div className="flex items-center gap-2">
									<Layers className="w-4 h-4 text-[var(--accent-gold)]" />
									<h2 className="text-sm font-semibold text-[var(--accent-silver)]">
										Hugging Face Blueprints
									</h2>
								</div>
								<span className="text-[11px] font-mono text-[var(--accent-silver-muted)]">
									{projects.length} total
								</span>
							</div>

							<div className="space-y-2.5">
								{projects.map((proj) => {
									const selected = proj.id === activeProject.id;
									return (
										<button
											key={proj.id}
											type="button"
											onClick={() => setSelectedProjectId(proj.id)}
											className={`w-full text-left rounded-xl p-3.5 border transition-colors cursor-pointer space-y-1.5 ${
												selected
													? "bg-[var(--surface-active)] border-[var(--accent-gold)]/70"
													: "bg-[var(--surface-clover-secondary)] border-[var(--border-clover)] hover:border-[var(--border-clover-strong)]"
											}`}
										>
											<div className="flex items-start justify-between gap-2">
												<span className="text-xs font-semibold text-[var(--accent-silver)] leading-snug">
													{proj.title}
												</span>
												<span
													className={`shrink-0 px-2 py-0.5 rounded text-[10px] font-mono uppercase border ${
														proj.status === "published"
															? "bg-[var(--surface-warning)] text-[var(--accent-gold)] border-[var(--accent-gold-rich)]/55"
															: proj.status === "in-review"
																? "bg-[var(--surface-critical)] text-[var(--accent-copper)] border-[var(--accent-copper)]/55"
																: "bg-[var(--surface-clover-elevated)] text-[var(--accent-silver-muted)] border-[var(--border-clover)]"
													}`}
												>
													{proj.status}
												</span>
											</div>
											<div className="text-[11px] font-mono text-[var(--accent-gold)]/90 truncate">
												{proj.hfRepoId}
											</div>
											<div className="flex items-center justify-between text-[11px] text-[var(--accent-silver-muted)] pt-1">
												<span>{HF_HARDWARE_META[proj.hardwareTier].label}</span>
												<span className="font-mono tabular-nums text-[var(--accent-silver)]">
													{proj.readinessPct}% ready
												</span>
											</div>
										</button>
									);
								})}
							</div>
						</div>

						{/* Metallic Design System & Hardware Switcher */}
						<div className="rounded-2xl border border-[var(--border-clover)] bg-[var(--surface-clover-dark)] p-4 space-y-4">
							<div className="flex items-center gap-2">
								<Palette className="w-4 h-4 text-[var(--accent-copper)]" />
								<h2 className="text-sm font-semibold text-[var(--accent-silver)]">
									Design System &amp; Hub Config
								</h2>
							</div>

							<div className="space-y-2">
								<div className="text-[11px] font-mono uppercase text-[var(--accent-silver-muted)]">
									Metallic Palette Preset
								</div>
								<div className="grid grid-cols-1 gap-2">
									{(
										Object.keys(HF_DESIGN_THEME_PRESETS) as HfDesignTheme[]
									).map((themeKey) => {
										const preset = HF_DESIGN_THEME_PRESETS[themeKey];
										const isActive =
											activeProject.designSystemTheme === themeKey;
										return (
											<button
												key={themeKey}
												type="button"
												disabled={!canEdit || updateProjectMutation.isPending}
												onClick={() =>
													updateProjectMutation.mutate({
														projectId: activeProject.id,
														patch: { designSystemTheme: themeKey },
													})
												}
												className={`text-left rounded-xl p-2.5 border transition-colors flex items-center justify-between gap-2 ${
													isActive
														? "bg-[var(--surface-active)] border-[var(--accent-gold)]/65"
														: "bg-[var(--surface-clover-secondary)] border-[var(--border-clover)] hover:border-[var(--border-clover-strong)]"
												} ${canEdit ? "cursor-pointer" : "opacity-80 cursor-default"}`}
											>
												<div>
													<div className="text-xs font-medium text-[var(--accent-silver)]">
														{preset.label}
													</div>
													<div className="text-[11px] text-[var(--accent-silver-muted)]">
														{preset.primaryHex} on {preset.surfaceHex}
													</div>
												</div>
												<div className="flex items-center gap-1 shrink-0">
													<span
														className="w-3.5 h-3.5 rounded-full border border-[var(--border-clover-strong)]"
														style={{ backgroundColor: preset.surfaceHex }}
													/>
													<span
														className="w-3.5 h-3.5 rounded-full border border-[var(--border-clover-strong)]"
														style={{ backgroundColor: preset.primaryHex }}
													/>
													<span
														className="w-3.5 h-3.5 rounded-full border border-[var(--border-clover-strong)]"
														style={{ backgroundColor: preset.secondaryHex }}
													/>
												</div>
											</button>
										);
									})}
								</div>
							</div>

							<div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-[var(--border-clover)]">
								<label className="block space-y-1">
									<span className="text-[10px] font-mono uppercase text-[var(--accent-silver-muted)]">
										Hardware
									</span>
									<select
										disabled={!canEdit}
										value={activeProject.hardwareTier}
										onChange={(e) =>
											updateProjectMutation.mutate({
												projectId: activeProject.id,
												patch: {
													hardwareTier: e.target.value as HfHardwareTier,
												},
											})
										}
										className="w-full rounded-lg border border-[var(--border-clover)] bg-[var(--surface-control)] px-2 py-1.5 text-xs text-[var(--accent-silver)] disabled:opacity-70"
									>
										{(Object.keys(HF_HARDWARE_META) as HfHardwareTier[]).map(
											(hw) => (
												<option key={hw} value={hw}>
													{HF_HARDWARE_META[hw].vram} · {hw}
												</option>
											),
										)}
									</select>
								</label>

								<label className="block space-y-1">
									<span className="text-[10px] font-mono uppercase text-[var(--accent-silver-muted)]">
										Release Stage
									</span>
									<select
										disabled={!canEdit}
										value={activeProject.status}
										onChange={(e) =>
											updateProjectMutation.mutate({
												projectId: activeProject.id,
												patch: {
													status: e.target.value as HfProjectStatus,
												},
											})
										}
										className="w-full rounded-lg border border-[var(--border-clover)] bg-[var(--surface-control)] px-2 py-1.5 text-xs text-[var(--accent-silver)] disabled:opacity-70"
									>
										<option value="draft">Draft</option>
										<option value="in-review">In Review</option>
										<option value="published">Published</option>
									</select>
								</label>
							</div>
						</div>
					</div>

					{/* Right 8 Columns: Feature Specifications + Live HF Model Card Preview + Review Sign-Off */}
					<div className="lg:col-span-8 space-y-6">
						{/* Live Hugging Face Hub Card / YAML / Design Tokens Preview */}
						<div className="rounded-2xl border border-[var(--border-clover-strong)] bg-[var(--surface-clover-dark)] p-5 space-y-4">
							<div className="flex flex-wrap items-center justify-between gap-3">
								<div className="flex items-center gap-2">
									<FileCode2 className="w-4 h-4 text-[var(--accent-gold)]" />
									<h2 className="text-sm font-semibold text-[var(--accent-silver)]">
										Live Hugging Face Hub Preview &amp; Export
									</h2>
								</div>

								<div className="flex flex-wrap items-center gap-1.5">
									{(
										[
											["visual-card", "Hub Card Preview"],
											["yaml-markdown", "README.md YAML"],
											["tokens-json", "Design Tokens JSON"],
										] as const
									).map(([tabId, label]) => (
										<button
											key={tabId}
											type="button"
											onClick={() => setPreviewTab(tabId)}
											className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer border ${
												previewTab === tabId
													? "bg-[var(--surface-active)] text-[var(--accent-gold)] border-[var(--accent-gold-rich)]/60"
													: "bg-[var(--surface-clover-secondary)] text-[var(--accent-silver-muted)] border-[var(--border-clover)] hover:text-[var(--accent-silver)]"
											}`}
										>
											{label}
										</button>
									))}

									<button
										type="button"
										onClick={() => void handleCopyExport()}
										className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium border border-[var(--border-clover)] bg-[var(--surface-clover-elevated)] text-[var(--accent-silver)] hover:text-[var(--accent-gold)] cursor-pointer"
									>
										{copiedExport ? (
											<Check className="w-3.5 h-3.5 text-[var(--accent-gold)]" />
										) : (
											<Copy className="w-3.5 h-3.5" />
										)}
										{copiedExport ? "Copied" : "Copy"}
									</button>
								</div>
							</div>

							{previewTab === "visual-card" ? (
								<div
									className="rounded-xl border p-5 space-y-4"
									style={{
										backgroundColor:
											HF_DESIGN_THEME_PRESETS[activeProject.designSystemTheme]
												.surfaceHex,
										borderColor: `${HF_DESIGN_THEME_PRESETS[activeProject.designSystemTheme].primaryHex}44`,
									}}
								>
									<div className="flex flex-wrap items-start justify-between gap-3">
										<div className="space-y-1">
											<div className="flex flex-wrap items-center gap-2 text-xs font-mono">
												<span
													className="font-semibold"
													style={{
														color:
															HF_DESIGN_THEME_PRESETS[
																activeProject.designSystemTheme
															].primaryHex,
													}}
												>
													{activeProject.hfRepoId}
												</span>
												<span className="px-2 py-0.5 rounded bg-[#16181f] border border-[#2d303c] text-[10px] text-[#e2e8f0]">
													safetensors
												</span>
												<span className="px-2 py-0.5 rounded bg-[#16181f] border border-[#2d303c] text-[10px] text-[#d68c5d]">
													{activeProject.license}
												</span>
											</div>
											<h3 className="font-editorial text-xl font-semibold text-[#f8fafc]">
												{activeProject.title}
											</h3>
										</div>

										<div className="flex items-center gap-1.5 text-xs font-mono px-3 py-1.5 rounded-lg bg-[#16181f] border border-[#2d303c] text-[#e2e8f0]">
											<Cpu className="w-3.5 h-3.5 text-[#f0cc6e]" />
											{HF_HARDWARE_META[activeProject.hardwareTier].label}
										</div>
									</div>

									<p className="text-xs sm:text-sm text-[#b2bac6] leading-relaxed">
										{activeProject.summary}
									</p>

									<div className="flex flex-wrap items-center gap-1.5">
										{activeProject.tags.map((tag) => (
											<span
												key={tag}
												className="px-2.5 py-0.5 rounded-md text-[11px] font-mono bg-[#16181f] border border-[#2d303c] text-[#d8dfe9]"
											>
												#{tag}
											</span>
										))}
									</div>

									{/* Readiness progress bar */}
									<div className="pt-2 space-y-1.5">
										<div className="flex items-center justify-between text-[11px] font-mono">
											<span className="text-[#a1aab6]">
												DESIGN SPEC COMPLETION
											</span>
											<span className="text-[#f0cc6e] font-semibold tabular-nums">
												{activeProject.readinessPct}%
											</span>
										</div>
										<div className="h-2 w-full rounded-full bg-[#1a1c24] overflow-hidden border border-[#2d303c]">
											<div
												className="h-full rounded-full transition-all duration-300"
												style={{
													width: `${activeProject.readinessPct}%`,
													background: `linear-gradient(90deg, ${HF_DESIGN_THEME_PRESETS[activeProject.designSystemTheme].secondaryHex}, ${HF_DESIGN_THEME_PRESETS[activeProject.designSystemTheme].primaryHex})`,
												}}
											/>
										</div>
									</div>
								</div>
							) : (
								<pre className="rounded-xl border border-[var(--border-clover)] bg-[var(--surface-control)] p-4 text-xs font-mono text-[var(--accent-silver)] overflow-x-auto max-h-80 overflow-y-auto leading-relaxed">
									{previewTab === "tokens-json"
										? designTokensExport
										: modelCardMarkdown}
								</pre>
							)}
						</div>

						{/* Feature Specification Matrix */}
						<div className="rounded-2xl border border-[var(--border-clover)] bg-[var(--surface-clover-dark)] p-5 space-y-4">
							<div className="flex flex-wrap items-center justify-between gap-3">
								<div className="flex items-center gap-2">
									<Code2 className="w-4 h-4 text-[var(--accent-gold)]" />
									<h2 className="text-sm font-semibold text-[var(--accent-silver)]">
										Hugging Face Design Feature Checklist
									</h2>
								</div>

								<div className="flex flex-wrap items-center gap-1.5">
									<button
										type="button"
										onClick={() => setCategoryFilter("all")}
										className={`px-2.5 py-1 rounded-lg text-[11px] font-mono cursor-pointer border ${
											categoryFilter === "all"
												? "bg-[var(--surface-active)] text-[var(--accent-gold)] border-[var(--accent-gold-rich)]/60"
												: "bg-[var(--surface-clover-secondary)] text-[var(--accent-silver-muted)] border-[var(--border-clover)]"
										}`}
									>
										ALL ({activeProject.features.length})
									</button>
									{(
										Object.keys(HF_FEATURE_CATEGORY_META) as HfFeatureCategory[]
									).map((cat) => (
										<button
											key={cat}
											type="button"
											onClick={() => setCategoryFilter(cat)}
											className={`px-2 py-1 rounded-lg text-[11px] font-mono cursor-pointer border ${
												categoryFilter === cat
													? "bg-[var(--surface-active)] text-[var(--accent-gold)] border-[var(--accent-gold-rich)]/60"
													: "bg-[var(--surface-clover-secondary)] text-[var(--accent-silver-muted)] border-[var(--border-clover)] hover:text-[var(--accent-silver)]"
											}`}
										>
											{HF_FEATURE_CATEGORY_META[cat].shortCode}
										</button>
									))}
								</div>
							</div>

							{filteredFeatures.length === 0 ? (
								<div className="rounded-xl border border-[var(--border-clover)] bg-[var(--surface-clover-secondary)] p-6 text-center text-xs text-[var(--accent-silver-muted)]">
									No design features in this category yet.
								</div>
							) : (
								<div className="space-y-2.5">
									{filteredFeatures.map((feat) => {
										const nextStatus: HfFeatureStatus =
											feat.status === "planned"
												? "in-progress"
												: feat.status === "in-progress"
													? "verified"
													: "planned";

										return (
											<div
												key={feat.id}
												className="rounded-xl border border-[var(--border-clover)] bg-[var(--surface-clover-secondary)] p-3.5 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
											>
												<div className="space-y-1">
													<div className="flex flex-wrap items-center gap-2">
														<span className="px-2 py-0.5 rounded bg-[var(--surface-active)] border border-[var(--border-clover)] text-[10px] font-mono text-[var(--accent-gold)]">
															{HF_FEATURE_CATEGORY_META[feat.category].label}
														</span>
														<span className="px-1.5 py-0.5 rounded bg-[var(--surface-critical)] border border-[var(--accent-copper)]/45 text-[10px] font-mono text-[var(--accent-copper)] uppercase">
															{feat.priority}
														</span>
														<span className="text-xs font-semibold text-[var(--accent-silver)]">
															{feat.title}
														</span>
													</div>
													<p className="text-xs text-[var(--accent-silver-muted)] leading-relaxed">
														{feat.specification}
													</p>
												</div>

												<div className="flex items-center gap-2 shrink-0">
													<button
														type="button"
														disabled={!canEdit || updateFeatureMutation.isPending}
														onClick={() =>
															updateFeatureMutation.mutate({
																projectId: activeProject.id,
																featureId: feat.id,
																status: nextStatus,
															})
														}
														title={
															canEdit
																? `Click to mark ${nextStatus}`
																: "Sign in with Google to update status"
														}
														className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-mono uppercase border transition-colors ${
															feat.status === "verified"
																? "bg-[var(--surface-warning)] text-[var(--accent-gold)] border-[var(--accent-gold-rich)]/60"
																: feat.status === "in-progress"
																	? "bg-[var(--surface-critical)] text-[var(--accent-copper)] border-[var(--accent-copper)]/55"
																	: "bg-[var(--surface-clover-elevated)] text-[var(--accent-silver-muted)] border-[var(--border-clover)]"
														} ${canEdit ? "cursor-pointer hover:brightness-110" : "cursor-default"}`}
													>
														{feat.status === "verified" && (
															<CheckCircle2 className="w-3 h-3" />
														)}
														{feat.status}
													</button>

													{canEdit && (
														<button
															type="button"
															aria-label={`Remove ${feat.title}`}
															disabled={deleteFeatureMutation.isPending}
															onClick={() =>
																deleteFeatureMutation.mutate({
																	projectId: activeProject.id,
																	featureId: feat.id,
																})
															}
															className="p-1.5 rounded-lg border border-[var(--border-clover)] text-[var(--accent-silver-muted)] hover:text-[var(--accent-copper)] hover:border-[var(--accent-copper)]/50 cursor-pointer"
														>
															<Trash2 className="w-3.5 h-3.5" />
														</button>
													)}
												</div>
											</div>
										);
									})}
								</div>
							)}

							{/* Add New Feature Form */}
							{canEdit ? (
								<form
									onSubmit={(e) => {
										e.preventDefault();
										createFeatureMutation.mutate({
											projectId: activeProject.id,
											input: {
												category: featCategory,
												title: featTitle,
												specification: featSpec,
												priority: featPriority,
												status: "planned",
												designTokens: {
													accent:
														HF_DESIGN_THEME_PRESETS[
															activeProject.designSystemTheme
														].primaryHex,
												},
											},
										});
									}}
									className="pt-4 border-t border-[var(--border-clover)] space-y-3"
								>
									<div className="text-xs font-semibold text-[var(--accent-gold)]">
										Add Design Feature Specification
									</div>
									<div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
										<select
											value={featCategory}
											onChange={(e) =>
												setFeatCategory(e.target.value as HfFeatureCategory)
											}
											className="sm:col-span-4 rounded-xl border border-[var(--border-clover)] bg-[var(--surface-control)] px-3 py-2 text-xs text-[var(--accent-silver)]"
										>
											{(
												Object.keys(
													HF_FEATURE_CATEGORY_META,
												) as HfFeatureCategory[]
											).map((cat) => (
												<option key={cat} value={cat}>
													{HF_FEATURE_CATEGORY_META[cat].label}
												</option>
											))}
										</select>

										<input
											required
											minLength={3}
											maxLength={100}
											placeholder="Feature title (e.g. Zero-Shot Widget Drawer)"
											value={featTitle}
											onChange={(e) => setFeatTitle(e.target.value)}
											className="sm:col-span-6 rounded-xl border border-[var(--border-clover)] bg-[var(--surface-control)] px-3 py-2 text-xs text-[var(--accent-silver)] focus:outline-none focus:border-[var(--accent-gold-rich)]"
										/>

										<select
											value={featPriority}
											onChange={(e) =>
												setFeatPriority(e.target.value as HfFeaturePriority)
											}
											className="sm:col-span-2 rounded-xl border border-[var(--border-clover)] bg-[var(--surface-control)] px-2.5 py-2 text-xs font-mono text-[var(--accent-silver)]"
										>
											<option value="p0">P0</option>
											<option value="p1">P1</option>
											<option value="p2">P2</option>
										</select>
									</div>

									<div className="flex flex-col sm:flex-row gap-2.5">
										<input
											required
											minLength={8}
											maxLength={480}
											placeholder="Specify exact UI behavior, contrast, or Hugging Face API contract..."
											value={featSpec}
											onChange={(e) => setFeatSpec(e.target.value)}
											className="flex-1 rounded-xl border border-[var(--border-clover)] bg-[var(--surface-control)] px-3 py-2 text-xs text-[var(--accent-silver)] focus:outline-none focus:border-[var(--accent-gold-rich)]"
										/>
										<button
											type="submit"
											disabled={createFeatureMutation.isPending}
											className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold border border-[var(--accent-gold-rich)]/65 bg-[var(--surface-warning)] text-[var(--accent-gold)] hover:bg-[var(--surface-clover-hover)] disabled:opacity-50 cursor-pointer shrink-0"
										>
											<Plus className="w-3.5 h-3.5" />
											Add Feature
										</button>
									</div>
								</form>
							) : (
								<div className="pt-3 border-t border-[var(--border-clover)] flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--accent-silver-muted)]">
									<span className="inline-flex items-center gap-1.5">
										<ShieldCheck className="w-4 h-4 text-[var(--accent-gold)]" />
										Sign in with Google to create projects, check off features,
										and publish Model Card updates.
									</span>
									{!isAuthenticated && (
										<button
											type="button"
											onClick={() => void signInWithGoogle()}
											className="text-[var(--accent-gold)] hover:underline font-medium cursor-pointer"
										>
											Sign In with Google
										</button>
									)}
								</div>
							)}
						</div>

						{/* Design Review & Sign-Off Thread */}
						<div className="rounded-2xl border border-[var(--border-clover)] bg-[var(--surface-clover-dark)] p-5 space-y-4">
							<div className="flex items-center justify-between">
								<div className="flex items-center gap-2">
									<MessageSquare className="w-4 h-4 text-[var(--accent-copper)]" />
									<h2 className="text-sm font-semibold text-[var(--accent-silver)]">
										Design Review &amp; Release Sign-Off
									</h2>
								</div>
								<span className="text-[11px] font-mono text-[var(--accent-silver-muted)]">
									{activeProject.reviewNotes.length} note
									{activeProject.reviewNotes.length === 1 ? "" : "s"}
								</span>
							</div>

							{activeProject.reviewNotes.length === 0 ? (
								<p className="text-xs text-[var(--accent-silver-muted)]">
									No review notes recorded for this blueprint yet.
								</p>
							) : (
								<div className="space-y-2.5">
									{activeProject.reviewNotes.map((note) => (
										<div
											key={note.id}
											className="rounded-xl border border-[var(--border-clover)] bg-[var(--surface-clover-secondary)] p-3.5 space-y-1.5"
										>
											<div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
												<span className="text-[var(--accent-silver)]">
													{note.authorEmail}
												</span>
												<span
													className={`px-2 py-0.5 rounded uppercase border ${
														note.verdict === "approved"
															? "bg-[var(--surface-warning)] text-[var(--accent-gold)] border-[var(--accent-gold-rich)]/55"
															: note.verdict === "changes-requested"
																? "bg-[var(--surface-critical)] text-[var(--accent-copper)] border-[var(--accent-copper)]/55"
																: "bg-[var(--surface-clover-elevated)] text-[var(--accent-silver-muted)] border-[var(--border-clover)]"
													}`}
												>
													{note.verdict}
												</span>
											</div>
											<p className="text-xs text-[var(--accent-silver-muted)] leading-relaxed">
												{note.body}
											</p>
										</div>
									))}
								</div>
							)}

							{isAuthenticated && (
								<form
									onSubmit={(e) => {
										e.preventDefault();
										addReviewMutation.mutate({
											projectId: activeProject.id,
											input: {
												body: reviewBody,
												verdict: reviewVerdict,
											},
										});
									}}
									className="pt-3 border-t border-[var(--border-clover)] flex flex-col sm:flex-row gap-2.5"
								>
									<select
										value={reviewVerdict}
										onChange={(e) =>
											setReviewVerdict(e.target.value as HfReviewVerdict)
										}
										className="sm:w-44 rounded-xl border border-[var(--border-clover)] bg-[var(--surface-control)] px-3 py-2 text-xs text-[var(--accent-silver)]"
									>
										<option value="comment">Comment</option>
										{canEdit && <option value="approved">Approved</option>}
										<option value="changes-requested">Changes Requested</option>
									</select>
									<input
										required
										minLength={4}
										maxLength={500}
										placeholder="Add architectural feedback or release approval notes..."
										value={reviewBody}
										onChange={(e) => setReviewBody(e.target.value)}
										className="flex-1 rounded-xl border border-[var(--border-clover)] bg-[var(--surface-control)] px-3 py-2 text-xs text-[var(--accent-silver)] focus:outline-none focus:border-[var(--accent-gold-rich)]"
									/>
									<button
										type="submit"
										disabled={addReviewMutation.isPending}
										className="px-4 py-2 rounded-xl text-xs font-semibold border border-[var(--accent-copper)]/60 bg-[var(--surface-critical)] text-[var(--accent-copper)] hover:bg-[var(--surface-critical)] disabled:opacity-50 cursor-pointer shrink-0"
									>
										Post Note
									</button>
								</form>
							)}
						</div>
					</div>
				</div>
			)}
		</section>
	);
}
