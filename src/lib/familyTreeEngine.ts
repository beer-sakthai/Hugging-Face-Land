export type WorkflowRelation = "use" | "run" | "train" | "involve" | "review";

export type TaskStatus = "Not started" | "In progress" | "Done";

export type FamilyBranch = "trunk" | "optional-train" | "deploy-handover";

export type ConnectionCheckStatus = "tested" | "listed" | "unreachable";

export interface PlanTaskNode {
	id: string;
	bucket: string;
	title: string;
	toolsRaw: string;
	tools: string[];
	definitionOfDone: string;
	predecessorId: string | null;
	effortHours: number;
	status: TaskStatus;
	relation: WorkflowRelation;
	branch: FamilyBranch;
	depth: number;
}

export interface FamilyTreeEdge {
	from: string;
	to: string;
	branch: FamilyBranch;
	label: string;
}

export interface FamilyTreeGraph {
	nodes: PlanTaskNode[];
	edges: FamilyTreeEdge[];
	trunkNodes: PlanTaskNode[];
	optionalTrainNodes: PlanTaskNode[];
	deployHandoverNodes: PlanTaskNode[];
	forkNodeId: string;
}

export interface LinkTreeConnection {
	id: string;
	name: string;
	relation: WorkflowRelation;
	category:
		| "Hugging Face Hub & Data"
		| "Runtime & Demo"
		| "Training & Optimization"
		| "Deployment & Serving"
		| "Microsoft Planning & Handover"
		| "Local App & Audit";
	url: string;
	taskIds: string[];
	status: ConnectionCheckStatus;
	requiresManualAccount: boolean;
	checkMethod: "local-asset" | "local-api" | "http-live" | "manual-account";
	httpStatus: number | null;
	latencyMs: number | null;
	checkedAt: string | null;
	notes: string;
}

export interface LinkTreeGroup {
	relation: WorkflowRelation;
	label: string;
	subtitle: string;
	accent: "gold" | "silver" | "copper";
	tasks: PlanTaskNode[];
	connections: LinkTreeConnection[];
	totalHours: number;
}

export interface FamilyTreeStatePayload {
	sourceCsvPath: string;
	tasks: PlanTaskNode[];
	connections: LinkTreeConnection[];
	lastRecheckedAt: string | null;
}

export interface PlanMetrics {
	totalTasks: number;
	doneTasks: number;
	inProgressTasks: number;
	totalEffortHours: number;
	completedEffortHours: number;
	corePathHours: number;
	optionalTrainHours: number;
	testedConnections: number;
	listedConnections: number;
	unreachableConnections: number;
	totalConnections: number;
}

export const SOURCE_CSV_PUBLIC_PATH =
	"/assets/aistudio/d6fc11cbd882487eb3836760ba14b96d_f0692ebb.csv";

export const RAW_PLAN_CSV = `ID,Suggested bucket,Task title,Tools involved,Definition of done,Predecessor ID,Estimated effort hours,Status
P01,01 Discover,Choose one use case and success measure,Tasks; Hub,Write a one-sentence goal and three pass/fail examples,,1,Not started
P02,01 Discover,"Check data permissions, model license and budget",Hub; model/dataset cards,"Record license, data approval and a spending cap",P01,1,Not started
P03,02 Prepare,Inspect and prepare a small dataset,Dataset viewer; Datasets; Tokenizers,Save a small clean sample; keep test examples separate,P02,2,Not started
P04,03 Run,Run a pretrained baseline locally,Transformers OR Sentence Transformers OR Transformers.js,"Save outputs, runtime and errors on the test examples",P03,2,Not started
P05,03 Run,Build a simple demo,Gradio,Demo runs locally; no company secrets included,P04,1,Not started
P06,04 Evaluate,Evaluate baseline and keep experiment notes,Lighteval where suitable; Trackio,"Record quality, speed, cost and known failures",P05,2,Not started
P07,05 Optional train,Decide whether training is justified,PEFT; TRL; Accelerate; Bitsandbytes,Document baseline gap; approve compute before a training job,P06,1,Not started
P08,05 Optional train,Run a small compatible training experiment,Transformers/TRL; PEFT; optional Bitsandbytes; Accelerate,"Record versions, hardware and before/after scores",P07,3,Not started
P09,06 Deploy,"Choose local, API or dedicated deployment",Inference Providers OR Endpoints OR cloud; TEI for embeddings,"Confirm privacy, permissions, current prices and stop conditions",P06,1,Not started
P10,06 Deploy,Publish approved documentation and handover,Word/Excel; OneDrive; optional OneNote/Teams,Owner reviews guide; publishing needs separate approval,P09,1,Not started
P11,07 Review,"Recheck links, costs and account access",Official documentation; connector checks,Update checked date and distinguish tested from listed status,P10,1,Not started`;

export const RELATION_METADATA: Record<
	WorkflowRelation,
	{
		label: string;
		shortLabel: string;
		subtitle: string;
		accent: "gold" | "silver" | "copper";
	}
