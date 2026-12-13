import { useState, type ChangeEvent } from "react";
import {
	Loader2,
	Paperclip,
	Plus,
	Search,
	Sparkles,
	Trash2,
	X,
} from "lucide-react";
import {
	ALLOWED_SEARCH_MEDIA_MIME_TYPES,
	DEFAULT_SEMANTIC_CORPUS,
	MAX_SEARCH_MEDIA_BYTES,
	type RankedSemanticMatch,
	type SemanticCorpusItem,
} from "../../lib/aiSuiteEngine";

interface SemanticSearchResponse {
	model: string;
	dimensions: number;
	multimodalQuery: boolean;
	matches: RankedSemanticMatch[];
	generatedAt: string;
}

function readAsBase64(file: File): Promise<string> {
	return new Promise((resolve, reject) => {
		const reader = new FileReader();
		reader.onload = () => {
			const res = typeof reader.result === "string" ? reader.result : "";
			const idx = res.indexOf(",");
			resolve(idx >= 0 ? res.slice(idx + 1) : res);
		};
		reader.onerror = () => reject(new Error("Could not read media file."));
		reader.readAsDataURL(file);
	});
}

export function SemanticSearchPanel({
	onToast,
}: {
	onToast?: (msg: string) => void;
}) {
	const [queryText, setQueryText] = useState(
		"How do I fine-tune a 7B model on a single 24GB GPU without running out of VRAM?",
	);
	const [mediaAttachment, setMediaAttachment] = useState<{
		name: string;
		mimeType: string;
		base64Data: string;
	} | null>(null);
	const [corpus, setCorpus] = useState<SemanticCorpusItem[]>(
		DEFAULT_SEMANTIC_CORPUS,
	);
	const [newTitle, setNewTitle] = useState("");
	const [newText, setNewText] = useState("");
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [result, setResult] = useState<SemanticSearchResponse | null>(null);

	const handleAttachMedia = async (e: ChangeEvent<HTMLInputElement>) => {
		const file = e.target.files?.[0];
		if (!file) return;
		setError(null);
		const mime = file.type.toLowerCase();
		if (!ALLOWED_SEARCH_MEDIA_MIME_TYPES.has(mime)) {
			setError(
				"Unsupported attachment. Attach PNG, JPEG, WebP images or MP3, WAV, OGG, WebM audio.",
			);
			return;
		}
		if (file.size > MAX_SEARCH_MEDIA_BYTES) {
			setError("Media attachment exceeds the 8 MB limit.");
			return;
		}
		try {
			const base64Data = await readAsBase64(file);
			setMediaAttachment({
				name: file.name,
				mimeType: mime,
				base64Data,
			});
		} catch (err) {
			setError(err instanceof Error ? err.message : "Could not read file.");
		}
	};

	const handleAddCorpusItem = () => {
		if (newTitle.trim().length < 2 || newText.trim().length < 4) {
			setError("Enter both a title and description to add a corpus entry.");
			return;
		}
		setError(null);
		setCorpus((prev) => [
			{
				id: `custom-${Date.now()}`,
				title: newTitle.trim(),
				category: "Custom Entry",
				text: newText.trim(),
			},
			...prev,
		]);
		setNewTitle("");
		setNewText("");
	};

	const handleSearch = async () => {
		if (!queryText.trim() && !mediaAttachment) {
			setError("Enter a search query or attach an image/audio file.");
			return;
		}
		if (corpus.length === 0) {
			setError("Add at least one candidate item to search against.");
			return;
		}
		setLoading(true);
		setError(null);
		try {
			const res = await fetch("/api/ai-suite/semantic-search", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					queryText: queryText.trim(),
					media: mediaAttachment
						? {
								mimeType: mediaAttachment.mimeType,
								base64Data: mediaAttachment.base64Data,
							}
						: undefined,
					items: corpus,
				}),
			});
			const data = (await res.json()) as SemanticSearchResponse & {
				error?: string;
			};
			if (!res.ok) {
				throw new Error(data.error || `Semantic search failed (${res.status}).`);
			}
			setResult(data);
			onToast?.(
				`Ranked ${data.matches.length} items using ${data.model} (${data.dimensions}d vectors).`,
			);
		} catch (err) {
			setError(
				err instanceof Error ? err.message : "Failed to run semantic search.",
			);
		} finally {
			setLoading(false);
		}
	};

	return (
		<div className="space-y-6" data-testid="semantic-search-panel">
			<div className="rounded-xl border border-neutral-800 bg-neutral-950/90 p-5 space-y-4">
				<div>
					<h2 className="text-base font-semibold text-neutral-100 flex items-center gap-2">
						<Search className="w-4 h-4 text-[var(--accent-gold)]" aria-hidden="true" />
						<span>Smart Search &amp; Match</span>
					</h2>
					<p className="text-xs text-neutral-400 mt-1">
						Compute dense semantic &amp; multimodal embeddings with{" "}
						<span className="font-mono text-neutral-200">gemini-embedding-2</span>{" "}
						over text, images, or audio and rank candidates by cosine similarity.
					</p>
				</div>

				<div className="space-y-3">
					<label
						htmlFor="semantic-query-input"
						className="block text-xs font-medium text-neutral-300"
					>
						Search query (text + optional image or audio clip)
					</label>
					<div className="flex flex-col sm:flex-row gap-2.5">
						<input
							id="semantic-query-input"
							type="text"
							value={queryText}
							onChange={(e) => setQueryText(e.target.value)}
							placeholder="Describe what you are looking for semantically..."
							className="flex-1 rounded-lg border border-neutral-700 bg-neutral-900 px-3.5 py-2.5 text-sm text-neutral-100 placeholder:text-neutral-500 focus:outline-none focus:border-[var(--accent-gold)]"
						/>
						<label className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg border border-neutral-700 bg-neutral-900 text-xs font-medium text-neutral-200 hover:bg-neutral-800 cursor-pointer shrink-0">
							<Paperclip className="w-3.5 h-3.5" aria-hidden="true" />
							<span>Attach Image/Audio</span>
							<input
								type="file"
								accept="image/png,image/jpeg,image/webp,audio/mpeg,audio/wav,audio/ogg,audio/webm,audio/mp4"
								onChange={(e) => void handleAttachMedia(e)}
								className="sr-only"
							/>
						</label>
						<button
							type="button"
							disabled={loading}
							onClick={() => void handleSearch()}
							className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[var(--accent-gold)] text-neutral-950 font-semibold text-sm hover:opacity-90 disabled:opacity-60 cursor-pointer shrink-0"
						>
							{loading ? (
								<>
									<Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
									<span>Matching...</span>
								</>
							) : (
								<>
									<Sparkles className="w-4 h-4" aria-hidden="true" />
									<span>Rank Matches</span>
								</>
							)}
						</button>
					</div>

					{mediaAttachment && (
						<div className="inline-flex items-center gap-2 rounded-md border border-neutral-700 bg-neutral-900 px-3 py-1.5 text-xs text-neutral-200">
							<span>
								Attached: <strong>{mediaAttachment.name}</strong> (
								{mediaAttachment.mimeType})
							</span>
							<button
								type="button"
								aria-label="Remove attached media"
								onClick={() => setMediaAttachment(null)}
								className="text-neutral-400 hover:text-neutral-100 cursor-pointer"
							>
								<X className="w-3.5 h-3.5" />
							</button>
						</div>
					)}
				</div>

				{error && (
					<div
						role="alert"
						className="rounded-lg border border-red-500/40 bg-red-950/40 px-4 py-3 text-xs text-red-200"
					>
						{error}
					</div>
				)}
			</div>

			<div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
				{/* Ranked Results */}
				<div className="lg:col-span-7 rounded-xl border border-neutral-800 bg-neutral-950 p-4 space-y-3">
					<div className="flex items-center justify-between gap-2">
						<h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-300">
							Similarity Rankings
						</h3>
						{result && (
							<span className="font-mono text-[11px] text-neutral-400">
								{result.model} · {result.dimensions}d
							</span>
						)}
					</div>

					{!result ? (
						<p className="text-xs text-neutral-500 py-6 text-center">
							Click <strong>Rank Matches</strong> to embed your query and rank all{" "}
							{corpus.length} candidate entries by cosine similarity.
						</p>
					) : (
						<div className="space-y-2.5" data-testid="semantic-results-list">
							{result.matches.map((match) => (
								<div
									key={match.id}
									className="rounded-lg border border-neutral-800 bg-neutral-900/80 p-3.5 space-y-2"
								>
									<div className="flex items-start justify-between gap-3">
										<div className="min-w-0">
											<div className="flex items-center gap-2">
												<span className="font-mono text-xs text-[var(--accent-gold)]">
													#{match.rank}
												</span>
												<span className="text-sm font-semibold text-neutral-100 truncate">
													{match.title}
												</span>
											</div>
											<span className="text-[11px] text-neutral-400">
												{match.category}
											</span>
										</div>
										<span className="font-mono text-xs font-semibold text-[var(--accent-gold)] shrink-0">
											{match.scorePercent.toFixed(1)}%
										</span>
									</div>
									<div className="h-1.5 rounded-full bg-neutral-800 overflow-hidden">
										<div
											className="h-full bg-[var(--accent-gold)]"
											style={{
												width: `${Math.min(100, Math.max(2, match.scorePercent))}%`,
											}}
										/>
									</div>
									<p className="text-xs text-neutral-300 leading-relaxed">
										{match.text}
									</p>
								</div>
							))}
						</div>
					)}
				</div>

				{/* Editable Candidate Corpus */}
				<div className="lg:col-span-5 rounded-xl border border-neutral-800 bg-neutral-950 p-4 space-y-4">
					<h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-300">
						Candidate Corpus ({corpus.length})
					</h3>

					<div className="space-y-2 rounded-lg border border-neutral-800 bg-neutral-900/70 p-3">
						<input
							type="text"
							value={newTitle}
							onChange={(e) => setNewTitle(e.target.value)}
							placeholder="Add custom item title..."
							aria-label="New corpus item title"
							className="w-full rounded border border-neutral-700 bg-neutral-950 px-2.5 py-1.5 text-xs text-neutral-100"
						/>
						<textarea
							rows={2}
							value={newText}
							onChange={(e) => setNewText(e.target.value)}
							placeholder="Add custom item description..."
							aria-label="New corpus item description"
							className="w-full rounded border border-neutral-700 bg-neutral-950 px-2.5 py-1.5 text-xs text-neutral-100"
						/>
						<button
							type="button"
							onClick={handleAddCorpusItem}
							className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-neutral-700 bg-neutral-800 text-xs text-neutral-100 hover:bg-neutral-700 cursor-pointer"
						>
							<Plus className="w-3.5 h-3.5" aria-hidden="true" />
							<span>Add to Corpus</span>
						</button>
					</div>

					<div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
						{corpus.map((item) => (
							<div
								key={item.id}
								className="rounded-lg border border-neutral-800 bg-neutral-900/60 p-3 flex items-start justify-between gap-2"
							>
								<div className="min-w-0">
									<div className="text-xs font-semibold text-neutral-100 truncate">
										{item.title}
									</div>
									<p className="text-[11px] text-neutral-400 line-clamp-2 mt-0.5">
										{item.text}
									</p>
								</div>
								<button
									type="button"
									aria-label={`Remove ${item.title}`}
									onClick={() =>
										setCorpus((prev) => prev.filter((c) => c.id !== item.id))
									}
									className="p-1 text-neutral-500 hover:text-red-300 cursor-pointer shrink-0"
								>
									<Trash2 className="w-3.5 h-3.5" />
								</button>
							</div>
						))}
					</div>
				</div>
			</div>
		</div>
	);
}
