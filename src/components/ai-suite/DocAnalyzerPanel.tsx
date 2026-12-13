import { useState, type ChangeEvent } from "react";
import { FileSpreadsheet, FileText, Loader2, Sparkles, Upload } from "lucide-react";
import {
	MAX_DOC_FILE_BYTES,
	resolveSupportedDocMimeType,
} from "../../lib/aiSuiteEngine";

interface AnalyzeDocResponse {
	model: string;
	fileName: string;
	mimeType: string;
	byteLength: number;
	analysis: {
		summary: string;
		keyPoints: string[];
		extractedData: Array<{ field: string; value: string }>;
		answer: string;
		citations: string[];
	};
	generatedAt: string;
}

const QUESTION_PRESETS = [
	"Summarize the executive key points and extract all key dates, owners, and metrics.",
	"Identify any technical risks, blockers, compliance requirements, or open action items.",
	"Extract a structured table of figures, deliverables, and budgets mentioned in this file.",
];

function fileToBase64(file: File): Promise<string> {
	return new Promise((resolve, reject) => {
		const reader = new FileReader();
		reader.onload = () => {
			const res = typeof reader.result === "string" ? reader.result : "";
			const commaIdx = res.indexOf(",");
			resolve(commaIdx >= 0 ? res.slice(commaIdx + 1) : res);
		};
		reader.onerror = () => reject(new Error("Could not read selected file."));
		reader.readAsDataURL(file);
	});
}