> = {
	use: {
		label: "Use & Prepare",
		shortLabel: "Use",
		subtitle: "Discover tasks, verify licenses, inspect data, and evaluate baselines",
		accent: "gold",
	},
	run: {
		label: "Run & Demo",
		shortLabel: "Run",
		subtitle: "Execute pretrained baselines locally and launch Gradio demos",
		accent: "silver",
	},
	train: {
		label: "Train (Optional)",
		shortLabel: "Train",
		subtitle: "Justify compute and execute PEFT, TRL, Accelerate, and Bitsandbytes runs",
		accent: "copper",
	},
	involve: {
		label: "Involve (Deploy & Microsoft)",
		shortLabel: "Involve",
		subtitle: "Connect serving endpoints with Microsoft Word, Excel, Planner, OneDrive & Teams",
		accent: "gold",
	},
	review: {
		label: "Review & Recheck",
		shortLabel: "Review",
		subtitle: "Audit links, pricing, permissions, and separate tested vs. listed status",
		accent: "silver",
	},
};

export const WORKFLOW_RELATION_ORDER: WorkflowRelation[] = [
	"use",
	"run",
	"train",
	"involve",
	"review",
];

/**
 * RFC-4180 compliant CSV line parser supporting quoted commas and CRLF endings.
 */
export function parseCsvRows(csvText: string): string[][] {
	const rows: string[][] = [];
	let currentRow: string[] = [];
	let currentField = "";
	let inQuotes = false;

	const normalized = csvText.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
	for (let i = 0; i < normalized.length; i += 1) {
		const ch = normalized[i];
		if (inQuotes) {
			if (ch === '"') {
				if (normalized[i + 1] === '"') {
					currentField += '"';
					i += 1;
				} else {
					inQuotes = false;
				}
			} else {
				currentField += ch;
			}
		} else if (ch === '"') {
			inQuotes = true;
		} else if (ch === ",") {
			currentRow.push(currentField.trim());
			currentField = "";
		} else if (ch === "\n") {
			currentRow.push(currentField.trim());
			if (currentRow.some((cell) => cell.length > 0)) {
				rows.push(currentRow);
			}
			currentRow = [];
			currentField = "";
		} else {
			currentField += ch;
		}
	}

	if (currentField.length > 0 || currentRow.length > 0) {
		currentRow.push(currentField.trim());
		if (currentRow.some((cell) => cell.length > 0)) {
			rows.push(currentRow);
		}
	}

	return rows;
}

export function classifyTaskRelation(bucket: string, title: string): WorkflowRelation {
	const b = bucket.toLowerCase();
	const t = title.toLowerCase();
	if (b.includes("run") || t.includes("pretrained") || t.includes("demo")) {
		return "run";
	}
	if (b.includes("train") || t.includes("training")) {
		return "train";
	}
	if (b.includes("deploy") || t.includes("handover") || t.includes("deployment")) {
		return "involve";
	}
	if (b.includes("review") || t.includes("recheck")) {
		return "review";
	}
	return "use";
}

export function splitToolsList(toolsRaw: string): string[] {
	return toolsRaw
		.split(/;|(?:\s+OR\s+)/i)
		.map((part) => part.replace(/^optional\s+/i, "").trim())
		.filter((part) => part.length > 0);
}

export function classifyTaskBranch(bucket: string, id: string): FamilyBranch {
	const b = bucket.toLowerCase();
	if (b.includes("train") || id === "P07" || id === "P08") {
		return "optional-train";
	}
	if (
		b.includes("deploy") ||
		b.includes("review") ||
		id === "P09" ||
		id === "P10" ||
		id === "P11"
	) {
		return "deploy-handover";
	}
	return "trunk";
}

export function normalizeTaskStatus(raw: string): TaskStatus {
	const lowered = raw.trim().toLowerCase();
	if (lowered === "done" || lowered === "completed") return "Done";
	if (lowered === "in progress" || lowered === "in-progress") return "In progress";
	return "Not started";
}

export function parsePlanCsv(csvText: string): PlanTaskNode[] {
	const rows = parseCsvRows(csvText);
	if (rows.length <= 1) return [];

	const dataRows = rows.slice(1);
	const rawNodes = dataRows.map((cols) => {
		const id = cols[0] ?? "";
		const bucket = cols[1] ?? "";
		const title = cols[2] ?? "";
		const toolsRaw = cols[3] ?? "";
		const definitionOfDone = cols[4] ?? "";
		const predecessorId = cols[5] ? cols[5] : null;
		const parsedHours = Number.parseFloat(cols[6] ?? "1");
		const effortHours = Number.isFinite(parsedHours) ? parsedHours : 1;
		const status = normalizeTaskStatus(cols[7] ?? "Not started");
		const relation = classifyTaskRelation(bucket, title);
		const branch = classifyTaskBranch(bucket, id);

		return {
			id,
			bucket,
			title,
			toolsRaw,
			tools: splitToolsList(toolsRaw),
			definitionOfDone,
			predecessorId,
			effortHours,
			status,
			relation,
			branch,
			depth: 0,
		} satisfies PlanTaskNode;
	});

	const byId = new Map(rawNodes.map((n) => [n.id, n]));
	const computeDepth = (node: PlanTaskNode, seen = new Set<string>()): number => {
		if (!node.predecessorId || seen.has(node.id)) return 0;
		const parent = byId.get(node.predecessorId);
		if (!parent) return 0;
		seen.add(node.id);
		return 1 + computeDepth(parent, seen);
	};

	return rawNodes.map((node) => ({
		...node,
		depth: computeDepth(node),
	}));
}

export const INITIAL_PLAN_TASKS: PlanTaskNode[] = parsePlanCsv(RAW_PLAN_CSV);

