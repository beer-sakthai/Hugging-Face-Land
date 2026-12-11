import { Component, type ErrorInfo, type ReactNode } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";

interface WorkspaceErrorBoundaryProps {
	children: ReactNode;
	scopeLabel?: string;
	resetKey?: string | number;
	onReturnHome?: () => void;
}

interface WorkspaceErrorBoundaryState {
	hasError: boolean;
	errorMessage: string;
}

export class WorkspaceErrorBoundary extends Component<
	WorkspaceErrorBoundaryProps,
	WorkspaceErrorBoundaryState
> {
	constructor(props: WorkspaceErrorBoundaryProps) {
		super(props);
		this.state = {
			hasError: false,
			errorMessage: "",
		};
	}

	static getDerivedStateFromError(error: unknown): WorkspaceErrorBoundaryState {
		const message =
			error instanceof Error && error.message.trim()
				? error.message.trim()
				: "An unexpected rendering error occurred in this workspace.";
		return {
			hasError: true,
			errorMessage: message,
		};
	}

	componentDidUpdate(prevProps: WorkspaceErrorBoundaryProps): void {
		if (
			this.state.hasError &&
			this.props.resetKey !== undefined &&
			prevProps.resetKey !== this.props.resetKey
		) {
			this.setState({ hasError: false, errorMessage: "" });
		}
	}

	componentDidCatch(error: Error, info: ErrorInfo): void {
		console.error(
			`[WorkspaceErrorBoundary:${this.props.scopeLabel ?? "app"}]`,
			error.message,
			info.componentStack,
		);
	}

	private handleRetry = (): void => {
		this.setState({ hasError: false, errorMessage: "" });
	};

	render(): ReactNode {
		if (!this.state.hasError) {
			return this.props.children;
		}

		const label = this.props.scopeLabel ?? "Workspace";

		return (
			<section
				role="alert"
				data-testid="workspace-error-boundary"
				className="surface-clover-secondary border border-[var(--accent-copper)]/60 rounded-2xl p-6 sm:p-8 max-w-2xl mx-auto my-8 space-y-4"
			>
				<div className="flex items-start gap-3">
					<AlertTriangle
						className="w-5 h-5 text-[var(--accent-copper)] shrink-0 mt-0.5"
						aria-hidden="true"
					/>
					<div className="space-y-1.5 min-w-0">
						<h2 className="font-editorial text-lg font-semibold text-[var(--accent-silver-brighter)]">
							{label} encountered a display issue
						</h2>
						<p className="text-xs text-[var(--accent-silver-muted)] leading-relaxed break-words">
							{this.state.errorMessage}
						</p>
					</div>
				</div>

				<div className="flex flex-wrap items-center gap-2.5 pt-2">
					<button
						type="button"
						onClick={this.handleRetry}
						className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[var(--accent-gold)]/70 bg-[var(--surface-active)] text-xs font-medium text-[var(--accent-gold)] hover:bg-[var(--surface-clover-hover)] cursor-pointer transition-colors"
					>
						<RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
						<span>Retry {label}</span>
					</button>
					{this.props.onReturnHome && (
						<button
							type="button"
							onClick={() => {
								this.handleRetry();
								this.props.onReturnHome?.();
							}}
							className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[var(--border-clover)] bg-[var(--surface-control)] text-xs font-medium text-[var(--accent-silver)] hover:border-[var(--border-clover-strong)] hover:text-[var(--accent-silver-brighter)] cursor-pointer transition-colors"
						>
							Return to Pipelines
						</button>
					)}
				</div>
			</section>
		);
	}
}

export function WorkspaceLoadingFallback({
	label = "Loading workspace",
}: {
	label?: string;
}) {
	return (
		<div
			role="status"
			aria-busy="true"
			aria-label={label}
			data-testid="workspace-loading-fallback"
			className="space-y-5 animate-pulse py-2"
		>
			<div className="flex items-center justify-between gap-4">
				<div className="space-y-2">
					<div className="h-3.5 w-32 rounded bg-[var(--surface-clover-elevated)]" />
					<div className="h-7 w-72 max-w-full rounded-lg bg-[var(--surface-clover-elevated)]" />
				</div>
				<div className="h-9 w-28 rounded-lg bg-[var(--surface-clover-elevated)] hidden sm:block" />
			</div>
			<div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
				<div className="lg:col-span-7 h-72 surface-clover-secondary border rounded-2xl" />
				<div className="lg:col-span-5 h-72 surface-clover-secondary border rounded-2xl" />
			</div>
		</div>
	);
}