export function DocAnalyzerPanel({
	onToast,
}: {
	onToast?: (msg: string) => void;
}) {
	const [selectedFile, setSelectedFile] = useState<{
		name: string;
		mimeType: string;
		size: number;
		base64Data: string;
	} | null>(null);
	const [question, setQuestion] = useState(QUESTION_PRESETS[0]);
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [result, setResult] = useState<AnalyzeDocResponse | null>(null);

	const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
		const file = e.target.files?.[0];
		if (!file) return;
		setError(null);
		setResult(null);

		const resolvedMime = resolveSupportedDocMimeType(file.name, file.type);
		if (!resolvedMime) {
			setSelectedFile(null);
			setError(
				"Unsupported file type. Please upload a .pdf, .docx, .xlsx, or .pptx document.",
			);
			return;
		}
		if (file.size > MAX_DOC_FILE_BYTES) {
			setSelectedFile(null);
			setError("File exceeds the 15 MB upload limit.");
			return;
		}

		try {
			const base64Data = await fileToBase64(file);
			setSelectedFile({
				name: file.name,
				mimeType: resolvedMime,
				size: file.size,
				base64Data,
			});
		} catch (err) {
			setError(err instanceof Error ? err.message : "Failed to read file.");
		}
	};

	const handleAnalyze = async () => {
		if (!selectedFile) {
			setError("Upload a .pdf, .docx, .xlsx, or .pptx file first.");
			return;
		}
		if (question.trim().length < 3) {
			setError("Enter a question or extraction prompt (at least 3 characters).");
			return;
		}
		setLoading(true);
		setError(null);
		try {
			const res = await fetch("/api/ai-suite/analyze-doc", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					fileName: selectedFile.name,
					mimeType: selectedFile.mimeType,
					base64Data: selectedFile.base64Data,
					question: question.trim(),
				}),
			});
			const data = (await res.json()) as AnalyzeDocResponse & {
				error?: string;
			};
			if (!res.ok) {
				throw new Error(data.error || `Document analysis failed (${res.status}).`);
			}
			setResult(data);
			onToast?.(`Analyzed ${data.fileName} with ${data.model}.`);
		} catch (err) {
			setError(
				err instanceof Error ? err.message : "Failed to analyze document.",
			);
		} finally {
			setLoading(false);
		}
	};

	return (
		<div className="space-y-6" data-testid="doc-analyzer-panel">
			<div className="rounded-xl border border-neutral-800 bg-neutral-950/90 p-5 space-y-4">
				<div>
					<h2 className="text-base font-semibold text-neutral-100 flex items-center gap-2">
						<FileSpreadsheet
							className="w-4 h-4 text-[var(--accent-gold)]"
							aria-hidden="true"
						/>
						<span>Analyze Docs &amp; Files</span>
					</h2>
					<p className="text-xs text-neutral-400 mt-1">
						Upload <span className="font-mono text-neutral-200">.pdf</span>,{" "}
						<span className="font-mono text-neutral-200">.docx</span>,{" "}
						<span className="font-mono text-neutral-200">.xlsx</span>, or{" "}
						<span className="font-mono text-neutral-200">.pptx</span> files to
						summarize key points, extract structured data, and answer grounded
						questions via{" "}
						<span className="font-mono text-neutral-200">gemini-4-hydrogen</span>.
					</p>
				</div>

				<div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
					<div className="lg:col-span-5">
						<label
							htmlFor="doc-upload-input"
							className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-neutral-700 bg-neutral-900/70 p-6 text-center hover:border-[var(--accent-gold)] transition-colors cursor-pointer"
						>
							<Upload className="w-5 h-5 text-[var(--accent-gold)]" aria-hidden="true" />
							<span className="text-xs font-medium text-neutral-100">
								{selectedFile
									? selectedFile.name
									: "Choose .pdf, .docx, .xlsx, or .pptx file"}
							</span>
							<span className="text-[11px] text-neutral-400">
								{selectedFile
									? `${(selectedFile.size / 1024).toFixed(1)} KB · Ready to analyze`
									: "Up to 15 MB · Processed server-side"}
							</span>
							<input
								id="doc-upload-input"
								type="file"
								accept=".pdf,.docx,.xlsx,.pptx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.openxmlformats-officedocument.presentationml.presentation"
								onChange={(e) => void handleFileChange(e)}
								className="sr-only"
							/>
						</label>
					</div>

					<div className="lg:col-span-7 space-y-3">
						<label
							htmlFor="doc-question-input"
							className="block text-xs font-medium text-neutral-300"
						>
							Question or structured extraction goal
						</label>
						<textarea
							id="doc-question-input"
							rows={3}
							value={question}
							onChange={(e) => setQuestion(e.target.value)}
							placeholder="Ask a question grounded in the uploaded document..."
							className="w-full rounded-lg border border-neutral-700 bg-neutral-900 px-3.5 py-2.5 text-sm text-neutral-100 placeholder:text-neutral-500 focus:outline-none focus:border-[var(--accent-gold)]"
						/>
						<div className="flex flex-wrap gap-2">
							{QUESTION_PRESETS.map((preset, idx) => (
								<button
									key={idx}
									type="button"
									onClick={() => setQuestion(preset)}
									className="px-3 py-1.5 rounded border border-neutral-800 bg-neutral-900 text-[12px] text-neutral-300 hover:border-neutral-600 hover:text-neutral-100 cursor-pointer"
								>
									Prompt {idx + 1}
								</button>
							))}
						</div>
						<button
							type="button"
							disabled={loading || !selectedFile}
							onClick={() => void handleAnalyze()}
							className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[var(--accent-gold)] text-neutral-950 font-semibold text-sm hover:opacity-90 disabled:opacity-50 cursor-pointer"
						>
							{loading ? (
								<>
									<Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
									<span>Analyzing Document...</span>
								</>
							) : (
								<>
									<Sparkles className="w-4 h-4" aria-hidden="true" />
									<span>Analyze File with Gemini</span>
								</>
							)}
						</button>
					</div>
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

			{result && (
				<div
					data-testid="doc-analysis-results"
					className="grid grid-cols-1 lg:grid-cols-12 gap-5"
				>
					<div className="lg:col-span-7 space-y-4">
						<div className="rounded-xl border border-neutral-800 bg-neutral-950 p-4 space-y-2">
							<h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-gold)] flex items-center gap-1.5">
								<FileText className="w-3.5 h-3.5" aria-hidden="true" />
								<span>Executive Summary ({result.fileName})</span>
							</h3>
							<p className="text-sm text-neutral-200 leading-relaxed">
								{result.analysis.summary}
							</p>
						</div>

						<div className="rounded-xl border border-neutral-800 bg-neutral-950 p-4 space-y-2">
							<h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-300">
								Grounded Answer
							</h3>
							<p className="text-sm text-neutral-200 leading-relaxed whitespace-pre-wrap">
								{result.analysis.answer}
							</p>
						</div>

						<div className="rounded-xl border border-neutral-800 bg-neutral-950 p-4 space-y-2">
							<h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-300">
								Key Points
							</h3>
							<ul className="space-y-1.5 text-xs text-neutral-300 list-disc pl-4">
								{result.analysis.keyPoints.map((pt, idx) => (
									<li key={idx}>{pt}</li>
								))}
							</ul>
						</div>
					</div>

					<div className="lg:col-span-5 space-y-4">
						<div className="rounded-xl border border-neutral-800 bg-neutral-950 p-4 space-y-3">
							<h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-300">
								Extracted Structured Data
							</h3>
							{result.analysis.extractedData.length === 0 ? (
								<p className="text-xs text-neutral-500">
									No tabular key-value fields extracted.
								</p>
							) : (
								<div className="divide-y divide-neutral-800">
									{result.analysis.extractedData.map((row, idx) => (
										<div
											key={idx}
											className="py-2 flex items-start justify-between gap-3 text-xs"
										>
											<span className="text-neutral-400 font-medium">
												{row.field}
											</span>
											<span className="text-neutral-100 text-right">
												{row.value}
											</span>
										</div>
									))}
								</div>
							)}
						</div>

						{result.analysis.citations.length > 0 && (
							<div className="rounded-xl border border-neutral-800 bg-neutral-950 p-4 space-y-2">
								<h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-300">
									Document References
								</h3>
								<ul className="space-y-1 text-xs text-neutral-400">
									{result.analysis.citations.map((cite, idx) => (
										<li key={idx} className="font-mono text-[11px]">
											• {cite}
										</li>
									))}
								</ul>
							</div>
						)}
					</div>
				</div>
			)}
		</div>
	);
}