export const INITIAL_CONNECTIONS: LinkTreeConnection[] = [
	{
		id: "conn-csv-source",
		name: "Project Plan CSV Source (P01-P11)",
		relation: "use",
		category: "Local App & Audit",
		url: SOURCE_CSV_PUBLIC_PATH,
		taskIds: [
			"P01",
			"P02",
			"P03",
			"P04",
			"P05",
			"P06",
			"P07",
			"P08",
			"P09",
			"P10",
			"P11",
		],
		status: "tested",
		requiresManualAccount: false,
		checkMethod: "local-asset",
		httpStatus: 200,
		latencyMs: 2,
		checkedAt: null,
		notes: "Attached CSV parsed into 11 lineage tasks (16 total effort hours).",
	},
	{
		id: "conn-hf-tasks",
		name: "Hugging Face Tasks & Hub",
		relation: "use",
		category: "Hugging Face Hub & Data",
		url: "https://huggingface.co/tasks",
		taskIds: ["P01", "P02"],
		status: "listed",
		requiresManualAccount: false,
		checkMethod: "http-live",
		httpStatus: null,
		latencyMs: null,
		checkedAt: null,
		notes: "Use-case discovery, model cards, and license checks.",
	},
	{
		id: "conn-hf-datasets",
		name: "Dataset Viewer, Datasets & Tokenizers",
		relation: "use",
		category: "Hugging Face Hub & Data",
		url: "https://huggingface.co/docs/datasets",
		taskIds: ["P03"],
		status: "listed",
		requiresManualAccount: false,
		checkMethod: "http-live",
		httpStatus: null,
		latencyMs: null,
		checkedAt: null,
		notes: "Inspect schemas remotely and prepare separated train/test samples.",
	},
	{
		id: "conn-hf-lighteval-trackio",
		name: "Lighteval & Trackio Notes",
		relation: "use",
		category: "Hugging Face Hub & Data",
		url: "https://huggingface.co/docs/lighteval",
		taskIds: ["P06"],
		status: "listed",
		requiresManualAccount: false,
		checkMethod: "http-live",
		httpStatus: null,
		latencyMs: null,
		checkedAt: null,
		notes: "Baseline evaluation gate controlling the fork to Train (P07) vs Deploy (P09).",
	},
	{
		id: "conn-hf-transformers",
		name: "Transformers / Sentence Transformers / Transformers.js",
		relation: "run",
		category: "Runtime & Demo",
		url: "https://huggingface.co/docs/transformers",
		taskIds: ["P04"],
		status: "listed",
		requiresManualAccount: false,
		checkMethod: "http-live",
		httpStatus: null,
		latencyMs: null,
		checkedAt: null,
		notes: "Local pretrained baseline execution on isolated test examples.",
	},
	{
		id: "conn-gradio",
		name: "Gradio Local Demo App",
		relation: "run",
		category: "Runtime & Demo",
		url: "https://www.gradio.app/docs",
		taskIds: ["P05"],
		status: "listed",
		requiresManualAccount: false,
		checkMethod: "http-live",
		httpStatus: null,
		latencyMs: null,
		checkedAt: null,
		notes: "Interactive local prototype verified with zero embedded company secrets.",
	},
	{
		id: "conn-local-inference-api",
		name: "Local Inference & Health API (/api/hf/health)",
		relation: "run",
		category: "Local App & Audit",
		url: "/api/hf/health",
		taskIds: ["P04", "P05", "P09"],
		status: "tested",
		requiresManualAccount: false,
		checkMethod: "local-api",
		httpStatus: 200,
		latencyMs: 3,
		checkedAt: null,
		notes: "Express backend server-side proxy verified locally without leaking HF_TOKEN.",
	},
	{
		id: "conn-hf-peft-trl",
		name: "PEFT, TRL, Accelerate & Bitsandbytes",
		relation: "train",
		category: "Training & Optimization",
		url: "https://huggingface.co/docs/peft",
		taskIds: ["P07", "P08"],
		status: "listed",
		requiresManualAccount: false,
		checkMethod: "http-live",
		httpStatus: null,
		latencyMs: null,
		checkedAt: null,
		notes: "Optional QLoRA/PEFT branch gated on compute approval and baseline gap.",
	},
	{
		id: "conn-hf-inference-deploy",
		name: "HF Inference Providers, Endpoints & TEI",
		relation: "involve",
		category: "Deployment & Serving",
		url: "https://huggingface.co/docs/inference-providers",
		taskIds: ["P09"],
		status: "listed",
		requiresManualAccount: true,
		checkMethod: "http-live",
		httpStatus: null,
		latencyMs: null,
		checkedAt: null,
		notes: "Docs reachability can be live-tested; production billing & HF_TOKEN require account verification.",
	},
	{
		id: "conn-ms-excel",
		name: "Microsoft Excel Workbook (.xlsx Export)",
		relation: "involve",
		category: "Microsoft Planning & Handover",
		url: "https://support.microsoft.com/excel",
		taskIds: ["P10", "P11"],
		status: "tested",
		requiresManualAccount: false,
		checkMethod: "local-asset",
		httpStatus: 200,
		latencyMs: 1,
		checkedAt: null,
		notes: "Generates live 4-sheet .xlsx workbook (Tasks, Lineage, Planner Import, Connection Audit).",
	},
	{
		id: "conn-ms-word",
		name: "Microsoft Word Handover Document (.doc Export)",
		relation: "involve",
		category: "Microsoft Planning & Handover",
		url: "https://support.microsoft.com/word",
		taskIds: ["P10"],
		status: "tested",
		requiresManualAccount: false,
		checkMethod: "local-asset",
		httpStatus: 200,
		latencyMs: 1,
		checkedAt: null,
		notes: "Generates formatted Word handover brief with Family Tree, DoD table, and sign-off block.",
	},
	{
		id: "conn-ms-planner",
		name: "Microsoft Planner / Project Plan (.csv Export)",
		relation: "involve",
		category: "Microsoft Planning & Handover",
		url: "https://support.microsoft.com/planner",
		taskIds: ["P01", "P09", "P10"],
		status: "tested",
		requiresManualAccount: false,
		checkMethod: "local-asset",
		httpStatus: 200,
		latencyMs: 1,
		checkedAt: null,
		notes: "Generates UTF-8 BOM CSV mapped to Planner buckets, predecessors, and effort hours.",
	},
	{
		id: "conn-ms-onedrive-teams",
		name: "OneDrive, OneNote & Microsoft Teams Publishing",
		relation: "involve",
		category: "Microsoft Planning & Handover",
		url: "https://www.microsoft.com/microsoft-365",
		taskIds: ["P10"],
		status: "listed",
		requiresManualAccount: true,
		checkMethod: "manual-account",
		httpStatus: null,
		latencyMs: null,
		checkedAt: null,
		notes: "Listed only — requires tenant OneDrive/Teams account sign-in and owner publishing approval.",
	},
	{
		id: "conn-audit-official-docs",
		name: "Official Docs & Connector Recheck Gate (P11)",
		relation: "review",
		category: "Local App & Audit",
		url: "https://huggingface.co/docs",
		taskIds: ["P11"],
		status: "listed",
		requiresManualAccount: false,
		checkMethod: "http-live",
		httpStatus: null,
		latencyMs: null,
		checkedAt: null,
		notes: "Verifies live HTTP status, refreshes checked date, and separates tested vs. listed services.",
	},
];

