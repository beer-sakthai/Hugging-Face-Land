import { useMemo, useState } from "react";
import { CheckCircle2, FileCode2, FileText, MessageSquare, Plus } from "lucide-react";
import {
	parseProtoSchema,
	PROTO_SCHEMA_FILES,
	verifyDocContractAccuracy,
} from "../lib/architectureEngine";
import type { EngineeringDesignDoc } from "../types";

interface DesignDocsViewProps {
	designDocs: EngineeringDesignDoc[];
	onCreateDoc: (payload: {
		title: string;
		templateId: string;
		schemaIds: string[];
		customContext: string;
	}) => Promise<{ ok: boolean; docId?: string; error?: string }>;
	onUpdateDocStatus: (
		docId: string,
		status: EngineeringDesignDoc["status"],
	) => Promise<void>;
	onAddComment: (
		docId: string,
		body: string,
	) => Promise<{ ok: boolean; error?: string }>;
}

function formatDocStatus(status: EngineeringDesignDoc["status"]): {
	label: string;
	className: string;
} {
	switch (status) {
		case "approved":
			return { label: "Approved", className: "text-emerald-700" };
		case "in-review":
			return { label: "In Review", className: "text-amber-700" };
		default:
			return { label: "Draft", className: "text-slate-600" };
	}
}

