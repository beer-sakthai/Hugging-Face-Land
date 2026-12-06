import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
	AlertTriangle,
	Check,
	CheckCircle2,
	Code2,
	Copy,
	Download,
	FileCode2,
	FileText,
	GitBranch,
	MessageSquare,
	Plus,
	RefreshCw,
	Save,
	Search,
	Send,
	ShieldCheck,
	Sparkles,
	X,
} from "lucide-react";
import {
	FALLBACK_REPO_SERVICES,
	REPO_PROTO_SCHEMAS,
	RFC_TEMPLATES,
	analyzeSpecAlignment,
	createInitialStudioDocs,
	formatDesignDocMarkdown,
	parseProtoSchemaDetailed,
	type DesignDocRecord,
	type DesignDocStatus,
	type DesignDocsStudioPayload,
	type ReviewCommentCategory,
	type RfcTemplateId,
} from "../../lib/designDocsEngine";
import type { UxToastItem } from "./UxToastRack";
import type {
	DesignDocAiAction,
	DesignDocAiResponse,
} from "../../lib/aiWorkspaceEngine";

interface DesignDocsStudioViewProps {
	onToast?: (toast: Omit<UxToastItem, "id">) => void;
}

const FALLBACK_STUDIO_STATE: DesignDocsStudioPayload = {
	schemas: REPO_PROTO_SCHEMAS,
	services: FALLBACK_REPO_SERVICES,
	docs: createInitialStudioDocs(REPO_PROTO_SCHEMAS, FALLBACK_REPO_SERVICES),
	lastRepoScanAt: "2026-12-02T14:00:00Z",
};

const STATUS_OPTIONS: Array<{ id: DesignDocStatus; label: string }> = [
	{ id: "draft", label: "Draft" },
	{ id: "in-review", label: "In Review" },
	{ id: "changes-requested", label: "Changes Requested" },
	{ id: "approved", label: "Approved" },
];

const COMMENT_CATEGORIES: Array<{
	id: ReviewCommentCategory;
	label: string;
}> = [
	{ id: "contract-check", label: "Contract Check" },
	{ id: "architecture", label: "Architecture" },
	{ id: "question", label: "Question" },
	{ id: "approval", label: "Approval" },
];

function getStatusDisplay(status: DesignDocStatus): {
	label: string;
	textClass: string;
} {
	switch (status) {
		case "approved":
			return { label: "Approved", textClass: "text-[var(--accent-gold)]" };
		case "in-review":
			return { label: "In Review", textClass: "text-[var(--accent-silver)]" };
		case "changes-requested":
			return {
				label: "Changes Requested",
				textClass: "text-[var(--accent-copper)]",
			};
		default:
			return {
				label: "Draft",
				textClass: "text-[var(--accent-silver-muted)]",
			};
	}
}

function formatShortTimestamp(iso: string): string {
	const parsed = new Date(iso);
	if (Number.isNaN(parsed.getTime())) return iso;
	return parsed.toLocaleString("en-US", {
		month: "short",
		day: "numeric",
		hour: "2-digit",
		minute: "2-digit",
	});
}