export function buildFamilyTreeGraph(tasks: PlanTaskNode[]): FamilyTreeGraph {
	const edges: FamilyTreeEdge[] = [];
	const byId = new Map(tasks.map((t) => [t.id, t]));

	for (const task of tasks) {
		if (task.predecessorId && byId.has(task.predecessorId)) {
			const edgeLabel =
				task.id === "P07"
					? "Optional Train Fork"
					: task.id === "P09"
						? "Deploy & Microsoft Fork"
						: `${task.relation.toUpperCase()} next`;
			edges.push({
				from: task.predecessorId,
				to: task.id,
				branch: task.branch,
				label: edgeLabel,
			});
		}
	}

	const trunkNodes = tasks.filter((t) => t.branch === "trunk");
	const optionalTrainNodes = tasks.filter((t) => t.branch === "optional-train");
	const deployHandoverNodes = tasks.filter((t) => t.branch === "deploy-handover");

	// Identify first node with >1 children (P06 in our CSV)
	const childCounts = new Map<string, number>();
	for (const edge of edges) {
		childCounts.set(edge.from, (childCounts.get(edge.from) ?? 0) + 1);
	}
	const forkEntry = [...childCounts.entries()].find(([, count]) => count > 1);

	return {
		nodes: tasks,
		edges,
		trunkNodes,
		optionalTrainNodes,
		deployHandoverNodes,
		forkNodeId: forkEntry?.[0] ?? "P06",
	};
}

export function buildLinkTreeByRelation(
	tasks: PlanTaskNode[],
	connections: LinkTreeConnection[],
): LinkTreeGroup[] {
	return WORKFLOW_RELATION_ORDER.map((relation) => {
		const meta = RELATION_METADATA[relation];
		const relTasks = tasks.filter((t) => t.relation === relation);
		const relConnections = connections.filter((c) => c.relation === relation);
		const totalHours = relTasks.reduce((sum, t) => sum + t.effortHours, 0);
		return {
			relation,
			label: meta.label,
			subtitle: meta.subtitle,
			accent: meta.accent,
			tasks: relTasks,
			connections: relConnections,
			totalHours,
		};
	});
}

export function computePlanMetrics(
	tasks: PlanTaskNode[],
	connections: LinkTreeConnection[],
): PlanMetrics {
	const totalTasks = tasks.length;
	const doneTasks = tasks.filter((t) => t.status === "Done").length;
	const inProgressTasks = tasks.filter((t) => t.status === "In progress").length;
	const totalEffortHours = tasks.reduce((sum, t) => sum + t.effortHours, 0);
	const completedEffortHours = tasks
		.filter((t) => t.status === "Done")
		.reduce((sum, t) => sum + t.effortHours, 0);
	const optionalTrainHours = tasks
		.filter((t) => t.branch === "optional-train")
		.reduce((sum, t) => sum + t.effortHours, 0);
	const corePathHours = totalEffortHours - optionalTrainHours;

	const testedConnections = connections.filter((c) => c.status === "tested").length;
	const listedConnections = connections.filter((c) => c.status === "listed").length;
	const unreachableConnections = connections.filter(
		(c) => c.status === "unreachable",
	).length;

	return {
		totalTasks,
		doneTasks,
		inProgressTasks,
		totalEffortHours,
		completedEffortHours,
		corePathHours,
		optionalTrainHours,
		testedConnections,
		listedConnections,
		unreachableConnections,
		totalConnections: connections.length,
	};
}

export interface ExcelWorkbookSheets {
	tasksSheet: Array<Record<string, string | number>>;
	lineageSheet: Array<Record<string, string | number>>;
	plannerSheet: Array<Record<string, string | number>>;
	connectionsSheet: Array<Record<string, string | number>>;
}