export function DesignDocsView({
	designDocs,
	onCreateDoc,
	onUpdateDocStatus,
	onAddComment,
}: DesignDocsViewProps) {
	const [activeProtoId, setActiveProtoId] = useState<string>(
		PROTO_SCHEMA_FILES[0].id,
	);
	const [selectedDocId, setSelectedDocId] = useState<string>(
		designDocs[0]?.id ?? "",
	);
	const [composerOpen, setComposerOpen] = useState(false);

	// New doc form state
	const [docTitle, setDocTitle] = useState("");
	const [templateId, setTemplateId] = useState("batch-migration");
	const [selectedSchemaIds, setSelectedSchemaIds] = useState<string[]>([
		"proto-batch-pipeline",
		"proto-patch-orchestrator",
	]);
	const [customContext, setCustomContext] = useState("");
	const [draftError, setDraftError] = useState<string | null>(null);
	const [draftSubmitting, setDraftSubmitting] = useState(false);

	// Review comment form state
	const [commentBody, setCommentBody] = useState("");
	const [commentError, setCommentError] = useState<string | null>(null);
	const [commentSubmitting, setCommentSubmitting] = useState(false);

	const activeProto =
		PROTO_SCHEMA_FILES.find((p) => p.id === activeProtoId) ??
		PROTO_SCHEMA_FILES[0];
	const parsedProto = useMemo(
		() => parseProtoSchema(activeProto.source),
		[activeProto.source],
	);

	const selectedDoc =
		designDocs.find((d) => d.id === selectedDocId) ?? designDocs[0] ?? null;

	const accuracyReport = useMemo(() => {
		if (!selectedDoc) {
			return { matchedSymbols: [], totalIndexedSymbols: 0, accuracyPct: 100 };
		}
		const fullText = `${selectedDoc.overview}\n${selectedDoc.architectureNotes}\n${selectedDoc.contractSection}\n${selectedDoc.rolloutPlan}`;
		return verifyDocContractAccuracy(fullText, selectedDoc.schemaIds);
	}, [selectedDoc]);

	const toggleSchemaSelection = (id: string) => {
		setSelectedSchemaIds((prev) =>
			prev.includes(id)
				? prev.length > 1
					? prev.filter((item) => item !== id)
					: prev
				: [...prev, id],
		);
	};

	const handleCreateDraft = async (e: React.FormEvent) => {
		e.preventDefault();
		setDraftError(null);
		if (docTitle.trim().length < 4) {
			setDraftError("Enter a design doc title of at least 4 characters.");
			return;
		}
		setDraftSubmitting(true);
		try {
			const res = await onCreateDoc({
				title: docTitle.trim(),
				templateId,
				schemaIds: selectedSchemaIds,
				customContext: customContext.trim(),
			});
			if (!res.ok) {
				setDraftError(res.error ?? "Failed to create grounded design doc.");
				return;
			}
			if (res.docId) {
				setSelectedDocId(res.docId);
			}
			setDocTitle("");
			setCustomContext("");
			setComposerOpen(false);
		} finally {
			setDraftSubmitting(false);
		}
	};

	const handlePostComment = async (e: React.FormEvent) => {
		e.preventDefault();
		if (!selectedDoc) return;
		setCommentError(null);
		if (commentBody.trim().length < 3) {
			setCommentError("Enter a review comment of at least 3 characters.");
			return;
		}
		setCommentSubmitting(true);
		try {
			const res = await onAddComment(selectedDoc.id, commentBody.trim());
			if (!res.ok) {
				setCommentError(res.error ?? "Could not post review comment.");
				return;
			}
			setCommentBody("");
		} finally {
			setCommentSubmitting(false);
		}
	};

	return (
		<div className="space-y-6">
			{/* Page header */}
			<div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
				<div>
					<h1 className="text-2xl font-bold tracking-tight text-slate-900">
						Schema-Grounded Engineering Design Docs
					</h1>
					<p className="mt-1 text-sm text-slate-600">
						Draft and review RFCs directly from live service definitions and
						protobuf schemas so interfaces stay accurate during team reviews.
					</p>
				</div>

				<button
					type="button"
					onClick={() => {
						setComposerOpen((prev) => !prev);
						setDraftError(null);
					}}
					className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap self-start sm:self-auto"
				>
					<Plus className="w-3.5 h-3.5" aria-hidden="true" />
					<span>{composerOpen ? "Close Draft Composer" : "New Grounded Draft"}</span>
				</button>
			</div>

			{/* Collapsible Grounded Draft Composer */}
			{composerOpen && (
				<section
					aria-label="Draft new protobuf-grounded design doc"
					className="bg-white border border-slate-200 rounded-xl p-5"
				>
					<h2 className="text-sm font-semibold text-slate-900">
						Generate Draft from Indexed Protobuf & Service Contracts
					</h2>
					<p className="text-xs text-slate-500 mt-0.5">
						Select the protobuf schemas to ground your RFC; exact RPC signatures
						and message field definitions will be pulled into the draft.
					</p>

					<form
						onSubmit={(e) => void handleCreateDraft(e)}
						noValidate
						className="mt-4 space-y-4"
					>
						<div className="grid grid-cols-1 md:grid-cols-12 gap-4">
							<div className="md:col-span-6">
								<label
									htmlFor="design-doc-title"
									className="block text-xs font-medium text-slate-700 mb-1"
								>
									Design Doc Title
								</label>
								<input
									id="design-doc-title"
									type="text"
									value={docTitle}
									onChange={(e) => setDocTitle(e.target.value)}
									placeholder="e.g. Multi-Region Batch Partition Lease RFC"
									className="w-full h-9 px-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
								/>
							</div>

							<div className="md:col-span-6">
								<label
									htmlFor="design-doc-template"
									className="block text-xs font-medium text-slate-700 mb-1"
								>
									RFC Structure Template
								</label>
								<select
									id="design-doc-template"
									value={templateId}
									onChange={(e) => setTemplateId(e.target.value)}
									className="w-full h-9 px-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
								>
									<option value="batch-migration">
										High-Concurrency Batch Pipeline RFC
									</option>
									<option value="accel-telemetry">
										Accelerator Telemetry & RTL Interface RFC
									</option>
									<option value="patch-rollout">
										Zero-Downtime Patch Rollout RFC
									</option>
								</select>
							</div>
						</div>

						<div>
							<p className="text-xs font-medium text-slate-700 mb-2">
								Ground Draft in Codebase Schemas
							</p>
							<div className="flex flex-wrap gap-4">
								{PROTO_SCHEMA_FILES.map((proto) => (
									<label
										key={proto.id}
										className="inline-flex items-center gap-2 text-xs text-slate-800 cursor-pointer select-none"
									>
										<input
											type="checkbox"
											checked={selectedSchemaIds.includes(proto.id)}
											onChange={() => toggleSchemaSelection(proto.id)}
											className="w-4 h-4 rounded border-slate-300 text-slate-900 focus:ring-blue-600"
										/>
										<span className="font-mono">{proto.filename}</span>
										<span className="text-slate-400">({proto.serviceName})</span>
									</label>
								))}
							</div>
						</div>

						<div>
							<label
								htmlFor="design-doc-context"
								className="block text-xs font-medium text-slate-700 mb-1"
							>
								Additional Engineering Context (optional)
							</label>
							<input
								id="design-doc-context"
								type="text"
								value={customContext}
								onChange={(e) => setCustomContext(e.target.value)}
								placeholder="e.g. Target 15m SLA across 32 partitions with zero dropped checkpoints"
								className="w-full h-9 px-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
							/>
						</div>

						{draftError && (
							<p role="alert" className="text-xs font-medium text-red-700">
								{draftError}
							</p>
						)}

						<div className="flex items-center gap-2">
							<button
								type="submit"
								disabled={draftSubmitting}
								className="px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
							>
								Generate Grounded Draft
							</button>
							<button
								type="button"
								onClick={() => setComposerOpen(false)}
								className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
							>
								Cancel
							</button>
						</div>
					</form>
				</section>
			)}

			{/* Main 2-column workspace: Indexed Protobufs + Saved Docs | Doc Reader & Review */}
			<div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
				{/* Left column: Indexed Protobuf Inspector + Doc List */}
				<div className="xl:col-span-5 space-y-6">
					<section
						aria-label="Indexed protobuf schemas"
						className="bg-white border border-slate-200 rounded-xl overflow-hidden"
					>
						<div className="px-5 py-3.5 border-b border-slate-200">
							<div className="flex items-center gap-2">
								<FileCode2
									className="w-4 h-4 text-slate-400"
									aria-hidden="true"
								/>
								<h2 className="text-sm font-semibold text-slate-900">
									Indexed Protobuf & Service Definitions
								</h2>
							</div>
							<div className="mt-3 flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
								{PROTO_SCHEMA_FILES.map((proto) => {
									const active = proto.id === activeProto.id;
									return (
										<button
											key={proto.id}
											type="button"
											onClick={() => setActiveProtoId(proto.id)}
											className={`px-2.5 py-1 text-xs font-mono rounded-md transition-colors cursor-pointer whitespace-nowrap ${
												active
													? "bg-white text-slate-900 shadow-xs font-medium"
													: "text-slate-600 hover:text-slate-900"
											}`}
										>
											{proto.filename}
										</button>
									);
								})}
							</div>
						</div>

						<div className="px-5 py-2.5 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center gap-2 text-xs text-slate-600 tabular-nums">
							<span className="font-mono text-slate-800">
								{activeProto.serviceName}
							</span>
							<span aria-hidden="true">·</span>
							<span>{parsedProto.rpcs.length} RPCs</span>
							<span aria-hidden="true">·</span>
							<span>{parsedProto.messages.length} Messages</span>
							<span aria-hidden="true">·</span>
							<span>{activeProto.ownerTeam}</span>
						</div>

						<div className="p-4 max-h-72 overflow-auto bg-white">
							<pre className="text-xs font-mono leading-5 text-slate-800 whitespace-pre">
								{activeProto.source}
							</pre>
						</div>
					</section>

					{/* Saved Design Docs list */}
					<section
						aria-label="Engineering design documents list"
						className="bg-white border border-slate-200 rounded-xl overflow-hidden"
					>
						<div className="px-5 py-3.5 border-b border-slate-200">
							<h2 className="text-sm font-semibold text-slate-900">
								Design Documents ({designDocs.length})
							</h2>
						</div>
						<ul className="divide-y divide-slate-100">
							{designDocs.map((doc) => {
								const isSelected = doc.id === selectedDoc?.id;
								const statusMeta = formatDocStatus(doc.status);
								return (
									<li key={doc.id}>
										<button
											type="button"
											onClick={() => setSelectedDocId(doc.id)}
											className={`w-full text-left px-5 py-3.5 transition-colors cursor-pointer ${
												isSelected ? "bg-blue-50/60" : "hover:bg-slate-50/70"
											}`}
										>
											<div className="flex items-start justify-between gap-3">
												<div className="min-w-0">
													<p className="text-sm font-medium text-slate-900 truncate">
														{doc.title}
													</p>
													<p className="mt-0.5 text-xs text-slate-500">
														{doc.author} · {doc.schemaIds.length} schemas ·{" "}
														{doc.comments.length} comments
													</p>
												</div>
												<span
													className={`text-xs font-medium whitespace-nowrap shrink-0 ${statusMeta.className}`}
												>
													{statusMeta.label}
												</span>
											</div>
										</button>
									</li>
								);
							})}
						</ul>
					</section>
				</div>

				{/* Right column: Selected Grounded Design Doc Reader & Team Review */}
				<section
					aria-label="Selected engineering design document"
					className="xl:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden"
				>
					{selectedDoc ? (
						<>
							<div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
								<div>
									<div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
										<FileText
											className="w-3.5 h-3.5 text-slate-400"
											aria-hidden="true"
										/>
										<span>Author: {selectedDoc.author}</span>
										<span aria-hidden="true">·</span>
										<span
											className={`font-medium ${formatDocStatus(selectedDoc.status).className}`}
										>
											{formatDocStatus(selectedDoc.status).label}
										</span>
									</div>
									<h2 className="mt-1.5 text-lg font-bold text-slate-900">
										{selectedDoc.title}
									</h2>
								</div>

								<div className="flex flex-wrap items-center gap-2 shrink-0">
									{selectedDoc.status === "draft" && (
										<button
											type="button"
											onClick={() =>
												void onUpdateDocStatus(selectedDoc.id, "in-review")
											}
											className="px-3.5 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer whitespace-nowrap"
										>
											Send for Team Review
										</button>
									)}
									{selectedDoc.status === "in-review" && (
										<button
											type="button"
											onClick={() =>
												void onUpdateDocStatus(selectedDoc.id, "approved")
											}
											className="px-3.5 py-1.5 text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer whitespace-nowrap"
										>
											Approve RFC
										</button>
									)}
									{selectedDoc.status !== "draft" && (
										<button
											type="button"
											onClick={() =>
												void onUpdateDocStatus(selectedDoc.id, "draft")
											}
											className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer whitespace-nowrap"
										>
											Reopen Draft
										</button>
									)}
								</div>
							</div>

							{/* Live Schema Interface Accuracy Strip */}
							<div className="px-6 py-3 border-b border-slate-200 bg-emerald-50/60 flex flex-wrap items-center justify-between gap-2 text-xs">
								<div className="flex items-center gap-2 text-emerald-900 font-medium">
									<CheckCircle2
										className="w-4 h-4 text-emerald-700 shrink-0"
										aria-hidden="true"
									/>
									<span className="tabular-nums">
										{accuracyReport.accuracyPct}% Interface Accuracy —{" "}
										{accuracyReport.matchedSymbols.length}/
										{accuracyReport.totalIndexedSymbols} protobuf RPCs & message
										contracts verified
									</span>
								</div>
								<span className="font-mono text-emerald-800">
									{selectedDoc.schemaIds
										.map(
											(id) =>
												PROTO_SCHEMA_FILES.find((p) => p.id === id)?.filename,
										)
										.filter(Boolean)
										.join(" · ")}
								</span>
							</div>

							{/* Doc Body */}
							<div className="p-6 space-y-5 text-sm text-slate-700">
								<div>
									<h3 className="text-xs font-semibold text-slate-900 mb-1.5">
										1. Problem & Objective
									</h3>
									<p className="leading-relaxed">{selectedDoc.overview}</p>
								</div>

								<div>
									<h3 className="text-xs font-semibold text-slate-900 mb-1.5">
										2. Architecture & Execution Invariants
									</h3>
									<p className="leading-relaxed">
										{selectedDoc.architectureNotes}
									</p>
								</div>

								<div>
									<h3 className="text-xs font-semibold text-slate-900 mb-2">
										3. Grounded Service & Protobuf Contracts
									</h3>
									<pre className="p-4 rounded-lg bg-slate-50 border border-slate-200 text-xs font-mono leading-5 text-slate-800 overflow-x-auto whitespace-pre-wrap">
										{selectedDoc.contractSection}
									</pre>
								</div>

								<div>
									<h3 className="text-xs font-semibold text-slate-900 mb-1.5">
										4. Incremental Rollout Plan
									</h3>
									<pre className="font-sans text-sm leading-relaxed text-slate-700 whitespace-pre-wrap">
										{selectedDoc.rolloutPlan}
									</pre>
								</div>

								{/* Team Review Comments */}
								<div className="pt-5 border-t border-slate-200">
									<div className="flex items-center gap-2 mb-3">
										<MessageSquare
											className="w-4 h-4 text-slate-400"
											aria-hidden="true"
										/>
										<h3 className="text-xs font-semibold text-slate-900">
											Team Review Comments ({selectedDoc.comments.length})
										</h3>
									</div>

									{selectedDoc.comments.length === 0 ? (
										<p className="text-xs text-slate-500 mb-4">
											No review notes yet. Add a sign-off note or interface
											question below.
										</p>
									) : (
										<ul className="space-y-3 mb-4">
											{selectedDoc.comments.map((cmt) => (
												<li
													key={cmt.id}
													className="p-3.5 rounded-lg bg-slate-50 border border-slate-200/80 text-xs"
												>
													<div className="flex items-center gap-2 text-slate-500">
														<span className="font-semibold text-slate-900">
															{cmt.author}
														</span>
														<span aria-hidden="true">·</span>
														<span>{cmt.role}</span>
													</div>
													<p className="mt-1 text-slate-700 leading-relaxed">
														{cmt.body}
													</p>
												</li>
											))}
										</ul>
									)}

									<form
										onSubmit={(e) => void handlePostComment(e)}
										noValidate
										className="space-y-2"
									>
										<label
											htmlFor="doc-review-comment"
											className="block text-xs font-medium text-slate-700"
										>
											Add Review Comment
										</label>
										<div className="flex flex-col sm:flex-row gap-2">
											<input
												id="doc-review-comment"
												type="text"
												value={commentBody}
												onChange={(e) => setCommentBody(e.target.value)}
												placeholder="e.g. Verified SubmitPartitionBatch lease fields — LGTM"
												className="flex-1 h-9 px-3 text-xs bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
											/>
											<button
												type="submit"
												disabled={commentSubmitting}
												className="px-4 h-9 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
											>
												Post Comment
											</button>
										</div>
										{commentError && (
											<p
												role="alert"
												className="text-xs font-medium text-red-700"
											>
												{commentError}
											</p>
										)}
									</form>
								</div>
							</div>
						</>
					) : (
						<div className="p-10 text-center text-sm text-slate-500">
							Select or generate a design document to inspect grounded contracts.
						</div>
					)}
				</section>
			</div>
		</div>
	);
}