export function DesignDocsStudioView({ onToast }: DesignDocsStudioViewProps) {
	const queryClient = useQueryClient();

	const [railTab, setRailTab] = useState<"docs" | "protos" | "services">(
		"docs",
	);
	const [editorTab, setEditorTab] = useState<"edit" | "preview" | "proto">(
		"edit",
	);
	const [selectedDocId, setSelectedDocId] = useState<string>("rfc-042");
	const [inspectedProtoId, setInspectedProtoId] = useState<string>(
		REPO_PROTO_SCHEMAS[0].id,
	);
	const [docSearch, setDocSearch] = useState("");
	const [statusFilter, setStatusFilter] = useState<"all" | DesignDocStatus>(
		"all",
	);
	const [showNewModal, setShowNewModal] = useState(false);

	// Local editable drafts keyed by docId so edits remain instant while typing
	const [draftEdits, setDraftEdits] = useState<
		Record<
			string,
			{
				overview?: string;
				architectureNotes?: string;
				contractSection?: string;
				rolloutPlan?: string;
			}
		>
	>({});

	// New RFC creation state
	const [newTitle, setNewTitle] = useState("");
	const [newTemplateId, setNewTemplateId] =
		useState<RfcTemplateId>("pipeline-architecture");
	const [newAuthor, setNewAuthor] = useState("Alex Rivera");
	const [newSchemaIds, setNewSchemaIds] = useState<string[]>([
		"proto-hf-inference",
		"proto-batch-pipeline",
	]);
	const [newServiceIds, setNewServiceIds] = useState<string[]>([
		"svc-quick-actions",
	]);
	const [newCustomContext, setNewCustomContext] = useState("");
	const [formError, setFormError] = useState<string | null>(null);

	// Review comment form state
	const [commentAuthor, setCommentAuthor] = useState("Jordan Kim");
	const [commentRole, setCommentRole] = useState("Principal Engineer");
	const [commentCategory, setCommentCategory] =
		useState<ReviewCommentCategory>("contract-check");
	const [commentSymbol, setCommentSymbol] = useState<string>("");
	const [commentBody, setCommentBody] = useState("");
	const [actionFeedback, setActionFeedback] = useState<string | null>(null);

	// Free-tier Gemini AI RFC Co-Author state
	const [aiInstruction, setAiInstruction] = useState("");
	const [aiOutput, setAiOutput] = useState<DesignDocAiResponse | null>(null);
	const [aiError, setAiError] = useState<string | null>(null);

	const { data, isLoading, isError, refetch } =
		useQuery<DesignDocsStudioPayload>({
			queryKey: ["design-docs-studio"],
			queryFn: async () => {
				const res = await fetch("/api/design-docs-studio/state");
				if (!res.ok) throw new Error("Failed to load Design Docs Studio state");
				return (await res.json()) as DesignDocsStudioPayload;
			},
			placeholderData: FALLBACK_STUDIO_STATE,
		});

	const state = data ?? FALLBACK_STUDIO_STATE;

	const selectedDoc = useMemo(() => {
		return (
			state.docs.find((d) => d.id === selectedDocId) ?? state.docs[0] ?? null
		);
	}, [state.docs, selectedDocId]);

	const activeDraft = useMemo(() => {
		if (!selectedDoc) return null;
		const override = draftEdits[selectedDoc.id];
		if (!override) return selectedDoc;
		return {
			...selectedDoc,
			overview: override.overview ?? selectedDoc.overview,
			architectureNotes:
				override.architectureNotes ?? selectedDoc.architectureNotes,
			contractSection: override.contractSection ?? selectedDoc.contractSection,
			rolloutPlan: override.rolloutPlan ?? selectedDoc.rolloutPlan,
		};
	}, [selectedDoc, draftEdits]);

	const isDirty = Boolean(
		selectedDoc &&
			draftEdits[selectedDoc.id] &&
			Object.keys(draftEdits[selectedDoc.id]).length > 0,
	);

	const activeAlignment = useMemo(() => {
		if (!activeDraft) return null;
		return analyzeSpecAlignment(activeDraft, state.schemas, state.services);
	}, [activeDraft, state.schemas, state.services]);

	const allProtoSymbols = useMemo(() => {
		let totalRpcs = 0;
		let totalMessages = 0;
		for (const schema of state.schemas) {
			const ast = parseProtoSchemaDetailed(schema.source);
			totalRpcs += ast.rpcs.length;
			totalMessages += ast.messages.length;
		}
		return { totalRpcs, totalMessages, total: totalRpcs + totalMessages };
	}, [state.schemas]);

	const totalRepoEndpoints = useMemo(
		() =>
			state.services.reduce((sum, svc) => sum + svc.endpoints.length, 0),
		[state.services],
	);

	const filteredDocs = useMemo(() => {
		const q = docSearch.trim().toLowerCase();
		return state.docs.filter((doc) => {
			if (statusFilter !== "all" && doc.status !== statusFilter) return false;
			if (!q) return true;
			return (
				doc.title.toLowerCase().includes(q) ||
				doc.rfcNumber.toLowerCase().includes(q) ||
				doc.author.toLowerCase().includes(q)
			);
		});
	}, [state.docs, docSearch, statusFilter]);

	const boundSchemas = useMemo(() => {
		if (!activeDraft) return [];
		return state.schemas.filter((s) => activeDraft.schemaIds.includes(s.id));
	}, [activeDraft, state.schemas]);

	const selectableSymbolsForComments = useMemo(() => {
		const syms: string[] = [];
		for (const schema of boundSchemas) {
			const ast = parseProtoSchemaDetailed(schema.source);
			syms.push(ast.serviceName);
			for (const r of ast.rpcs) syms.push(r.name);
			for (const m of ast.messages) syms.push(m.name);
		}
		return Array.from(new Set(syms));
	}, [boundSchemas]);

	const inspectedProto =
		state.schemas.find((s) => s.id === inspectedProtoId) ?? state.schemas[0];
	const inspectedProtoAst = useMemo(
		() =>
			inspectedProto ? parseProtoSchemaDetailed(inspectedProto.source) : null,
		[inspectedProto],
	);

	const scanRepoMutation = useMutation({
		mutationFn: async () => {
			const res = await fetch("/api/design-docs-studio/scan", {
				method: "POST",
			});
			if (!res.ok) throw new Error("Repository scan failed");
			return (await res.json()) as DesignDocsStudioPayload;
		},
		onSuccess: (next) => {
			queryClient.setQueryData(["design-docs-studio"], next);
			const epCount = next.services.reduce(
				(acc, s) => acc + s.endpoints.length,
				0,
			);
			const msg = `Indexed ${next.schemas.length} protobuf schemas and ${epCount} live repository endpoints.`;
			setActionFeedback(msg);
			onToast?.({ message: msg, tone: "gold" });
		},
	});

	const createDocMutation = useMutation({
		mutationFn: async () => {
			const res = await fetch("/api/design-docs-studio/docs", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					title: newTitle,
					templateId: newTemplateId,
					schemaIds: newSchemaIds,
					serviceIds: newServiceIds,
					author: newAuthor,
					customContext: newCustomContext,
				}),
			});
			const json = (await res.json()) as {
				doc?: DesignDocRecord;
				state?: DesignDocsStudioPayload;
				error?: string;
			};
			if (!res.ok || !json.doc || !json.state) {
				throw new Error(json.error ?? "Unable to create grounded RFC");
			}
			return { doc: json.doc, state: json.state };
		},
		onSuccess: ({ doc, state: nextState }) => {
			queryClient.setQueryData(["design-docs-studio"], nextState);
			setSelectedDocId(doc.id);
			setShowNewModal(false);
			setNewTitle("");
			setNewCustomContext("");
			setFormError(null);
			setEditorTab("edit");
			const msg = `Generated ${doc.rfcNumber} grounded in ${doc.schemaIds.length} protobuf schema(s).`;
			setActionFeedback(msg);
			onToast?.({ message: msg, tone: "gold" });
		},
		onError: (err: Error) => {
			setFormError(err.message);
		},
	});

	const updateDocMutation = useMutation({
		mutationFn: async (payload: {
			docId: string;
			patch: Partial<
				Pick<
					DesignDocRecord,
					| "status"
					| "schemaIds"
					| "serviceIds"
					| "overview"
					| "architectureNotes"
					| "contractSection"
					| "rolloutPlan"
				>
			>;
		}) => {
			const res = await fetch(
				`/api/design-docs-studio/docs/${encodeURIComponent(payload.docId)}`,
				{
					method: "PATCH",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify(payload.patch),
				},
			);
			const json = (await res.json()) as {
				doc?: DesignDocRecord;
				state?: DesignDocsStudioPayload;
				error?: string;
			};
			if (!res.ok || !json.state) {
				throw new Error(json.error ?? "Failed to update engineering doc");
			}
			return json.state;
		},
		onSuccess: (nextState, variables) => {
			queryClient.setQueryData(["design-docs-studio"], nextState);
			if (
				variables.patch.overview !== undefined ||
				variables.patch.architectureNotes !== undefined ||
				variables.patch.contractSection !== undefined ||
				variables.patch.rolloutPlan !== undefined
			) {
				setDraftEdits((prev) => {
					const clone = { ...prev };
					delete clone[variables.docId];
					return clone;
				});
			}
			if (variables.patch.status) {
				const label = getStatusDisplay(variables.patch.status).label;
				const msg = `RFC review status updated to ${label}.`;
				setActionFeedback(msg);
				onToast?.({
					message: msg,
					tone: variables.patch.status === "approved" ? "gold" : "silver",
				});
			} else if (
				variables.patch.schemaIds !== undefined ||
				variables.patch.serviceIds !== undefined
			) {
				setActionFeedback("Updated repository context bindings for active RFC.");
			} else {
				const msg = "Saved RFC changes and persisted contract alignment.";
				setActionFeedback(msg);
				onToast?.({ message: msg, tone: "gold" });
			}
		},
		onError: (err: Error) => {
			setActionFeedback(err.message);
			onToast?.({ message: err.message, tone: "copper" });
		},
	});

	const syncInterfacesMutation = useMutation({
		mutationFn: async (payload: {
			docId: string;
			overview: string;
			architectureNotes: string;
			rolloutPlan: string;
		}) => {
			const res = await fetch(
				`/api/design-docs-studio/docs/${encodeURIComponent(payload.docId)}/sync-interfaces`,
				{
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({
						overview: payload.overview,
						architectureNotes: payload.architectureNotes,
						rolloutPlan: payload.rolloutPlan,
					}),
				},
			);
			const json = (await res.json()) as {
				state?: DesignDocsStudioPayload;
				error?: string;
			};
			if (!res.ok || !json.state) {
				throw new Error(json.error ?? "Interface sync failed");
			}
			return json.state;
		},
		onSuccess: (nextState, payload) => {
			queryClient.setQueryData(["design-docs-studio"], nextState);
			setDraftEdits((prev) => {
				const clone = { ...prev };
				delete clone[payload.docId];
				return clone;
			});
			const msg =
				"Synced protobuf RPCs, message fields, and live endpoints into RFC draft.";
			setActionFeedback(msg);
			onToast?.({ message: msg, tone: "gold" });
		},
	});

	const addCommentMutation = useMutation({
		mutationFn: async (docId: string) => {
			const res = await fetch(
				`/api/design-docs-studio/docs/${encodeURIComponent(docId)}/comments`,
				{
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({
						author: commentAuthor,
						role: commentRole,
						category: commentCategory,
						linkedSymbol: commentSymbol || null,
						body: commentBody,
					}),
				},
			);
			const json = (await res.json()) as {
				state?: DesignDocsStudioPayload;
				error?: string;
			};
			if (!res.ok || !json.state) {
				throw new Error(json.error ?? "Failed to post review comment");
			}
			return json.state;
		},
		onSuccess: (nextState) => {
			queryClient.setQueryData(["design-docs-studio"], nextState);
			setCommentBody("");
			setCommentSymbol("");
			const msg = "Posted review comment to RFC thread.";
			setActionFeedback(msg);
			onToast?.({ message: msg, tone: "silver" });
		},
		onError: (err: Error) => {
			setActionFeedback(err.message);
			onToast?.({ message: err.message, tone: "copper" });
		},
	});

	const toggleCommentResolvedMutation = useMutation({
		mutationFn: async (payload: {
			docId: string;
			commentId: string;
			resolved: boolean;
		}) => {
			const res = await fetch(
				`/api/design-docs-studio/docs/${encodeURIComponent(payload.docId)}/comments/${encodeURIComponent(payload.commentId)}`,
				{
					method: "PATCH",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({ resolved: payload.resolved }),
				},
			);
			const json = (await res.json()) as {
				state?: DesignDocsStudioPayload;
				error?: string;
			};
			if (!res.ok || !json.state) {
				throw new Error(json.error ?? "Could not update thread state");
			}
			return json.state;
		},
		onSuccess: (nextState) => {
			queryClient.setQueryData(["design-docs-studio"], nextState);
		},
	});

	const designDocAiMutation = useMutation({
		mutationFn: async (params: {
			action: DesignDocAiAction;
			targetSection?: "overview" | "architecture";
		}) => {
			if (!activeDraft) {
				throw new Error("Select an RFC before running the AI Co-Author.");
			}
			const boundServiceList = state.services.filter((svc) =>
				activeDraft.serviceIds.includes(svc.id),
			);
			const protoSummary = boundSchemas
				.map((s) => `${s.filename} (${s.serviceName} ${s.version}): ${s.summary}\n${s.source}`)
				.join("\n\n");
			const endpointSummary = boundServiceList
				.map(
					(svc) =>
						`${svc.name} (${svc.filePath}): ${svc.endpoints.map((ep) => `${ep.method} ${ep.path}`).join(", ")}`,
				)
				.join("\n");
			const driftSummary =
				activeAlignment && activeAlignment.diagnostics.length > 0
					? activeAlignment.diagnostics
							.map((d) => `[${d.token}] ${d.message} (Fix: ${d.suggestion})`)
							.join("\n")
					: `Alignment ${activeAlignment?.alignmentPct ?? 100}% — no contract drift detected.`;
			const reviewCommentsSummary =
				activeDraft.comments.length > 0
					? activeDraft.comments
							.map(
								(c) =>
									`- ${c.author} (${c.category}, ${c.resolved ? "resolved" : "open"}${c.linkedSymbol ? `, ref ${c.linkedSymbol}` : ""}): ${c.body}`,
							)
							.join("\n")
					: "No review comments yet.";

			const res = await fetch("/api/ai/design-doc", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					action: params.action,
					docTitle: activeDraft.title,
					serviceName: boundServiceList[0]?.name ?? boundSchemas[0]?.serviceName ?? "patchline-core",
					targetSection: params.targetSection,
					currentOverview: activeDraft.overview,
					currentArchitecture: activeDraft.architectureNotes,
					protoSummary,
					endpointSummary,
					driftSummary,
					reviewCommentsSummary,
					customInstruction: aiInstruction.trim() || undefined,
				}),
			});

			const json = (await res.json()) as DesignDocAiResponse & { error?: string };
			if (!res.ok) {
				throw new Error(json.error ?? "AI Co-Author request failed.");
			}
			return json;
		},
		onSuccess: (result) => {
			setAiError(null);
			setAiOutput(result);
			onToast?.({
				message: `Gemini (${result.model}) generated RFC guidance.`,
				tone: "gold",
			});
		},
		onError: (err: Error) => {
			setAiOutput(null);
			setAiError(err.message);
			onToast?.({ message: err.message, tone: "copper" });
		},
	});

	const handleEditField = (
		field: "overview" | "architectureNotes" | "contractSection" | "rolloutPlan",
		value: string,
	) => {
		if (!selectedDoc) return;
		setDraftEdits((prev) => ({
			...prev,
			[selectedDoc.id]: {
				...prev[selectedDoc.id],
				[field]: value,
			},
		}));
	};

	const handleSaveDraft = () => {
		if (!activeDraft) return;
		updateDocMutation.mutate({
			docId: activeDraft.id,
			patch: {
				overview: activeDraft.overview,
				architectureNotes: activeDraft.architectureNotes,
				contractSection: activeDraft.contractSection,
				rolloutPlan: activeDraft.rolloutPlan,
			},
		});
	};

	const handleToggleBindSchema = (schemaId: string) => {
		if (!activeDraft) return;
		const exists = activeDraft.schemaIds.includes(schemaId);
		if (exists && activeDraft.schemaIds.length <= 1) {
			onToast?.({
				message: "Keep at least one protobuf schema bound to the RFC.",
				tone: "copper",
			});
			return;
		}
		const nextSchemaIds = exists
			? activeDraft.schemaIds.filter((id) => id !== schemaId)
			: [...activeDraft.schemaIds, schemaId];
		updateDocMutation.mutate({
			docId: activeDraft.id,
			patch: { schemaIds: nextSchemaIds },
		});
	};

	const handleToggleBindService = (serviceId: string) => {
		if (!activeDraft) return;
		const exists = activeDraft.serviceIds.includes(serviceId);
		const nextServiceIds = exists
			? activeDraft.serviceIds.filter((id) => id !== serviceId)
			: [...activeDraft.serviceIds, serviceId];
		updateDocMutation.mutate({
			docId: activeDraft.id,
			patch: { serviceIds: nextServiceIds },
		});
	};

	const handleCopyMarkdown = async () => {
		if (!activeDraft || !activeAlignment) return;
		const md = formatDesignDocMarkdown(
			activeDraft,
			activeAlignment,
			state.schemas,
		);
		try {
			await navigator.clipboard.writeText(md);
			onToast?.({
				message: `Copied ${activeDraft.rfcNumber} Markdown with verified proto frontmatter`,
				tone: "gold",
			});
		} catch {
			onToast?.({
				message: "Clipboard unavailable — use Export .md instead",
				tone: "copper",
			});
		}
	};

	const handleDownloadMarkdown = () => {
		if (!activeDraft || !activeAlignment) return;
		const md = formatDesignDocMarkdown(
			activeDraft,
			activeAlignment,
			state.schemas,
		);
		const blob = new Blob([md], { type: "text/markdown;charset=utf-8;" });
		const url = URL.createObjectURL(blob);
		const link = document.createElement("a");
		link.href = url;
		link.download = `${activeDraft.rfcNumber.toLowerCase()}.md`;
		document.body.appendChild(link);
		link.click();
		document.body.removeChild(link);
		URL.revokeObjectURL(url);
		onToast?.({
			message: `Exported ${activeDraft.rfcNumber.toLowerCase()}.md`,
			tone: "gold",
		});
	};

	const handleInsertSymbolIntoContract = (symbol: string) => {
		if (!activeDraft) return;
		const nextContract = `${activeDraft.contractSection.trim()}\n- Verified interface reference: ${symbol}`;
		handleEditField("contractSection", nextContract);
		setEditorTab("edit");
		onToast?.({
			message: `Inserted ${symbol} into contract section`,
			tone: "silver",
		});
	};

	const approvedDocsCount = state.docs.filter(
		(d) => d.status === "approved",
	).length;
	const openThreadsCount = state.docs.reduce(
		(sum, doc) => sum + doc.comments.filter((c) => !c.resolved).length,
		0,
	);

	if (isLoading && !data) {
		return (
			<div aria-busy="true" className="space-y-6 animate-pulse">
				<div className="h-28 rounded-xl bg-[var(--surface-clover-secondary)] border border-[var(--border-clover)]" />
				<div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
					<div className="h-24 rounded-xl bg-[var(--surface-clover-secondary)] border border-[var(--border-clover)]" />
					<div className="h-24 rounded-xl bg-[var(--surface-clover-secondary)] border border-[var(--border-clover)]" />
					<div className="h-24 rounded-xl bg-[var(--surface-clover-secondary)] border border-[var(--border-clover)]" />
					<div className="h-24 rounded-xl bg-[var(--surface-clover-secondary)] border border-[var(--border-clover)]" />
				</div>
			</div>
		);
	}

	return (
		<div className="space-y-6">
			{/* Studio Header */}
			<section className="bg-[var(--surface-clover-secondary)] border border-[var(--border-clover)] rounded-xl p-6">
				<div className="flex flex-col xl:flex-row xl:items-end justify-between gap-5">
					<div className="max-w-3xl">
						<div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[var(--accent-silver-muted)]">
							<span className="text-[var(--accent-gold)] font-medium">
								Repository-Grounded Design Docs
							</span>
							<span aria-hidden="true">·</span>
							<span className="font-mono tabular-nums">
								{state.schemas.length} Protobuf Schemas
							</span>
							<span aria-hidden="true">·</span>
							<span className="font-mono tabular-nums">
								{state.services.length} Service Definitions
							</span>
							<span aria-hidden="true">·</span>
							<span className="font-mono tabular-nums">
								Indexed {formatShortTimestamp(state.lastRepoScanAt)}
							</span>
						</div>

						<h1 className="mt-2.5 font-editorial text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--accent-gold)] text-balance">
							Engineering Design Documentation &amp; Interface Alignment Studio
						</h1>

						<p className="mt-2 text-sm text-[var(--accent-silver-muted)] leading-relaxed">
							Draft architectural RFCs directly against live repository service
							definitions and protobuf schemas. Continuous symbol verification
							catches contract drift before review so teams sign off with
							confidence.
						</p>
					</div>

					<div className="flex flex-wrap items-center gap-3 shrink-0">
						<button
							type="button"
							onClick={() => {
								setFormError(null);
								setShowNewModal((prev) => !prev);
							}}
							className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-[var(--cta-bg)] text-[var(--cta-ink)] hover:bg-[var(--cta-hover)] transition-colors cursor-pointer whitespace-nowrap shrink-0"
						>
							<Plus className="w-3.5 h-3.5" aria-hidden="true" />
							<span>New Grounded RFC</span>
						</button>

						<button
							type="button"
							disabled={scanRepoMutation.isPending}
							onClick={() => scanRepoMutation.mutate()}
							className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg border border-[var(--border-clover-strong)] bg-[var(--surface-clover-secondary)] text-[var(--accent-silver)] hover:border-[var(--accent-gold)] hover:text-[var(--accent-gold)] transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
						>
							<RefreshCw
								className={`w-3.5 h-3.5 ${scanRepoMutation.isPending ? "animate-spin" : ""}`}
								aria-hidden="true"
							/>
							<span>Scan Repository Context</span>
						</button>
					</div>
				</div>

				{(actionFeedback || isError) && (
					<div className="mt-4 pt-4 border-t border-[var(--border-clover)] flex flex-wrap items-center justify-between gap-3 text-xs">
						<p
							aria-live="polite"
							className={
								isError
									? "text-[var(--accent-copper)]"
									: "text-[var(--accent-silver-muted)]"
							}
						>
							{isError
								? "Could not reach the Design Docs API — displaying local repository defaults."
								: actionFeedback}
						</p>
						{isError && (
							<button
								type="button"
								onClick={() => void refetch()}
								className="text-[var(--accent-gold)] underline cursor-pointer"
							>
								Retry Connection
							</button>
						)}
					</div>
				)}
			</section>

			{/* Inline New Grounded RFC Composer Drawer */}
			{showNewModal && (
				<section
					aria-label="Generate a new repository-grounded RFC"
					className="bg-[var(--surface-clover-secondary)] border border-[var(--accent-gold-rich)]/65 rounded-xl p-6 space-y-5"
				>
					<div className="flex items-start justify-between gap-4 border-b border-[var(--border-clover)] pb-4">
						<div>
							<h2 className="text-base font-semibold text-[var(--accent-gold)]">
								Draft New Repository-Grounded RFC
							</h2>
							<p className="text-xs text-[var(--accent-silver-muted)] mt-0.5">
								Select the protobuf schemas and repository services this design
								must align with; RPC signatures and message fields are populated
								automatically.
							</p>
						</div>
						<button
							type="button"
							aria-label="Close new RFC form"
							onClick={() => setShowNewModal(false)}
							className="p-1.5 rounded-lg text-[var(--accent-silver-muted)] hover:text-[var(--accent-gold)] cursor-pointer"
						>
							<X className="w-4 h-4" aria-hidden="true" />
						</button>
					</div>

					<form
						onSubmit={(e) => {
							e.preventDefault();
							if (newTitle.trim().length < 4) {
								setFormError("Enter an RFC title of at least 4 characters.");
								return;
							}
							if (newSchemaIds.length === 0) {
								setFormError("Select at least one protobuf schema.");
								return;
							}
							setFormError(null);
							createDocMutation.mutate();
						}}
						className="space-y-5"
					>
						<div className="grid grid-cols-1 md:grid-cols-12 gap-4">
							<div className="md:col-span-6">
								<label
									htmlFor="new-rfc-title"
									className="block text-xs font-medium text-[var(--accent-silver)] mb-1.5"
								>
									RFC Title
								</label>
								<input
									id="new-rfc-title"
									type="text"
									value={newTitle}
									onChange={(e) => setNewTitle(e.target.value)}
									placeholder="e.g. Multi-Region Inference Telemetry & Lease Drain Contract"
									className="w-full h-10 px-3 text-xs rounded-lg bg-[var(--surface-control)] border border-[var(--border-clover)] text-[var(--accent-silver)] placeholder:text-[var(--accent-silver-muted)] focus:outline-none focus:border-[var(--accent-gold)]"
								/>
							</div>

							<div className="md:col-span-3">
								<label
									htmlFor="new-rfc-template"
									className="block text-xs font-medium text-[var(--accent-silver)] mb-1.5"
								>
									Specification Template
								</label>
								<select
									id="new-rfc-template"
									value={newTemplateId}
									onChange={(e) =>
										setNewTemplateId(e.target.value as RfcTemplateId)
									}
									className="w-full h-10 px-3 text-xs rounded-lg bg-[var(--surface-control)] border border-[var(--border-clover)] text-[var(--accent-silver)] focus:outline-none focus:border-[var(--accent-gold)]"
								>
									{RFC_TEMPLATES.map((tpl) => (
										<option key={tpl.id} value={tpl.id}>
											{tpl.label}
										</option>
									))}
								</select>
							</div>

							<div className="md:col-span-3">
								<label
									htmlFor="new-rfc-author"
									className="block text-xs font-medium text-[var(--accent-silver)] mb-1.5"
								>
									Primary Author
								</label>
								<input
									id="new-rfc-author"
									type="text"
									value={newAuthor}
									onChange={(e) => setNewAuthor(e.target.value)}
									className="w-full h-10 px-3 text-xs rounded-lg bg-[var(--surface-control)] border border-[var(--border-clover)] text-[var(--accent-silver)] focus:outline-none focus:border-[var(--accent-gold)]"
								/>
							</div>
						</div>

						<div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
							<div>
								<p className="text-xs font-medium text-[var(--accent-silver)] mb-2">
									Bind Protobuf Schemas ({newSchemaIds.length} selected)
								</p>
								<div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
									{state.schemas.map((schema) => {
										const checked = newSchemaIds.includes(schema.id);
										return (
											<button
												key={schema.id}
												type="button"
												aria-pressed={checked}
												onClick={() =>
													setNewSchemaIds((prev) =>
														prev.includes(schema.id)
															? prev.filter((id) => id !== schema.id)
															: [...prev, schema.id],
													)
												}
												className={`text-left p-3 rounded-lg border transition-colors cursor-pointer ${
													checked
														? "bg-[var(--surface-active)] border-[var(--accent-gold-rich)] text-[var(--accent-gold)]"
														: "bg-[var(--surface-control)] border-[var(--border-clover)] text-[var(--accent-silver-muted)] hover:text-[var(--accent-silver)]"
												}`}
											>
												<p className="text-xs font-mono font-medium truncate">
													{schema.filename}
												</p>
												<p className="text-[11px] text-[var(--accent-silver-muted)] truncate mt-0.5">
													{schema.serviceName} · {schema.version}
												</p>
											</button>
										);
									})}
								</div>
							</div>

							<div>
								<p className="text-xs font-medium text-[var(--accent-silver)] mb-2">
									Bind Repository Services ({newServiceIds.length} selected)
								</p>
								<div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
									{state.services.map((svc) => {
										const checked = newServiceIds.includes(svc.id);
										return (
											<button
												key={svc.id}
												type="button"
												aria-pressed={checked}
												onClick={() =>
													setNewServiceIds((prev) =>
														prev.includes(svc.id)
															? prev.filter((id) => id !== svc.id)
															: [...prev, svc.id],
													)
												}
												className={`text-left p-3 rounded-lg border transition-colors cursor-pointer ${
													checked
														? "bg-[var(--surface-active)] border-[var(--accent-gold-rich)] text-[var(--accent-gold)]"
														: "bg-[var(--surface-control)] border-[var(--border-clover)] text-[var(--accent-silver-muted)] hover:text-[var(--accent-silver)]"
												}`}
											>
												<p className="text-xs font-medium truncate">
													{svc.name}
												</p>
												<p className="text-[11px] font-mono text-[var(--accent-silver-muted)] truncate mt-0.5">
													{svc.endpoints.length} endpoints
												</p>
											</button>
										);
									})}
								</div>
							</div>
						</div>

						<div>
							<label
								htmlFor="new-rfc-context"
								className="block text-xs font-medium text-[var(--accent-silver)] mb-1.5"
							>
								Additional Architectural Constraints (optional)
							</label>
							<input
								id="new-rfc-context"
								type="text"
								value={newCustomContext}
								onChange={(e) => setNewCustomContext(e.target.value)}
								placeholder="e.g. Preserve backwards compatibility with REST v1 dashboards during 14-day soak"
								className="w-full h-10 px-3 text-xs rounded-lg bg-[var(--surface-control)] border border-[var(--border-clover)] text-[var(--accent-silver)] placeholder:text-[var(--accent-silver-muted)] focus:outline-none focus:border-[var(--accent-gold)]"
							/>
						</div>

						{formError && (
							<p role="alert" className="text-xs text-[var(--accent-copper)]">
								{formError}
							</p>
						)}

						<div className="flex flex-wrap items-center justify-end gap-3 pt-2 border-t border-[var(--border-clover)]">
							<button
								type="button"
								onClick={() => setShowNewModal(false)}
								className="px-4 py-2 text-xs font-medium rounded-lg border border-[var(--border-clover)] text-[var(--accent-silver-muted)] hover:text-[var(--accent-silver)] cursor-pointer"
							>
								Cancel
							</button>
							<button
								type="submit"
								disabled={createDocMutation.isPending}
								className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-[var(--cta-bg)] text-[var(--cta-ink)] hover:bg-[var(--cta-hover)] transition-colors cursor-pointer disabled:opacity-50"
							>
								<FileText className="w-3.5 h-3.5" aria-hidden="true" />
								<span>
									{createDocMutation.isPending
										? "Synthesizing Draft..."
										: "Generate Grounded Draft"}
								</span>
							</button>
						</div>
					</form>
				</section>
			)}

			{/* 4-Column Full-Width KPI Strip */}
			<section
				aria-label="Repository context and alignment metrics"
				className="bg-[var(--surface-clover-secondary)] border border-[var(--border-clover)] rounded-xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[var(--border-clover)]"
			>
				<div className="p-5">
					<p className="text-xs text-[var(--accent-silver-muted)]">
						Indexed Protobuf Contracts
					</p>
					<p className="mt-2 text-2xl font-semibold font-mono tabular-nums text-[var(--accent-gold)]">
						{allProtoSymbols.total}
					</p>
					<p className="mt-1 text-xs text-[var(--accent-silver-muted)] font-mono tabular-nums">
						{allProtoSymbols.totalRpcs} RPCs · {allProtoSymbols.totalMessages}{" "}
						messages
					</p>
				</div>

				<div className="p-5">
					<p className="text-xs text-[var(--accent-silver-muted)]">
						Live Repo Service Routes
					</p>
					<p className="mt-2 text-2xl font-semibold font-mono tabular-nums text-[var(--accent-silver)]">
						{totalRepoEndpoints}
					</p>
					<p className="mt-1 text-xs text-[var(--accent-silver-muted)] tabular-nums">
						Scanned across {state.services.length} workspace controllers
					</p>
				</div>

				<div className="p-5">
					<p className="text-xs text-[var(--accent-silver-muted)]">
						Active RFC Alignment
					</p>
					<p
						className={`mt-2 text-2xl font-semibold font-mono tabular-nums ${
							(activeAlignment?.alignmentPct ?? 100) >= 85
								? "text-[var(--accent-gold)]"
								: "text-[var(--accent-copper)]"
						}`}
					>
						{activeAlignment?.alignmentPct ?? 100}%
					</p>
					<p className="mt-1 text-xs text-[var(--accent-silver-muted)] font-mono tabular-nums">
						{activeAlignment
							? `${activeAlignment.matchedSymbols.length}/${activeAlignment.totalIndexedSymbols} proto symbols matched`
							: "Select an RFC to verify"}
					</p>
				</div>

				<div className="p-5">
					<p className="text-xs text-[var(--accent-silver-muted)]">
						Team Review Queue
					</p>
					<p className="mt-2 text-2xl font-semibold font-mono tabular-nums text-[var(--accent-silver)]">
						{approvedDocsCount}/{state.docs.length}
					</p>
					<p className="mt-1 text-xs text-[var(--accent-silver-muted)] tabular-nums">
						Approved · {openThreadsCount} open review{" "}
						{openThreadsCount === 1 ? "thread" : "threads"}
					</p>
				</div>
			</section>

			{/* Main 12-Column Authoring & Alignment Workspace */}
			<div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
				{/* Left Column: RFC Catalog + Protobuf Schemas + Repo Services */}
				<aside
					aria-label="Repository context and RFC library"
					className="xl:col-span-3 bg-[var(--surface-clover-secondary)] border border-[var(--border-clover)] rounded-xl overflow-hidden flex flex-col"
				>
					<div className="p-3 border-b border-[var(--border-clover)] bg-[var(--surface-clover-secondary)]">
						<div
							role="tablist"
							aria-label="Repository explorer tabs"
							className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[var(--surface-control)] border border-[var(--border-clover)]"
						>
							<button
								type="button"
								role="tab"
								aria-selected={railTab === "docs"}
								onClick={() => setRailTab("docs")}
								className={`px-2 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
									railTab === "docs"
										? "bg-[var(--surface-active)] text-[var(--accent-gold)]"
										: "text-[var(--accent-silver-muted)] hover:text-[var(--accent-silver)]"
								}`}
							>
								RFCs ({state.docs.length})
							</button>
							<button
								type="button"
								role="tab"
								aria-selected={railTab === "protos"}
								onClick={() => setRailTab("protos")}
								className={`px-2 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
									railTab === "protos"
										? "bg-[var(--surface-active)] text-[var(--accent-gold)]"
										: "text-[var(--accent-silver-muted)] hover:text-[var(--accent-silver)]"
								}`}
							>
								Protos ({state.schemas.length})
							</button>
							<button
								type="button"
								role="tab"
								aria-selected={railTab === "services"}
								onClick={() => setRailTab("services")}
								className={`px-2 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
									railTab === "services"
										? "bg-[var(--surface-active)] text-[var(--accent-gold)]"
										: "text-[var(--accent-silver-muted)] hover:text-[var(--accent-silver)]"
								}`}
							>
								Services ({state.services.length})
							</button>
						</div>
					</div>

					{railTab === "docs" && (
						<div className="flex flex-col">
							<div className="p-3 border-b border-[var(--border-clover)] space-y-2">
								<div className="relative">
									<Search
										className="w-3.5 h-3.5 text-[var(--accent-silver-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
										aria-hidden="true"
									/>
									<label htmlFor="rfc-library-search" className="sr-only">
										Filter engineering design docs
									</label>
									<input
										id="rfc-library-search"
										type="search"
										value={docSearch}
										onChange={(e) => setDocSearch(e.target.value)}
										placeholder="Search RFCs or author..."
										className="w-full h-8 pl-8 pr-2.5 text-xs rounded-lg bg-[var(--surface-control)] border border-[var(--border-clover)] text-[var(--accent-silver)] placeholder:text-[var(--accent-silver-muted)] focus:outline-none focus:border-[var(--accent-gold)]"
									/>
								</div>

								<label htmlFor="rfc-status-filter" className="sr-only">
									Filter RFCs by status
								</label>
								<select
									id="rfc-status-filter"
									value={statusFilter}
									onChange={(e) =>
										setStatusFilter(e.target.value as "all" | DesignDocStatus)
									}
									className="w-full h-8 px-2.5 text-xs rounded-lg bg-[var(--surface-control)] border border-[var(--border-clover)] text-[var(--accent-silver)] focus:outline-none focus:border-[var(--accent-gold)]"
								>
									<option value="all">All Review Statuses</option>
									{STATUS_OPTIONS.map((opt) => (
										<option key={opt.id} value={opt.id}>
											{opt.label}
										</option>
									))}
								</select>
							</div>

							<div className="divide-y divide-[var(--border-clover)]">
								{filteredDocs.length === 0 ? (
									<div className="p-5 text-center text-xs text-[var(--accent-silver-muted)]">
										No design docs match your filter.
									</div>
								) : (
									filteredDocs.map((doc) => {
										const isSelected = activeDraft?.id === doc.id;
										const docStatus = getStatusDisplay(doc.status);
										const docReport = analyzeSpecAlignment(
											doc,
											state.schemas,
											state.services,
										);
										return (
											<button
												key={doc.id}
												type="button"
												onClick={() => setSelectedDocId(doc.id)}
												className={`w-full text-left p-4 transition-colors cursor-pointer ${
													isSelected ? "bg-[var(--surface-active)]" : "hover:bg-[var(--surface-clover-hover)]"
												}`}
											>
												<div className="flex items-center justify-between gap-2 text-[11px]">
													<span className="font-mono text-[var(--accent-gold)] font-medium">
														{doc.rfcNumber}
													</span>
													<span className={`font-medium ${docStatus.textClass}`}>
														{docStatus.label}
													</span>
												</div>
												<p className="mt-1.5 text-xs font-medium text-[var(--accent-silver)] leading-snug">
													{doc.title}
												</p>
												<div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-[var(--accent-silver-muted)] font-mono tabular-nums">
													<span className="truncate">{doc.author}</span>
													<span
														className={
															docReport.alignmentPct >= 85
																? "text-[var(--accent-gold)]"
																: "text-[var(--accent-copper)]"
														}
													>
														{docReport.alignmentPct}% aligned
													</span>
												</div>
											</button>
										);
									})
								)}
							</div>
						</div>
					)}

					{railTab === "protos" && (
						<div className="divide-y divide-[var(--border-clover)]">
							{state.schemas.map((schema) => {
								const ast = parseProtoSchemaDetailed(schema.source);
								const bound = activeDraft?.schemaIds.includes(schema.id);
								return (
									<div key={schema.id} className="p-4 space-y-2">
										<div className="flex items-start justify-between gap-2">
											<button
												type="button"
												onClick={() => {
													setInspectedProtoId(schema.id);
													setEditorTab("proto");
												}}
												className="text-left group cursor-pointer min-w-0"
											>
												<p className="text-xs font-mono font-medium text-[var(--accent-silver)] group-hover:text-[var(--accent-gold)] truncate">
													{schema.filename}
												</p>
												<p className="text-[11px] text-[var(--accent-silver-muted)] truncate mt-0.5">
													{ast.serviceName} · {ast.rpcs.length} RPCs ·{" "}
													{ast.messages.length} msgs
												</p>
											</button>
											<button
												type="button"
												onClick={() => handleToggleBindSchema(schema.id)}
												className={`px-2 py-1 text-[11px] font-medium rounded border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
													bound
														? "bg-[var(--surface-active)] text-[var(--accent-gold)] border-[var(--accent-gold-rich)]/60"
														: "bg-[var(--surface-control)] text-[var(--accent-silver-muted)] border-[var(--border-clover)] hover:text-[var(--accent-silver)]"
												}`}
											>
												{bound ? "Bound" : "Bind"}
											</button>
										</div>
										<p className="text-[11px] text-[var(--accent-silver-muted)] leading-relaxed">
											{schema.summary}
										</p>
									</div>
								);
							})}
						</div>
					)}

					{railTab === "services" && (
						<div className="divide-y divide-[var(--border-clover)]">
							{state.services.map((svc) => {
								const bound = activeDraft?.serviceIds.includes(svc.id);
								return (
									<div key={svc.id} className="p-4 space-y-2">
										<div className="flex items-start justify-between gap-2">
											<div className="min-w-0">
												<p className="text-xs font-medium text-[var(--accent-silver)] truncate">
													{svc.name}
												</p>
												<p className="text-[11px] font-mono text-[var(--accent-silver-muted)] truncate mt-0.5">
													{svc.filePath}
												</p>
											</div>
											<button
												type="button"
												onClick={() => handleToggleBindService(svc.id)}
												className={`px-2 py-1 text-[11px] font-medium rounded border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
													bound
														? "bg-[var(--surface-active)] text-[var(--accent-gold)] border-[var(--accent-gold-rich)]/60"
														: "bg-[var(--surface-control)] text-[var(--accent-silver-muted)] border-[var(--border-clover)] hover:text-[var(--accent-silver)]"
												}`}
											>
												{bound ? "Bound" : "Bind"}
											</button>
										</div>
										<ul className="space-y-1">
											{svc.endpoints.map((ep) => (
												<li
													key={`${ep.method}-${ep.path}`}
													className="text-[11px] font-mono text-[var(--accent-silver-muted)] truncate"
												>
													<span className="text-[var(--accent-gold)]">
														{ep.method}
													</span>{" "}
													{ep.path}
												</li>
											))}
										</ul>
									</div>
								);
							})}
						</div>
					)}
				</aside>

				{/* Center Column: RFC Authoring Canvas / Preview / Proto Source */}
				<section
					aria-label="Engineering design document editor"
					className="xl:col-span-5 bg-[var(--surface-clover-secondary)] border border-[var(--border-clover)] rounded-xl overflow-hidden flex flex-col"
				>
					{activeDraft ? (
						<>
							<div className="px-5 py-4 border-b border-[var(--border-clover)] bg-[var(--surface-clover-secondary)] space-y-3">
								<div className="space-y-1.5">
									<div className="flex flex-wrap items-center justify-between gap-2">
										<div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--accent-silver-muted)]">
											<span className="font-mono text-[var(--accent-gold)] font-medium">
												{activeDraft.rfcNumber}
											</span>
											<span aria-hidden="true">·</span>
											<span>Author: {activeDraft.author}</span>
											<span aria-hidden="true">·</span>
											<span className="font-mono tabular-nums">
												Updated {formatShortTimestamp(activeDraft.updatedAt)}
											</span>
										</div>

										<div className="flex items-center gap-2 shrink-0">
											<label htmlFor="active-rfc-status" className="sr-only">
												Active RFC review status
											</label>
											<select
												id="active-rfc-status"
												value={activeDraft.status}
												disabled={updateDocMutation.isPending}
												onChange={(e) =>
													updateDocMutation.mutate({
														docId: activeDraft.id,
														patch: {
															status: e.target.value as DesignDocStatus,
														},
													})
												}
												className="h-8 px-2.5 text-xs rounded-lg bg-[var(--surface-control)] border border-[var(--border-clover-strong)] text-[var(--accent-gold)] focus:outline-none focus:border-[var(--accent-gold)]"
											>
												{STATUS_OPTIONS.map((opt) => (
													<option key={opt.id} value={opt.id}>
														{opt.label}
													</option>
												))}
											</select>
										</div>
									</div>

									<h2 className="text-base font-semibold text-[var(--accent-silver)] leading-snug">
										{activeDraft.title}
									</h2>
								</div>

								{/* Mode Switch + Actions Toolbar */}
								<div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-clover)]/60">
									<div
										role="tablist"
										aria-label="Document view mode"
										className="inline-flex items-center gap-1 p-1 rounded-lg bg-[var(--surface-control)] border border-[var(--border-clover)]"
									>
										<button
											type="button"
											role="tab"
											aria-selected={editorTab === "edit"}
											onClick={() => setEditorTab("edit")}
											className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
												editorTab === "edit"
													? "bg-[var(--surface-active)] text-[var(--accent-gold)]"
													: "text-[var(--accent-silver-muted)] hover:text-[var(--accent-silver)]"
											}`}
										>
											Author Draft
										</button>
										<button
											type="button"
											role="tab"
											aria-selected={editorTab === "preview"}
											onClick={() => setEditorTab("preview")}
											className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
												editorTab === "preview"
													? "bg-[var(--surface-active)] text-[var(--accent-gold)]"
													: "text-[var(--accent-silver-muted)] hover:text-[var(--accent-silver)]"
											}`}
										>
											Review Preview
										</button>
										<button
											type="button"
											role="tab"
											aria-selected={editorTab === "proto"}
											onClick={() => setEditorTab("proto")}
											className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
												editorTab === "proto"
													? "bg-[var(--surface-active)] text-[var(--accent-gold)]"
													: "text-[var(--accent-silver-muted)] hover:text-[var(--accent-silver)]"
											}`}
										>
											Proto AST
										</button>
									</div>

									<div className="flex flex-wrap items-center gap-2">
										<button
											type="button"
											disabled={syncInterfacesMutation.isPending}
											onClick={() =>
												syncInterfacesMutation.mutate({
													docId: activeDraft.id,
													overview: activeDraft.overview,
													architectureNotes: activeDraft.architectureNotes,
													rolloutPlan: activeDraft.rolloutPlan,
												})
											}
											className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-[var(--accent-gold-rich)]/60 bg-[var(--surface-active)] text-[var(--accent-gold)] hover:bg-[var(--surface-clover-hover)] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
										>
											<GitBranch className="w-3 h-3" aria-hidden="true" />
											<span>Sync Interfaces</span>
										</button>

										<button
											type="button"
											onClick={() => void handleCopyMarkdown()}
											aria-label="Copy RFC Markdown"
											title="Copy RFC Markdown"
											className="p-1.5 rounded-lg border border-[var(--border-clover)] bg-[var(--surface-control)] text-[var(--accent-silver-muted)] hover:text-[var(--accent-gold)] cursor-pointer"
										>
											<Copy className="w-3.5 h-3.5" aria-hidden="true" />
										</button>

										<button
											type="button"
											onClick={handleDownloadMarkdown}
											aria-label="Export RFC as Markdown file"
											title="Download .md"
											className="p-1.5 rounded-lg border border-[var(--border-clover)] bg-[var(--surface-control)] text-[var(--accent-silver-muted)] hover:text-[var(--accent-gold)] cursor-pointer"
										>
											<Download className="w-3.5 h-3.5" aria-hidden="true" />
										</button>
									</div>
								</div>
							</div>

							{/* Free-Tier Gemini RFC Co-Author & Drift Fixer */}
							<div
								aria-label="AI RFC Co-Author powered by free-tier Gemini"
								className="px-5 py-3.5 border-b border-[var(--border-clover)] bg-[var(--surface-clover-secondary)] space-y-2.5"
							>
								<div className="flex flex-wrap items-center justify-between gap-2">
									<div className="flex items-center gap-2 text-xs">
										<Sparkles
											className="w-3.5 h-3.5 text-[var(--accent-gold)] shrink-0"
											aria-hidden="true"
										/>
										<span className="font-semibold text-[var(--accent-gold)]">
											AI RFC Co-Author
										</span>
										<span className="text-[11px] font-mono text-[var(--accent-silver-muted)]">
											Free-tier Gemini · Grounded in {boundSchemas.length} proto(s)
										</span>
									</div>

									<div className="flex flex-wrap items-center gap-1.5">
										<button
											type="button"
											disabled={designDocAiMutation.isPending}
											onClick={() =>
												designDocAiMutation.mutate({
													action: "draft-section",
													targetSection: "architecture",
												})
											}
											className="px-2.5 py-1 text-[11px] font-semibold rounded-md bg-[var(--cta-bg)] text-[var(--cta-ink)] hover:bg-[var(--cta-hover)] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
										>
											Draft Architecture
										</button>
										<button
											type="button"
											disabled={designDocAiMutation.isPending}
											onClick={() =>
												designDocAiMutation.mutate({
													action: "explain-drift",
												})
											}
											className="px-2.5 py-1 text-[11px] font-medium rounded-md border border-[var(--border-clover-strong)] bg-[var(--surface-control)] text-[var(--accent-silver)] hover:border-[var(--accent-gold)] hover:text-[var(--accent-gold)] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
										>
											Explain Drift
										</button>
										<button
											type="button"
											disabled={designDocAiMutation.isPending}
											onClick={() =>
												designDocAiMutation.mutate({
													action: "summarize-review",
												})
											}
											className="px-2.5 py-1 text-[11px] font-medium rounded-md border border-[var(--border-clover-strong)] bg-[var(--surface-control)] text-[var(--accent-silver)] hover:border-[var(--accent-gold)] hover:text-[var(--accent-gold)] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
										>
											Summarize Reviews
										</button>
									</div>
								</div>

								<div className="flex items-center gap-2">
									<label htmlFor="rfc-ai-instruction" className="sr-only">
										Optional focus for AI RFC Co-Author
									</label>
									<input
										id="rfc-ai-instruction"
										type="text"
										value={aiInstruction}
										onChange={(e) => setAiInstruction(e.target.value)}
										placeholder="Optional focus (e.g. call out idempotency keys, p99 budgets, or rollback steps)..."
										className="w-full h-8 px-2.5 text-xs rounded-lg bg-[var(--surface-control)] border border-[var(--border-clover)] text-[var(--accent-silver)] placeholder:text-[var(--accent-silver-muted)] focus:outline-none focus:border-[var(--accent-gold)]"
									/>
								</div>

								{designDocAiMutation.isPending && (
									<p
										aria-live="polite"
										className="text-xs text-[var(--accent-gold)] animate-pulse"
									>
										Analyzing bound protobuf contracts and drafting response...
									</p>
								)}

								{aiError && (
									<div
										role="alert"
										className="p-2.5 rounded-lg border border-[var(--accent-copper)]/60 bg-[var(--surface-critical)] text-xs text-[var(--accent-copper)]"
									>
										{aiError}
									</div>
								)}

								{aiOutput && (
									<div className="rounded-lg border border-[var(--accent-gold-rich)]/55 bg-[var(--surface-clover-secondary)] p-3 space-y-2.5">
										<div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
											<span className="font-mono text-[var(--accent-gold)]">
												{aiOutput.model} ·{" "}
												{aiOutput.action === "draft-section"
													? "Drafted Architecture"
													: aiOutput.action === "explain-drift"
														? "Contract Drift Analysis"
														: "Review Action Summary"}
											</span>
											<div className="flex items-center gap-2">
												{aiOutput.action === "draft-section" && (
													<button
														type="button"
														onClick={() => {
															handleEditField(
																"architectureNotes",
																aiOutput.content,
															);
															setEditorTab("edit");
															onToast?.({
																message:
																	"Applied AI draft to Architecture section (click Save Draft to persist).",
																tone: "gold",
															});
														}}
														className="px-2 py-0.5 rounded bg-[var(--cta-bg)] text-[var(--cta-ink)] font-semibold hover:bg-[var(--cta-hover)] cursor-pointer"
													>
														Apply to Draft
													</button>
												)}
												<button
													type="button"
													onClick={() => setAiOutput(null)}
													className="text-[var(--accent-silver-muted)] hover:text-[var(--accent-silver)] cursor-pointer"
												>
													Dismiss
												</button>
											</div>
										</div>
										<pre className="font-sans text-xs text-[var(--accent-silver)] whitespace-pre-wrap leading-relaxed max-h-56 overflow-y-auto">
											{aiOutput.content}
										</pre>
									</div>
								)}
							</div>

							{/* Center Body */}
							{editorTab === "edit" && (
								<div className="p-5 space-y-4">
									<div>
										<label
											htmlFor="rfc-overview-input"
											className="block text-xs font-medium text-[var(--accent-silver)] mb-1.5"
										>
											1. Overview &amp; Motivation
										</label>
										<textarea
											id="rfc-overview-input"
											rows={3}
											value={activeDraft.overview}
											onChange={(e) =>
												handleEditField("overview", e.target.value)
											}
											className="w-full p-3 text-xs leading-relaxed rounded-lg bg-[var(--surface-control)] border border-[var(--border-clover)] text-[var(--accent-silver)] focus:outline-none focus:border-[var(--accent-gold)]"
										/>
									</div>

									<div>
										<label
											htmlFor="rfc-arch-input"
											className="block text-xs font-medium text-[var(--accent-silver)] mb-1.5"
										>
											2. Architecture &amp; Interface Alignment
										</label>
										<textarea
											id="rfc-arch-input"
											rows={4}
											value={activeDraft.architectureNotes}
											onChange={(e) =>
												handleEditField("architectureNotes", e.target.value)
											}
											className="w-full p-3 text-xs leading-relaxed rounded-lg bg-[var(--surface-control)] border border-[var(--border-clover)] text-[var(--accent-silver)] focus:outline-none focus:border-[var(--accent-gold)]"
										/>
									</div>

									<div>
										<div className="flex items-center justify-between gap-2 mb-1.5">
											<label
												htmlFor="rfc-contracts-input"
												className="text-xs font-medium text-[var(--accent-silver)]"
											>
												3. Verified Protobuf &amp; Service Contracts
											</label>
											<span className="text-[11px] font-mono text-[var(--accent-silver-muted)]">
												{boundSchemas.map((s) => s.filename).join(" · ")}
											</span>
										</div>
										<textarea
											id="rfc-contracts-input"
											rows={9}
											value={activeDraft.contractSection}
											onChange={(e) =>
												handleEditField("contractSection", e.target.value)
											}
											className="w-full p-3 text-xs font-mono leading-5 rounded-lg bg-[var(--surface-control)] border border-[var(--border-clover)] text-[var(--accent-silver)] focus:outline-none focus:border-[var(--accent-gold)]"
										/>
									</div>

									<div>
										<label
											htmlFor="rfc-rollout-input"
											className="block text-xs font-medium text-[var(--accent-silver)] mb-1.5"
										>
											4. Rollout &amp; Verification Plan
										</label>
										<textarea
											id="rfc-rollout-input"
											rows={4}
											value={activeDraft.rolloutPlan}
											onChange={(e) =>
												handleEditField("rolloutPlan", e.target.value)
											}
											className="w-full p-3 text-xs leading-relaxed rounded-lg bg-[var(--surface-control)] border border-[var(--border-clover)] text-[var(--accent-silver)] focus:outline-none focus:border-[var(--accent-gold)]"
										/>
									</div>

									<div className="flex items-center justify-between gap-3 pt-2 border-t border-[var(--border-clover)]">
										<span className="text-xs text-[var(--accent-silver-muted)]">
											{isDirty
												? "Unsaved draft changes — alignment check updated live"
												: "Draft synced with server"}
										</span>
										<button
											type="button"
											disabled={!isDirty || updateDocMutation.isPending}
											onClick={handleSaveDraft}
											className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[var(--cta-bg)] text-[var(--cta-ink)] hover:bg-[var(--cta-hover)] transition-colors cursor-pointer disabled:opacity-40"
										>
											<Save className="w-3.5 h-3.5" aria-hidden="true" />
											<span>Save Draft</span>
										</button>
									</div>
								</div>
							)}

							{editorTab === "preview" && (
								<div className="p-5 space-y-5 text-xs leading-relaxed">
									<div>
										<h3 className="text-xs font-semibold text-[var(--accent-gold)] mb-1.5">
											1. Overview &amp; Motivation
										</h3>
										<p className="text-[var(--accent-silver)]">
											{activeDraft.overview}
										</p>
									</div>
									<div className="pt-4 border-t border-[var(--border-clover)]/65">
										<h3 className="text-xs font-semibold text-[var(--accent-gold)] mb-1.5">
											2. Architecture &amp; Interface Alignment
										</h3>
										<p className="text-[var(--accent-silver)]">
											{activeDraft.architectureNotes}
										</p>
									</div>
									<div className="pt-4 border-t border-[var(--border-clover)]/65">
										<h3 className="text-xs font-semibold text-[var(--accent-gold)] mb-2">
											3. Verified Protobuf &amp; Service Contracts
										</h3>
										<pre className="p-3.5 rounded-lg bg-[var(--surface-control)] border border-[var(--border-clover)] font-mono text-[11px] leading-5 text-[var(--accent-silver)] whitespace-pre-wrap break-words">
											{activeDraft.contractSection}
										</pre>
									</div>
									<div className="pt-4 border-t border-[var(--border-clover)]/65">
										<h3 className="text-xs font-semibold text-[var(--accent-gold)] mb-1.5">
											4. Rollout &amp; Verification Plan
										</h3>
										<pre className="font-sans text-xs text-[var(--accent-silver)] whitespace-pre-wrap leading-relaxed">
											{activeDraft.rolloutPlan}
										</pre>
									</div>
								</div>
							)}

							{editorTab === "proto" && inspectedProto && inspectedProtoAst && (
								<div className="p-5 space-y-4">
									<div className="flex flex-wrap items-center justify-between gap-2">
										<div className="flex flex-wrap items-center gap-1.5">
											{state.schemas.map((s) => (
												<button
													key={s.id}
													type="button"
													onClick={() => setInspectedProtoId(s.id)}
													className={`px-2.5 py-1 text-[11px] font-mono rounded-md border transition-colors cursor-pointer ${
														inspectedProto.id === s.id
															? "bg-[var(--surface-active)] text-[var(--accent-gold)] border-[var(--accent-gold-rich)]/60"
															: "bg-[var(--surface-control)] text-[var(--accent-silver-muted)] border-[var(--border-clover)] hover:text-[var(--accent-silver)]"
													}`}
												>
													{s.filename}
												</button>
											))}
										</div>
									</div>

									<div className="text-xs text-[var(--accent-silver-muted)] flex flex-wrap items-center gap-x-2 gap-y-1 font-mono">
										<FileCode2
											className="w-3.5 h-3.5 text-[var(--accent-gold)]"
											aria-hidden="true"
										/>
										<span className="text-[var(--accent-silver)]">
											{inspectedProto.filePath}
										</span>
										<span aria-hidden="true">·</span>
										<span>{inspectedProto.ownerTeam}</span>
									</div>

									<div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
										<div className="p-3 rounded-lg bg-[var(--surface-control)] border border-[var(--border-clover)] min-w-0">
											<p className="text-[11px] font-medium text-[var(--accent-gold)] mb-2">
												Parsed RPC Methods ({inspectedProtoAst.rpcs.length})
											</p>
											<ul className="space-y-2">
												{inspectedProtoAst.rpcs.map((rpc) => (
													<li
														key={rpc.name}
														className="text-[11px] font-mono break-words leading-snug"
													>
														<span className="block text-[var(--accent-gold)] font-medium">
															{rpc.name}
														</span>
														<span className="block text-[10px] text-[var(--accent-silver-muted)] mt-0.5">
															{rpc.requestType} →{" "}
															{rpc.serverStreaming ? "stream " : ""}
															{rpc.responseType}
														</span>
													</li>
												))}
											</ul>
										</div>

										<div className="p-3 rounded-lg bg-[var(--surface-control)] border border-[var(--border-clover)] min-w-0">
											<p className="text-[11px] font-medium text-[var(--accent-gold)] mb-2">
												Message Schemas ({inspectedProtoAst.messages.length})
											</p>
											<ul className="space-y-2">
												{inspectedProtoAst.messages.map((msg) => (
													<li
														key={msg.name}
														className="text-[11px] font-mono break-words leading-snug"
													>
														<span className="block text-[var(--accent-silver)] font-medium">
															{msg.name}
														</span>
														<span className="block text-[10px] text-[var(--accent-silver-muted)] mt-0.5">
															{msg.fields.map((f) => f.name).join(", ")}
														</span>
													</li>
												))}
											</ul>
										</div>
									</div>

									<pre className="p-3.5 rounded-lg bg-[var(--surface-control)] border border-[var(--border-clover)] text-[11px] font-mono leading-5 text-[var(--accent-silver)] overflow-x-auto">
										{inspectedProto.source}
									</pre>
								</div>
							)}
						</>
					) : (
						<div className="p-8 text-center text-xs text-[var(--accent-silver-muted)]">
							Select or create an engineering design doc to begin drafting.
						</div>
					)}
				</section>

				{/* Right Column: Live Interface Alignment Verifier & Team Review Workflow */}
				<aside
					aria-label="Interface alignment verifier and team review"
					className="xl:col-span-4 space-y-6"
				>
					{/* Alignment & Contract Drift Card */}
					{activeDraft && activeAlignment && (
						<section className="bg-[var(--surface-clover-secondary)] border border-[var(--border-clover)] rounded-xl overflow-hidden">
							<div className="px-5 py-4 border-b border-[var(--border-clover)] bg-[var(--surface-clover-secondary)] flex items-center justify-between gap-2">
								<div>
									<h2 className="text-sm font-semibold text-[var(--accent-silver)]">
										Live Interface Alignment
									</h2>
									<p className="text-[11px] text-[var(--accent-silver-muted)] mt-0.5">
										Verified against {activeDraft.schemaIds.length} proto(s) and{" "}
										{activeDraft.serviceIds.length} service(s)
									</p>
								</div>
								<span
									className={`text-lg font-mono font-semibold tabular-nums ${
										activeAlignment.alignmentPct >= 85
											? "text-[var(--accent-gold)]"
											: "text-[var(--accent-copper)]"
									}`}
								>
									{activeAlignment.alignmentPct}%
								</span>
							</div>

							<div className="p-5 space-y-4">
								{/* Alignment Progress Bar */}
								<div className="h-2 w-full rounded-full bg-[var(--surface-clover-elevated)] overflow-hidden">
									<div
										className={`h-full rounded-full transition-[width] duration-200 ${
											activeAlignment.alignmentPct >= 85
												? "bg-[var(--accent-gold)]"
												: "bg-[var(--accent-copper)]"
										}`}
										style={{
											width: `${Math.max(4, activeAlignment.alignmentPct)}%`,
										}}
									/>
								</div>

								{/* Drift Diagnostics */}
								{activeAlignment.diagnostics.length > 0 ? (
									<div className="space-y-2.5">
										{activeAlignment.diagnostics.map((diag) => (
											<div
												key={diag.id}
												role="alert"
												className="p-3 rounded-lg bg-[var(--surface-critical)] border border-[var(--accent-copper)]/60 text-xs space-y-1"
											>
												<div className="flex items-center gap-1.5 font-medium text-[var(--accent-copper)]">
													<AlertTriangle
														className="w-3.5 h-3.5 shrink-0"
														aria-hidden="true"
													/>
													<span>Contract Drift · {diag.token}</span>
												</div>
												<p className="text-[var(--accent-silver)] leading-relaxed">
													{diag.message}
												</p>
												<p className="text-[11px] text-[var(--accent-silver-muted)]">
													Fix: {diag.suggestion}
												</p>
											</div>
										))}

										<button
											type="button"
											disabled={syncInterfacesMutation.isPending}
											onClick={() =>
												syncInterfacesMutation.mutate({
													docId: activeDraft.id,
													overview: activeDraft.overview,
													architectureNotes: activeDraft.architectureNotes,
													rolloutPlan: activeDraft.rolloutPlan,
												})
											}
											className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold rounded-lg bg-[var(--accent-copper)] text-[var(--cta-ink)] hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-50"
										>
											<Code2 className="w-3.5 h-3.5" aria-hidden="true" />
											<span>Auto-Sync Contracts into Draft</span>
										</button>
									</div>
								) : (
									<div className="p-3 rounded-lg bg-[var(--surface-clover-secondary)] border border-[var(--accent-gold-rich)]/45 text-xs flex items-center gap-2 text-[var(--accent-gold)]">
										<CheckCircle2
											className="w-4 h-4 shrink-0"
											aria-hidden="true"
										/>
										<span>
											Zero contract drift — all bound RPCs and service routes
											align cleanly.
										</span>
									</div>
								)}

								{/* Missing Symbols Quick-Insert */}
								{activeAlignment.missingSymbols.length > 0 && (
									<div className="pt-3 border-t border-[var(--border-clover)]/65 space-y-2">
										<p className="text-xs font-medium text-[var(--accent-copper)]">
											Missing Protobuf Symbols (click to insert)
										</p>
										<div className="flex flex-wrap gap-1.5">
											{activeAlignment.missingSymbols.map((sym) => (
												<button
													key={sym}
													type="button"
													onClick={() => handleInsertSymbolIntoContract(sym)}
													className="px-2 py-1 text-[11px] font-mono rounded border border-[var(--accent-copper)]/50 bg-[var(--surface-critical)] text-[var(--accent-copper)] hover:border-[var(--accent-gold)] hover:text-[var(--accent-gold)] cursor-pointer"
												>
													+ {sym}
												</button>
											))}
										</div>
									</div>
								)}

								{/* Review Readiness Gates */}
								<div className="pt-3 border-t border-[var(--border-clover)]/65 space-y-2.5">
									<p className="text-xs font-medium text-[var(--accent-silver)]">
										Review Readiness Checklist
									</p>
									<ul className="space-y-2">
										{activeAlignment.reviewChecks.map((check) => (
											<li
												key={check.id}
												className="flex items-start gap-2 text-xs"
											>
												{check.passed ? (
													<Check
														className="w-3.5 h-3.5 text-[var(--accent-gold)] mt-0.5 shrink-0"
														aria-hidden="true"
													/>
												) : (
													<AlertTriangle
														className="w-3.5 h-3.5 text-[var(--accent-copper)] mt-0.5 shrink-0"
														aria-hidden="true"
													/>
												)}
												<div className="min-w-0">
													<p
														className={
															check.passed
																? "text-[var(--accent-silver)]"
																: "text-[var(--accent-copper)] font-medium"
														}
													>
														{check.label}
													</p>
													<p className="text-[11px] text-[var(--accent-silver-muted)]">
														{check.detail}
													</p>
												</div>
											</li>
										))}
									</ul>
								</div>

								{/* One-Click Peer Sign-Off */}
								<div className="pt-3 border-t border-[var(--border-clover)]/65 flex items-center justify-between gap-2">
									<span className="text-[11px] text-[var(--accent-silver-muted)]">
										Reviewers: {activeDraft.reviewers.join(", ")}
									</span>
									<button
										type="button"
										disabled={
											updateDocMutation.isPending ||
											activeDraft.status === "approved"
										}
										onClick={() =>
											updateDocMutation.mutate({
												docId: activeDraft.id,
												patch: { status: "approved" },
											})
										}
										className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[var(--cta-bg)] text-[var(--cta-ink)] hover:bg-[var(--cta-hover)] transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-45"
									>
										<ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
										<span>
											{activeDraft.status === "approved"
												? "Approved"
												: "Approve RFC"}
										</span>
									</button>
								</div>
							</div>
						</section>
					)}

					{/* Team Review Discussion Thread */}
					{activeDraft && (
						<section className="bg-[var(--surface-clover-secondary)] border border-[var(--border-clover)] rounded-xl overflow-hidden">
							<div className="px-5 py-4 border-b border-[var(--border-clover)] bg-[var(--surface-clover-secondary)] flex items-center justify-between gap-2">
								<div className="flex items-center gap-2">
									<MessageSquare
										className="w-4 h-4 text-[var(--accent-gold)]"
										aria-hidden="true"
									/>
									<h2 className="text-sm font-semibold text-[var(--accent-silver)]">
										Team Review Thread ({activeDraft.comments.length})
									</h2>
								</div>
								<span className="text-[11px] font-mono tabular-nums text-[var(--accent-silver-muted)]">
									{activeDraft.comments.filter((c) => !c.resolved).length} open
								</span>
							</div>

							<div className="divide-y divide-[var(--border-clover)]">
								{activeDraft.comments.length === 0 ? (
									<div className="p-5 text-xs text-[var(--accent-silver-muted)]">
										No review comments yet. Tag a protobuf symbol below to start
										an interface review.
									</div>
								) : (
									activeDraft.comments.map((cmt) => (
										<div key={cmt.id} className="p-4 space-y-2">
											<div className="flex items-start justify-between gap-2 text-[11px]">
												<div className="min-w-0">
													<span className="font-medium text-[var(--accent-silver)]">
														{cmt.author}
													</span>{" "}
													<span className="text-[var(--accent-silver-muted)]">
														· {cmt.role} · {cmt.category}
													</span>
												</div>
												<button
													type="button"
													onClick={() =>
														toggleCommentResolvedMutation.mutate({
															docId: activeDraft.id,
															commentId: cmt.id,
															resolved: !cmt.resolved,
														})
													}
													className={`text-[11px] font-medium hover:underline cursor-pointer whitespace-nowrap shrink-0 ${
														cmt.resolved
															? "text-[var(--accent-gold)]"
															: "text-[var(--accent-copper)]"
													}`}
												>
													{cmt.resolved ? "Resolved" : "Resolve"}
												</button>
											</div>

											{cmt.linkedSymbol && (
												<p className="text-[11px] font-mono text-[var(--accent-gold)]">
													Contract ref: {cmt.linkedSymbol}
												</p>
											)}

											<p className="text-xs text-[var(--accent-silver)] leading-relaxed">
												{cmt.body}
											</p>
										</div>
									))
								)}
							</div>

							{/* Add Comment Form */}
							<form
								onSubmit={(e) => {
									e.preventDefault();
									if (commentBody.trim().length < 3) {
										onToast?.({
											message: "Enter at least 3 characters for your comment.",
											tone: "copper",
										});
										return;
									}
									addCommentMutation.mutate(activeDraft.id);
								}}
								className="p-4 border-t border-[var(--border-clover)] bg-[var(--surface-clover-secondary)] space-y-3"
							>
								<div className="grid grid-cols-2 gap-2">
									<div>
										<label htmlFor="review-author" className="sr-only">
											Reviewer name
										</label>
										<input
											id="review-author"
											type="text"
											value={commentAuthor}
											onChange={(e) => setCommentAuthor(e.target.value)}
											placeholder="Reviewer name"
											className="w-full h-8 px-2.5 text-xs rounded-lg bg-[var(--surface-control)] border border-[var(--border-clover)] text-[var(--accent-silver)] focus:outline-none focus:border-[var(--accent-gold)]"
										/>
									</div>
									<div>
										<label htmlFor="review-role" className="sr-only">
											Reviewer role
										</label>
										<input
											id="review-role"
											type="text"
											value={commentRole}
											onChange={(e) => setCommentRole(e.target.value)}
											placeholder="Role"
											className="w-full h-8 px-2.5 text-xs rounded-lg bg-[var(--surface-control)] border border-[var(--border-clover)] text-[var(--accent-silver)] focus:outline-none focus:border-[var(--accent-gold)]"
										/>
									</div>
								</div>

								<div className="grid grid-cols-2 gap-2">
									<div>
										<label htmlFor="review-category" className="sr-only">
											Review comment category
										</label>
										<select
											id="review-category"
											value={commentCategory}
											onChange={(e) =>
												setCommentCategory(
													e.target.value as ReviewCommentCategory,
												)
											}
											className="w-full h-8 px-2.5 text-xs rounded-lg bg-[var(--surface-control)] border border-[var(--border-clover)] text-[var(--accent-silver)] focus:outline-none focus:border-[var(--accent-gold)]"
										>
											{COMMENT_CATEGORIES.map((cat) => (
												<option key={cat.id} value={cat.id}>
													{cat.label}
												</option>
											))}
										</select>
									</div>

									<div>
										<label htmlFor="review-linked-symbol" className="sr-only">
											Link protobuf symbol
										</label>
										<select
											id="review-linked-symbol"
											value={commentSymbol}
											onChange={(e) => setCommentSymbol(e.target.value)}
											className="w-full h-8 px-2.5 text-xs font-mono rounded-lg bg-[var(--surface-control)] border border-[var(--border-clover)] text-[var(--accent-silver)] focus:outline-none focus:border-[var(--accent-gold)]"
										>
											<option value="">Link Proto Symbol (optional)</option>
											{selectableSymbolsForComments.map((sym) => (
												<option key={sym} value={sym}>
													{sym}
												</option>
											))}
										</select>
									</div>
								</div>

								<div>
									<label htmlFor="review-comment-body" className="sr-only">
										Review comment
									</label>
									<textarea
										id="review-comment-body"
										rows={2}
										value={commentBody}
										onChange={(e) => setCommentBody(e.target.value)}
										placeholder="Add contract verification note or review feedback..."
										className="w-full p-2.5 text-xs rounded-lg bg-[var(--surface-control)] border border-[var(--border-clover)] text-[var(--accent-silver)] placeholder:text-[var(--accent-silver-muted)] focus:outline-none focus:border-[var(--accent-gold)]"
									/>
								</div>

								<button
									type="submit"
									disabled={addCommentMutation.isPending}
									className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-[var(--border-clover-strong)] bg-[var(--surface-clover-elevated)] text-[var(--accent-gold)] hover:bg-[var(--surface-clover-hover)] transition-colors cursor-pointer disabled:opacity-50"
								>
									<Send className="w-3.5 h-3.5" aria-hidden="true" />
									<span>Post Review Comment</span>
								</button>
							</form>
						</section>
					)}
				</aside>
			</div>
		</div>
	);
}