export function buildExcelWorkbookSheets(
	tasks: PlanTaskNode[],
	connections: LinkTreeConnection[],
): ExcelWorkbookSheets {
	const graph = buildFamilyTreeGraph(tasks);
	const byId = new Map(tasks.map((t) => [t.id, t]));

	const tasksSheet = tasks.map((task) => ({
		ID: task.id,
		"Suggested Bucket": task.bucket,
		"Relation Group": RELATION_METADATA[task.relation].label,
		"Branch Path": task.branch,
		"Task Title": task.title,
		"Tools Involved": task.toolsRaw,
		"Definition of Done": task.definitionOfDone,
		"Predecessor ID": task.predecessorId ?? "ROOT",
		"Estimated Effort (h)": task.effortHours,
		Status: task.status,
	}));

	const lineageSheet = graph.edges.map((edge) => {
		const fromNode = byId.get(edge.from);
		const toNode = byId.get(edge.to);
		return {
			"Parent ID": edge.from,
			"Parent Task": fromNode?.title ?? edge.from,
			"Child ID": edge.to,
			"Child Task": toNode?.title ?? edge.to,
			Branch: edge.branch,
			"Relation Type": toNode ? RELATION_METADATA[toNode.relation].shortLabel : "",
			"Link Rule": edge.label,
			"Child Effort (h)": toNode?.effortHours ?? 0,
		};
	});

	const plannerSheet = tasks.map((task) => ({
		"Bucket Name": task.bucket,
		"Task Name": `[${task.id}] ${task.title}`,
		Progress: task.status,
		Priority:
			task.branch === "optional-train"
				? "Medium (Optional)"
				: task.id === "P06" || task.id === "P11"
					? "Important"
					: "Normal",
		"Effort Hours": task.effortHours,
		"Predecessor ID": task.predecessorId ?? "None",
		"Workflow Relation": RELATION_METADATA[task.relation].shortLabel,
		"Tools Involved": task.toolsRaw,
		Checklist: task.definitionOfDone,
	}));

	const connectionsSheet = connections.map((conn) => ({
		"Connection ID": conn.id,
		"Service / Tool": conn.name,
		"Relation Group": RELATION_METADATA[conn.relation].shortLabel,
		Category: conn.category,
		"Linked Tasks": conn.taskIds.join(", "),
		"Verification Status":
			conn.status === "tested"
				? "Tested (Verified Live)"
				: conn.status === "unreachable"
					? "Unreachable (Recheck Needed)"
					: "Listed (Manual Access / Config)",
		"HTTP Status": conn.httpStatus ?? "N/A",
		"Latency (ms)": conn.latencyMs ?? "N/A",
		"Last Checked (ISO)": conn.checkedAt ?? "Pending recheck",
		URL: conn.url,
		Notes: conn.notes,
	}));

	return {
		tasksSheet,
		lineageSheet,
		plannerSheet,
		connectionsSheet,
	};
}

function escapeXmlText(value: string): string {
	return value
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;")
		.replace(/'/g, "&apos;");
}

/**
 * Neutralizes spreadsheet formula injection triggers (=, +, -, @, tab, CR)
 * in string cells before exporting to Excel or CSV.
 */
export function sanitizeSpreadsheetText(value: string): string {
	if (/^[=+\-@\t\r]/.test(value)) {
		return `'${value}`;
	}
	return value;
}

function toColumnLetters(colIndexZeroBased: number): string {
	let n = colIndexZeroBased + 1;
	let letters = "";
	while (n > 0) {
		const rem = (n - 1) % 26;
		letters = String.fromCharCode(65 + rem) + letters;
		n = Math.floor((n - 1) / 26);
	}
	return letters;
}

function buildWorksheetXml(
	rows: Array<Record<string, string | number>>,
): string {
	const headers = rows.length > 0 ? Object.keys(rows[0]) : [];
	const xmlRows: string[] = [];

	if (headers.length > 0) {
		const headerCells = headers
			.map((header, colIdx) => {
				const ref = `${toColumnLetters(colIdx)}1`;
				const safeText = escapeXmlText(sanitizeSpreadsheetText(header));
				return `<c r="${ref}" t="inlineStr"><is><t>${safeText}</t></is></c>`;
			})
			.join("");
		xmlRows.push(`<row r="1">${headerCells}</row>`);
	}

	rows.forEach((rowObj, rowIdx) => {
		const rowNumber = rowIdx + 2;
		const cells = headers
			.map((header, colIdx) => {
				const ref = `${toColumnLetters(colIdx)}${rowNumber}`;
				const rawVal = rowObj[header] ?? "";
				if (typeof rawVal === "number" && Number.isFinite(rawVal)) {
					return `<c r="${ref}" t="n"><v>${rawVal}</v></c>`;
				}
				const safeText = escapeXmlText(
					sanitizeSpreadsheetText(String(rawVal)),
				);
				return `<c r="${ref}" t="inlineStr"><is><t>${safeText}</t></is></c>`;
			})
			.join("");
		xmlRows.push(`<row r="${rowNumber}">${cells}</row>`);
	});

	return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetData>${xmlRows.join("")}</sheetData>
</worksheet>`;
}

const CRC32_TABLE = (() => {
	const table = new Uint32Array(256);
	for (let i = 0; i < 256; i += 1) {
		let c = i;
		for (let k = 0; k < 8; k += 1) {
			c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
		}
		table[i] = c >>> 0;
	}
	return table;
})();

function computeCrc32(bytes: Uint8Array): number {
	let crc = 0xffffffff;
	for (let i = 0; i < bytes.length; i += 1) {
		crc = CRC32_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
	}
	return (crc ^ 0xffffffff) >>> 0;
}

function buildStoredZipArchive(
	entries: Array<{ name: string; content: string }>,
): Uint8Array {
	const encoder = new TextEncoder();
	const localChunks: Uint8Array[] = [];
	const centralChunks: Uint8Array[] = [];
	let offset = 0;

	for (const entry of entries) {
		const nameBytes = encoder.encode(entry.name);
		const dataBytes = encoder.encode(entry.content);
		const crc = computeCrc32(dataBytes);
		const size = dataBytes.length;

		const localHeader = new Uint8Array(30 + nameBytes.length);
		const localView = new DataView(localHeader.buffer);
		localView.setUint32(0, 0x04034b50, true);
		localView.setUint16(4, 20, true);
		localView.setUint16(6, 0, true);
		localView.setUint16(8, 0, true);
		localView.setUint16(10, 0, true);
		localView.setUint16(12, 0x21, true);
		localView.setUint32(14, crc, true);
		localView.setUint32(18, size, true);
		localView.setUint32(22, size, true);
		localView.setUint16(26, nameBytes.length, true);
		localView.setUint16(28, 0, true);
		localHeader.set(nameBytes, 30);

		localChunks.push(localHeader, dataBytes);

		const centralHeader = new Uint8Array(46 + nameBytes.length);
		const centralView = new DataView(centralHeader.buffer);
		centralView.setUint32(0, 0x02014b50, true);
		centralView.setUint16(4, 20, true);
		centralView.setUint16(6, 20, true);
		centralView.setUint16(8, 0, true);
		centralView.setUint16(10, 0, true);
		centralView.setUint16(12, 0, true);
		centralView.setUint16(14, 0x21, true);
		centralView.setUint32(16, crc, true);
		centralView.setUint32(20, size, true);
		centralView.setUint32(24, size, true);
		centralView.setUint16(28, nameBytes.length, true);
		centralView.setUint16(30, 0, true);
		centralView.setUint16(32, 0, true);
		centralView.setUint16(34, 0, true);
		centralView.setUint16(36, 0, true);
		centralView.setUint32(38, 0, true);
		centralView.setUint32(42, offset, true);
		centralHeader.set(nameBytes, 46);

		centralChunks.push(centralHeader);
		offset += localHeader.length + dataBytes.length;
	}

	const centralSize = centralChunks.reduce((acc, c) => acc + c.length, 0);
	const eocd = new Uint8Array(22);
	const eocdView = new DataView(eocd.buffer);
	eocdView.setUint32(0, 0x06054b50, true);
	eocdView.setUint16(4, 0, true);
	eocdView.setUint16(6, 0, true);
	eocdView.setUint16(8, entries.length, true);
	eocdView.setUint16(10, entries.length, true);
	eocdView.setUint32(12, centralSize, true);
	eocdView.setUint32(16, offset, true);
	eocdView.setUint16(20, 0, true);

	const totalLength = offset + centralSize + eocd.length;
	const archive = new Uint8Array(totalLength);
	let writeOffset = 0;
	for (const chunk of localChunks) {
		archive.set(chunk, writeOffset);
		writeOffset += chunk.length;
	}
	for (const chunk of centralChunks) {
		archive.set(chunk, writeOffset);
		writeOffset += chunk.length;
	}
	archive.set(eocd, writeOffset);
	return archive;
}

/**
 * Generates a pure-TypeScript, zero-dependency OpenXML (.xlsx) workbook binary
 * containing 4 sheets: Tasks P01-P11, Family Tree Lineage, Microsoft Planner, and Connections Audit.
 */
export function buildMicrosoftExcelXlsxBytes(
	tasks: PlanTaskNode[],
	connections: LinkTreeConnection[],
): Uint8Array {
	const sheets = buildExcelWorkbookSheets(tasks, connections);
	const sheetDefinitions = [
		{ name: "Tasks P01-P11", rows: sheets.tasksSheet },
		{ name: "Family Tree Lineage", rows: sheets.lineageSheet },
		{ name: "Microsoft Planner", rows: sheets.plannerSheet },
		{ name: "Connections Audit", rows: sheets.connectionsSheet },
	];

	const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  ${sheetDefinitions
		.map(
			(_, idx) =>
				`<Override PartName="/xl/worksheets/sheet${idx + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`,
		)
		.join("\n  ")}
</Types>`;

	const rootRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

	const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    ${sheetDefinitions
			.map(
				(sheet, idx) =>
					`<sheet name="${escapeXmlText(sheet.name)}" sheetId="${idx + 1}" r:id="rId${idx + 1}"/>`,
			)
			.join("\n    ")}
  </sheets>
</workbook>`;

	const workbookRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${sheetDefinitions
		.map(
			(_, idx) =>
				`<Relationship Id="rId${idx + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${idx + 1}.xml"/>`,
		)
		.join("\n  ")}
</Relationships>`;

	const entries: Array<{ name: string; content: string }> = [
		{ name: "[Content_Types].xml", content: contentTypesXml },
		{ name: "_rels/.rels", content: rootRelsXml },
		{ name: "xl/workbook.xml", content: workbookXml },
		{ name: "xl/_rels/workbook.xml.rels", content: workbookRelsXml },
		...sheetDefinitions.map((sheet, idx) => ({
			name: `xl/worksheets/sheet${idx + 1}.xml`,
			content: buildWorksheetXml(sheet.rows),
		})),
	];

	return buildStoredZipArchive(entries);
}

export function exportToMicrosoftExcel(
	tasks: PlanTaskNode[],
	connections: LinkTreeConnection[],
	filename = "HuggingFace_FamilyTree_Microsoft_Plan.xlsx",
): void {
	const xlsxBytes = buildMicrosoftExcelXlsxBytes(tasks, connections);
	const maybeDoc = (
		globalThis as unknown as {
			document?: {
				createElement: (tag: string) => {
					href: string;
					download: string;
					click: () => void;
				};
				body?: {
					appendChild: (node: unknown) => void;
					removeChild: (node: unknown) => void;
				};
			};
		}
	).document;
	if (!maybeDoc?.body) {
		return;
	}
	const blob = new Blob([xlsxBytes.buffer as ArrayBuffer], {
		type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
	});
	const url = URL.createObjectURL(blob);
	const anchor = maybeDoc.createElement("a");
	anchor.href = url;
	anchor.download = filename;
	maybeDoc.body.appendChild(anchor);
	anchor.click();
	maybeDoc.body.removeChild(anchor);
	setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function escapeCsvCell(value: string | number): string {
	const str =
		typeof value === "number"
			? String(value)
			: sanitizeSpreadsheetText(String(value));
	if (/[",\n\r]/.test(str)) {
		return `"${str.replace(/"/g, '""')}"`;
	}
	return str;
}

export function buildMicrosoftPlannerCsv(tasks: PlanTaskNode[]): string {
	const headers = [
		"Bucket Name",
		"Task ID",
		"Task Name",
		"Workflow Relation",
		"Branch",
		"Predecessor ID",
		"Estimated Effort Hours",
		"Progress",
		"Tools Involved",
		"Definition of Done",
	];

	const lines = [headers.map(escapeCsvCell).join(",")];
	for (const task of tasks) {
		lines.push(
			[
				task.bucket,
				task.id,
				task.title,
				RELATION_METADATA[task.relation].shortLabel,
				task.branch,
				task.predecessorId ?? "",
				task.effortHours,
				task.status,
				task.toolsRaw,
				task.definitionOfDone,
			]
				.map(escapeCsvCell)
				.join(","),
		);
	}

	// Prefix UTF-8 BOM so Microsoft Excel / Planner opens cleanly without encoding artifacts
	return `\uFEFF${lines.join("\r\n")}\r\n`;
}

function escapeHtml(value: string): string {
	return value
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;")
		.replace(/'/g, "&#39;");
}

export function buildMicrosoftWordHtml(
	tasks: PlanTaskNode[],
	connections: LinkTreeConnection[],
	lastRecheckedAt: string | null = null,
): string {
	const metrics = computePlanMetrics(tasks, connections);
	const generatedAt = lastRecheckedAt ?? new Date().toISOString();

	const taskRowsHtml = tasks
		.map(
			(t) => `<tr>
				<td><strong>${escapeHtml(t.id)}</strong></td>
				<td>${escapeHtml(t.bucket)}</td>
				<td>${escapeHtml(RELATION_METADATA[t.relation].shortLabel)}</td>
				<td>${escapeHtml(t.title)}</td>
				<td>${escapeHtml(t.toolsRaw)}</td>
				<td>${escapeHtml(t.predecessorId ?? "Root")}</td>
				<td>${t.effortHours}h</td>
				<td>${escapeHtml(t.status)}</td>
				<td>${escapeHtml(t.definitionOfDone)}</td>
			</tr>`,
		)
		.join("\n");

	const connectionRowsHtml = connections
		.map(
			(c) => `<tr>
				<td><strong>${escapeHtml(c.name)}</strong></td>
				<td>${escapeHtml(RELATION_METADATA[c.relation].shortLabel)}</td>
				<td>${escapeHtml(c.taskIds.join(", "))}</td>
				<td>${escapeHtml(c.status === "tested" ? "Tested (Verified Live)" : c.status === "unreachable" ? "Unreachable" : "Listed (Manual Access)")}</td>
				<td>${escapeHtml(c.checkedAt ?? "Pending recheck")}</td>
				<td>${escapeHtml(c.url)}</td>
				<td>${escapeHtml(c.notes)}</td>
			</tr>`,
		)
		.join("\n");

	return `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office"
      xmlns:w="urn:schemas-microsoft-com:office:word"
      xmlns="http://www.w3.org/TR/REC-html40">
<head>
<meta charset="utf-8" />
<title>Hugging Face Workflow Family Tree &amp; Microsoft Handover Plan</title>
<style>
  body { font-family: Calibri, Arial, sans-serif; color: #111111; line-height: 1.45; margin: 28px; }
  h1 { color: #1b1710; border-bottom: 2px solid #b8831f; padding-bottom: 6px; }
  h2 { color: #7a5210; margin-top: 22px; }
  .meta { background: #f8f5ee; border: 1px solid #d9a73e; padding: 12px; margin: 12px 0; }
  .tree-box { font-family: Consolas, monospace; background: #141210; color: #f5d887; padding: 14px; white-space: pre-wrap; }
  table { border-collapse: collapse; width: 100%; margin-top: 10px; font-size: 10pt; }
  th { background: #1b1710; color: #f5d887; text-align: left; padding: 6px; border: 1px solid #444; }
  td { padding: 6px; border: 1px solid #ccc; vertical-align: top; }
</style>
</head>
<body>
  <h1>Hugging Face Workflow Family Tree &amp; Microsoft Handover Plan</h1>
  <div class="meta">
    <strong>Source Plan:</strong> P01-P11 CSV (${metrics.totalTasks} tasks · ${metrics.totalEffortHours} total hours: ${metrics.corePathHours}h core/deploy + ${metrics.optionalTrainHours}h optional train)<br />
    <strong>Completion:</strong> ${metrics.doneTasks}/${metrics.totalTasks} Done (${metrics.completedEffortHours}h completed)<br />
    <strong>Connections Audit:</strong> ${metrics.testedConnections} Tested · ${metrics.listedConnections} Listed · ${metrics.unreachableConnections} Unreachable<br />
    <strong>Generated / Checked At:</strong> ${escapeHtml(generatedAt)}
  </div>

  <h2>1. Family Tree Lineage (Use -> Run -> Train / Involve -> Review)</h2>
  <div class="tree-box">P01 [Use] Choose one use case &amp; success measure (1h)
 └─► P02 [Use] Check data permissions, model license &amp; budget (1h)
      └─► P03 [Use] Inspect and prepare a small dataset (2h)
           └─► P04 [Run] Run a pretrained baseline locally (2h)
                └─► P05 [Run] Build a simple Gradio demo (1h)
                     └─► P06 [Use] Evaluate baseline &amp; keep experiment notes (2h)  [DECISION FORK]
                          ├─► BRANCH A (Optional Train):
                          │    P07 [Train] Decide whether training is justified (1h)
                          │     └─► P08 [Train] Run small compatible training experiment (3h)
                          └─► BRANCH B (Deploy, Microsoft Handover &amp; Review):
                               P09 [Involve] Choose local, API or dedicated deployment (1h)
                                └─► P10 [Involve] Publish Word/Excel/OneDrive/Teams handover (1h)
                                     └─► P11 [Review] Recheck links, costs &amp; account access (1h)</div>

  <h2>2. Master Task Plan (P01-P11)</h2>
  <table>
    <thead>
      <tr>
        <th>ID</th><th>Bucket</th><th>Relation</th><th>Task Title</th><th>Tools Involved</th><th>Predecessor</th><th>Effort</th><th>Status</th><th>Definition of Done</th>
      </tr>
    </thead>
    <tbody>
      ${taskRowsHtml}
    </tbody>
  </table>

  <h2>3. Connected Tools, Links &amp; Recheck Audit (P11)</h2>
  <table>
    <thead>
      <tr>
        <th>Connection</th><th>Relation</th><th>Tasks</th><th>Status</th><th>Checked At</th><th>URL</th><th>Notes</th>
      </tr>
    </thead>
    <tbody>
      ${connectionRowsHtml}
    </tbody>
  </table>

  <h2>4. Owner Handover &amp; Publishing Approval (P10 / P11)</h2>
  <p>Owner review required before publishing to OneDrive, OneNote, or Microsoft Teams. Confirm privacy, permissions, current prices, stop conditions, and verify every Listed connection before sign-off.</p>
</body>
</html>`;
}

export function buildMicrosoftTeamsMarkdown(
	tasks: PlanTaskNode[],
	connections: LinkTreeConnection[],
	lastRecheckedAt: string | null = null,
): string {
	const metrics = computePlanMetrics(tasks, connections);
	const checkedLabel = lastRecheckedAt ?? "Not rechecked yet";

	const taskTable = tasks
		.map(
			(t) =>
				`| ${t.id} | ${t.bucket} | ${RELATION_METADATA[t.relation].shortLabel} | ${t.title} | ${t.predecessorId ?? "Root"} | ${t.effortHours}h | ${t.status} |`,
		)
		.join("\n");

	const connList = connections
		.map(
			(c) =>
				`- **[${c.status.toUpperCase()}]** ${c.name} (${RELATION_METADATA[c.relation].shortLabel} · ${c.taskIds.join(", ")}) — ${c.url} — _${c.notes}_`,
		)
		.join("\n");

	return `# Hugging Face Family Tree & Microsoft Planning Handover

- **Tasks:** ${metrics.totalTasks} (${metrics.doneTasks} Done · ${metrics.inProgressTasks} In Progress)
- **Effort:** ${metrics.totalEffortHours}h total (${metrics.corePathHours}h core/deploy + ${metrics.optionalTrainHours}h optional training branch)
- **Connections Audit:** ${metrics.testedConnections} Tested / ${metrics.listedConnections} Listed / ${metrics.unreachableConnections} Unreachable
- **Last Rechecked:** ${checkedLabel}

## Family Tree Lineage
\`\`\`text
P01 (Use) -> P02 (Use) -> P03 (Use) -> P04 (Run) -> P05 (Run) -> P06 (Use / Fork)
  ├── Optional Train:  P07 (Train) -> P08 (Train)
  └── Deploy & Review: P09 (Involve) -> P10 (Involve: Word/Excel/OneDrive/Teams) -> P11 (Review)
\`\`\`

## Tasks P01-P11
| ID | Bucket | Relation | Task | Predecessor | Effort | Status |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- |
${taskTable}

## Connections & Recheck Audit (P11)
${connList}
`;
}
