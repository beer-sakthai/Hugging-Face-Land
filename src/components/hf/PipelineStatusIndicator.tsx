import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
	AlertTriangle,
	ArrowUp,
	Check,
	CheckCircle2,
	Clock,
	Copy,
	FlaskConical,
	GitBranch,
	RefreshCw,
	SlidersHorizontal,
	Trash2,
	WifiOff,
	X,
	XCircle,
} from "lucide-react";
import {
	createSeedCiTestRun,
	evaluateResyncFailureStability,
	formatCiRunClipboardSummary,
	formatErrorLogClipboardText,
	formatErrorLogTimestamp,
	formatRelativeSyncAge,
	formatResyncDuration,
	getPipelineHealthPulseSpec,
	getPipelineLiveTelemetryMicroSpec,
	getPipelineStatusMeta,
	MAX_RESYNC_ERROR_LOG,
	normalizeCiTestRun,
	normalizeResyncErrorLog,
	parseAutoScrollPreference,
	RESYNC_ERROR_LOG_AUTOSCROLL_STORAGE_KEY,
	shouldAutoScrollToLatestLog,
	STABILITY_CRITICAL_FAILURE_THRESHOLD,
	STABILITY_WARNING_FAILURE_THRESHOLD,
	summarizeCiTestRun,
	type CiTestRunMetrics,
	type PipelineHealthPulseSpec,
	type PipelineLiveTelemetryMicroSpec,
	type PipelineStatusIconName,
	type PipelineSyncStatus,
	type ResyncErrorLogEntry,
	type ResyncLatencySample,
	type TelemetryStreamStatus,
} from "../../lib/quickActionsEngine";
import { copyTextToClipboard } from "../../lib/clipboard";

function SyncStatusIcon({
	icon,
	tone,
	animate,
	className = "w-3.5 h-3.5",
	testId,
}: {
	icon: PipelineStatusIconName;
	tone: "gold" | "copper" | "silver";
	animate: boolean;
	className?: string;
	testId?: string;
}) {
	const colorClass =
		tone === "gold"
			? "text-[var(--accent-gold)]"
			: tone === "copper"
				? "text-[var(--accent-copper)]"
				: "text-[var(--accent-silver-muted)]";

	const sharedProps = {
		"aria-hidden": true as const,
		"data-testid": testId,
		"data-status-icon": icon,
		strokeWidth: 2.1,
		className: `${className} shrink-0 transition-colors duration-250 ${colorClass}${animate ? " animate-spin motion-reduce:animate-none" : ""}`,
	};

	switch (icon) {
		case "check-circle":
			return <CheckCircle2 {...sharedProps} />;
		case "refresh-cw":
			return <RefreshCw {...sharedProps} />;
		case "wifi-off":
			return <WifiOff {...sharedProps} />;
	}
}

function PipelineHealthBeacon({
	pulse,
	liveMicro,
	testId,
}: {
	pulse: PipelineHealthPulseSpec;
	liveMicro?: PipelineLiveTelemetryMicroSpec;
	testId?: string;
}) {
	const dotColorClass =
		pulse.tone === "gold"
			? "bg-[var(--accent-gold)]"
			: pulse.tone === "copper"
				? "bg-[var(--accent-copper)]"
				: "bg-[var(--accent-silver-muted)]";

	const isLiveActive = liveMicro?.isLiveActive ?? false;
	const isElevatedGlow = isLiveActive || pulse.isActiveSync;

	return (
		<span
			data-testid={testId}
			data-pulse-mode={pulse.mode}
			data-active-sync={pulse.isActiveSync ? "true" : "false"}
			data-live-beacon={isLiveActive ? liveMicro?.glowIntensity : "idle"}
			aria-hidden="true"
			className="relative inline-flex h-3 w-3 items-center justify-center shrink-0"
		>
			{pulse.haloClass && (
				<span
					className={`absolute -inset-1 rounded-full pointer-events-none transition-opacity duration-300 ${pulse.haloClass} ${
						isElevatedGlow ? "opacity-95" : "opacity-65"
					} motion-reduce:animate-none`}
				/>
			)}
			{pulse.shouldPulseRing && (
				<>
					<span
						className={`absolute inset-0 rounded-full transition-colors duration-300 ${dotColorClass} ${pulse.ringAnimationClass} motion-reduce:animate-none`}
					/>
					{pulse.echoRingAnimationClass && (
						<span
							className={`absolute inset-0 rounded-full transition-colors duration-300 ${dotColorClass} ${pulse.echoRingAnimationClass} motion-reduce:animate-none`}
						/>
					)}
					{pulse.outerWaveAnimationClass && (
						<span
							data-testid="pipeline-sync-outer-wave"
							className={`absolute inset-0 rounded-full transition-colors duration-300 ${dotColorClass} ${pulse.outerWaveAnimationClass} motion-reduce:animate-none`}
						/>
					)}
				</>
			)}
			<span
				className={`relative h-1.5 w-1.5 rounded-full transition-all duration-300 ${dotColorClass} ${pulse.coreAnimationClass} ${
					isLiveActive ? liveMicro?.beaconAuraClass ?? "" : ""
				} motion-reduce:animate-none`}
			/>
		</span>
	);
}

function PipelineLiveMicroIndicator({
	liveMicro,
	compact = false,
}: {
	liveMicro: PipelineLiveTelemetryMicroSpec;
	compact?: boolean;
}) {
	if (!liveMicro.isLiveActive || !liveMicro.microLabel) return null;

	const isUrgent = liveMicro.glowIntensity === "urgent";
	const dotColor = isUrgent
		? "bg-[var(--accent-copper)]"
		: "bg-[var(--accent-gold)]";
	const labelColor = isUrgent
		? "text-[var(--accent-copper)]"
		: "text-[var(--accent-gold)]";

	return (
		<span
			data-testid="pipeline-live-micro-indicator"
			data-stream-state={liveMicro.streamState}
			data-glow-intensity={liveMicro.glowIntensity}
			aria-hidden="true"
			className="relative z-[1] inline-flex items-center gap-1 shrink-0"
		>
			<span
				className={`h-1.5 w-1.5 rounded-full shrink-0 ${dotColor} ${liveMicro.microDotClass} motion-reduce:animate-none`}
			/>
			<span className="inline-flex items-end gap-[1.5px] h-2.5 shrink-0">
				<span
					className={`w-[2px] h-1.5 rounded-[1px] ${dotColor} ${liveMicro.barAnimationClass} pipeline-live-bar-delay-1 motion-reduce:animate-none`}
				/>
				<span
					className={`w-[2px] h-2.5 rounded-[1px] ${dotColor} ${liveMicro.barAnimationClass} pipeline-live-bar-delay-2 motion-reduce:animate-none`}
				/>
				<span
					className={`w-[2px] h-2 rounded-[1px] ${dotColor} ${liveMicro.barAnimationClass} pipeline-live-bar-delay-3 motion-reduce:animate-none`}
				/>
			</span>
			<span
				className={`font-mono text-[10px] font-semibold uppercase tracking-[0.09em] tabular-nums leading-none ${labelColor} ${
					compact ? "hidden md:inline" : "inline"
				}`}
			>
				{liveMicro.microLabel}
			</span>
		</span>
	);
}

type PipelineModalTab = "sync" | "ci";

interface PipelineStatusIndicatorProps {
	status: PipelineSyncStatus;
	lastSyncedAt: number;
	maintenanceMode: boolean;
	variant?: "full" | "compact";
	testId?: string;
	resyncHistory?: ResyncLatencySample[];
	errorLog?: ResyncErrorLogEntry[];
	latestCiRun?: CiTestRunMetrics;
	warningThreshold?: number;
	criticalThreshold?: number;
	resyncing?: boolean;
	clearingErrorLog?: boolean;
	liveStreamEnabled?: boolean;
	liveStreamStatus?: TelemetryStreamStatus;
	onToggleLiveStream?: () => void;
	onTriggerResync?: () => void;
	onClearErrorLog?: () => void;
	onOpenQuickActions?: () => void;
	onClick?: () => void;
}

export function PipelineStatusIndicator({
	status,
	lastSyncedAt,
	maintenanceMode,
	variant = "full",
	testId,
	resyncHistory = [],
	errorLog = [],
	latestCiRun,
	warningThreshold = STABILITY_WARNING_FAILURE_THRESHOLD,
	criticalThreshold = STABILITY_CRITICAL_FAILURE_THRESHOLD,
	resyncing = false,
	clearingErrorLog = false,
	liveStreamEnabled = false,
	liveStreamStatus = "paused",
	onToggleLiveStream,
	onTriggerResync,
	onClearErrorLog,
	onOpenQuickActions,
	onClick,
}: PipelineStatusIndicatorProps) {
	const [modalOpen, setModalOpen] = useState(false);
	const [activeTab, setActiveTab] = useState<PipelineModalTab>("sync");
	const [ciSuiteFilter, setCiSuiteFilter] = useState<"all" | "failed">("all");
	const [copiedCiReport, setCopiedCiReport] = useState(false);
	const [autoScrollToLatest, setAutoScrollToLatest] = useState<boolean>(() => {
		if (typeof window === "undefined") return true;
		try {
			return parseAutoScrollPreference(
				window.localStorage.getItem(RESYNC_ERROR_LOG_AUTOSCROLL_STORAGE_KEY),
				true,
			);
		} catch {
			return true;
		}
	});
	const [copiedEntryId, setCopiedEntryId] = useState<string | null>(null);
	const [copiedAll, setCopiedAll] = useState(false);
	const [isScrolledDown, setIsScrolledDown] = useState(false);
	const [seenLatestId, setSeenLatestId] = useState<string | null>(null);
	const triggerRef = useRef<HTMLButtonElement | null>(null);
	const modalRef = useRef<HTMLDivElement | null>(null);
	const closeButtonRef = useRef<HTMLButtonElement | null>(null);
	const syncTabRef = useRef<HTMLButtonElement | null>(null);
	const ciTabRef = useRef<HTMLButtonElement | null>(null);
	const errorListRef = useRef<HTMLOListElement | null>(null);
	const copyTimerRef = useRef<number | null>(null);
	const copyAllTimerRef = useRef<number | null>(null);
	const copyCiTimerRef = useRef<number | null>(null);
	const prevAutoScrollRef = useRef<boolean>(autoScrollToLatest);
	const prevLatestErrorIdRef = useRef<string | null>(null);

	const meta = getPipelineStatusMeta(status);
	const relativeAge = formatRelativeSyncAge(lastSyncedAt);
	const stability = evaluateResyncFailureStability(
		resyncHistory,
		warningThreshold,
		criticalThreshold,
	);
	const visibleErrors = normalizeResyncErrorLog(errorLog, MAX_RESYNC_ERROR_LOG);
	const latestErrorId = visibleErrors[0]?.id ?? null;

	const ciRun = latestCiRun
		? normalizeCiTestRun(latestCiRun, lastSyncedAt)
		: createSeedCiTestRun(lastSyncedAt);
	const ciSummary = summarizeCiTestRun(ciRun);
	const ciSyncedAge = formatRelativeSyncAge(ciRun.syncedWithPipelineAt);
	const visibleCiSuites =
		ciSuiteFilter === "failed" && ciRun.failed > 0
			? ciRun.suites.filter((suite) => suite.failed > 0)
			: ciRun.suites;

	const hasUnseenLatest =
		modalOpen &&
		activeTab === "sync" &&
		!autoScrollToLatest &&
		isScrolledDown &&
		latestErrorId !== null &&
		seenLatestId !== null &&
		latestErrorId !== seenLatestId;

	const scrollListToLatest = () => {
		if (!errorListRef.current) return;
		const prefersReducedMotion =
			typeof window !== "undefined" &&
			window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
		errorListRef.current.scrollTo({
			top: 0,
			behavior: prefersReducedMotion ? "auto" : "smooth",
		});
		setIsScrolledDown(false);
		setSeenLatestId(latestErrorId);
	};

	const handleCopyEntry = async (entry: ResyncErrorLogEntry) => {
		const text = formatErrorLogClipboardText(entry);
		const ok = await copyTextToClipboard(text);
		if (!ok) return;
		setCopiedEntryId(entry.id);
		if (copyTimerRef.current !== null) {
			window.clearTimeout(copyTimerRef.current);
		}
		copyTimerRef.current = window.setTimeout(() => {
			setCopiedEntryId((current) => (current === entry.id ? null : current));
		}, 1800);
	};

	const handleCopyAllErrors = async () => {
		if (visibleErrors.length === 0) return;
		const allText = visibleErrors
			.map((entry, idx) => `#${idx + 1} ${formatErrorLogClipboardText(entry)}`)
			.join("\n");
		const ok = await copyTextToClipboard(allText);
		if (!ok) return;
		setCopiedAll(true);
		if (copyAllTimerRef.current !== null) {
			window.clearTimeout(copyAllTimerRef.current);
		}
		copyAllTimerRef.current = window.setTimeout(() => {
			setCopiedAll(false);
		}, 1800);
	};

	const handleCopyCiReport = async () => {
		const text = formatCiRunClipboardSummary(ciRun);
		const ok = await copyTextToClipboard(text);
		if (!ok) return;
		setCopiedCiReport(true);
		if (copyCiTimerRef.current !== null) {
			window.clearTimeout(copyCiTimerRef.current);
		}
		copyCiTimerRef.current = window.setTimeout(() => {
			setCopiedCiReport(false);
		}, 1800);
	};

	useEffect(() => {
		return () => {
			if (copyTimerRef.current !== null) {
				window.clearTimeout(copyTimerRef.current);
			}
			if (copyAllTimerRef.current !== null) {
				window.clearTimeout(copyAllTimerRef.current);
			}
			if (copyCiTimerRef.current !== null) {
				window.clearTimeout(copyCiTimerRef.current);
			}
		};
	}, []);

	useEffect(() => {
		if (typeof window === "undefined") return;
		try {
			window.localStorage.setItem(
				RESYNC_ERROR_LOG_AUTOSCROLL_STORAGE_KEY,
				String(autoScrollToLatest),
			);
		} catch {
			// Ignore storage quota / private mode failures
		}
	}, [autoScrollToLatest]);

	useEffect(() => {
		if (!modalOpen) {
			prevLatestErrorIdRef.current = null;
			prevAutoScrollRef.current = autoScrollToLatest;
			return;
		}

		const shouldScroll = shouldAutoScrollToLatestLog({
			enabled: autoScrollToLatest,
			wasEnabled: prevAutoScrollRef.current,
			modalOpen,
			previousLatestId: prevLatestErrorIdRef.current,
			nextLatestId: latestErrorId,
		});

		if (shouldScroll && errorListRef.current) {
			const prefersReducedMotion =
				typeof window !== "undefined" &&
				window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
			errorListRef.current.scrollTo({
				top: 0,
				behavior: prefersReducedMotion ? "auto" : "smooth",
			});
		}

		prevAutoScrollRef.current = autoScrollToLatest;
		prevLatestErrorIdRef.current = latestErrorId;
	}, [modalOpen, autoScrollToLatest, latestErrorId]);

	useEffect(() => {
		if (!modalOpen) return;
		closeButtonRef.current?.focus();
		const handleKeyDown = (event: KeyboardEvent) => {
			if (event.key === "Escape") {
				event.preventDefault();
				setModalOpen(false);
				setIsScrolledDown(false);
				setSeenLatestId(null);
				triggerRef.current?.focus();
				return;
			}
			if (event.key === "Tab" && modalRef.current) {
				const focusables = Array.from(
					modalRef.current.querySelectorAll<HTMLElement>(
						'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
					),
				).filter((el) => el.offsetParent !== null);
				if (focusables.length === 0) return;
				const first = focusables[0];
				const last = focusables[focusables.length - 1];
				const active = document.activeElement as HTMLElement | null;
				if (event.shiftKey) {
					if (!active || active === first || !modalRef.current.contains(active)) {
						event.preventDefault();
						last.focus();
					}
				} else if (!active || active === last || !modalRef.current.contains(active)) {
					event.preventDefault();
					first.focus();
				}
			}
		};
		window.addEventListener("keydown", handleKeyDown);
		return () => {
			window.removeEventListener("keydown", handleKeyDown);
		};
	}, [modalOpen]);

	const closeModal = () => {
		setModalOpen(false);
		setIsScrolledDown(false);
		setSeenLatestId(null);
		window.setTimeout(() => triggerRef.current?.focus(), 0);
	};

	const handleTriggerClick = () => {
		if (onClick) {
			onClick();
			return;
		}
		setIsScrolledDown(false);
		setSeenLatestId(latestErrorId);
		setModalOpen(true);
	};

	const prefersReducedMotion =
		typeof window !== "undefined" &&
		window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

	const pulse = getPipelineHealthPulseSpec({
		status,
		stabilityTier: stability.tier,
		resyncing,
		prefersReducedMotion,
	});

	const liveMicro = getPipelineLiveTelemetryMicroSpec({
		liveStreamEnabled,
		liveStreamStatus,
		status,
		stabilityTier: stability.tier,
		resyncing,
		prefersReducedMotion,
	});

	const effectiveLabel = resyncing ? "Syncing" : meta.label;
	const stateTransitionKey = `${status}-${stability.tier}-${resyncing ? "syncing" : "idle"}`;
	const resolvedTestId =
		testId ??
		(variant === "compact"
			? "header-pipeline-health-indicator"
			: "pipeline-status-indicator");
	const modalId =
		variant === "compact"
			? "header-pipeline-status-modal"
			: "pipeline-status-modal";

	const labelClass =
		resyncing || meta.tone === "copper"
			? "text-[var(--accent-copper)]"
			: meta.tone === "gold"
				? "text-[var(--accent-gold)]"
				: "text-[var(--accent-silver-muted)]";

	const containerToneClass =
		resyncing || stability.tier === "critical"
			? "border-[var(--accent-copper)]/80 bg-[var(--surface-critical)] hover:border-[var(--accent-copper)]"
			: liveMicro.isLiveActive
				? "border-[var(--accent-gold)]/75 bg-[var(--surface-control)] hover:border-[var(--accent-gold)]"
				: stability.tier === "warning"
					? "border-[var(--accent-gold-rich)]/70 bg-[var(--surface-warning)] hover:border-[var(--accent-gold)]"
					: "border-[var(--border-clover)] bg-[var(--surface-control)] hover:border-[var(--border-clover-strong)]";

	const stabilityLabelClass =
		stability.tier === "critical"
			? "text-[var(--accent-copper)] font-semibold"
			: stability.tier === "warning"
				? "text-[var(--accent-gold)] font-medium"
				: "text-[var(--accent-silver-muted)]";

	const stabilityDividerClass =
		resyncing || stability.tier === "critical"
			? "bg-[var(--accent-copper)]/45"
			: liveMicro.isLiveActive || stability.tier === "warning"
				? "bg-[var(--accent-gold-rich)]/45"
				: "bg-[var(--border-clover)]";

	const renderSegmentClass = (segmentIndex: number): string => {
		if (stability.tier === "critical") {
			return "bg-[var(--accent-copper)] sparkline-copper-pulse";
		}
		if (stability.tier === "warning") {
			return segmentIndex < stability.filledSegments
				? "bg-[var(--accent-gold-rich)]"
				: "bg-[var(--border-clover)]";
		}
		return "bg-[var(--accent-silver)]/40";
	};

	const failureUnit = stability.failureCount === 1 ? "failure" : "failures";
	const errorLogUnit = visibleErrors.length === 1 ? "error" : "errors";
	const stabilitySummary = `${stability.label} (${stability.failureCount} ${failureUnit} in last ${stability.sampleCount} runs; warning at ${stability.warningThreshold}, critical at ${stability.criticalThreshold})`;
	const ciSummaryText = `CI #${ciRun.runNumber}: ${ciSummary.statusLabel} (${ciSummary.compactReadout}, ${ciSummary.passRateLabel})`;
	const liveStreamTitleFragment = liveMicro.isLiveActive
		? ` · ${liveMicro.statusDetail}`
		: "";
	const titleText = `Data pipelines: ${effectiveLabel} (${meta.description})${liveStreamTitleFragment} · Stability: ${stabilitySummary} · ${ciSummaryText} · ${visibleErrors.length} persisted ${errorLogUnit} · Last synced ${relativeAge}`;
	const ariaLabel = `Pipeline status: ${meta.a11ySummary}${liveMicro.a11yLiveSummary ? ` · ${liveMicro.a11yLiveSummary}` : ""} · Stability: ${stability.label} (${stability.failureCount} ${failureUnit} in last ${stability.sampleCount} runs) · ${ciSummaryText} · ${visibleErrors.length} logged re-sync ${errorLogUnit}${maintenanceMode ? ", Maintenance mode active" : ""}. Open pipeline diagnostics and CI test metrics modal.`;

	return (
		<>
			{variant === "full" && (
				<span
					className="sr-only"
					role="status"
					aria-live="polite"
					aria-atomic="true"
				>
					Pipeline status: {meta.a11ySummary}.
					{liveMicro.a11yLiveSummary ? ` ${liveMicro.a11yLiveSummary}.` : ""}{" "}
					{ciSummaryText}.
				</span>
			)}
			<button
				ref={triggerRef}
				type="button"
				aria-haspopup="dialog"
				aria-expanded={modalOpen}
				aria-controls={modalOpen ? modalId : undefined}
				aria-label={ariaLabel}
				data-testid={resolvedTestId}
				data-variant={variant}
				data-pulse-mode={pulse.mode}
				data-active-sync={pulse.isActiveSync ? "true" : "false"}
				data-sync-status={status}
				data-status-icon={meta.icon}
				data-stability-tier={stability.tier}
				data-failure-count={stability.failureCount}
				data-error-log-count={visibleErrors.length}
				data-ci-status={ciRun.status}
				data-ci-run-number={ciRun.runNumber}
				data-live-stream={liveStreamEnabled ? liveStreamStatus : "paused"}
				data-live-glow={liveMicro.glowIntensity}
				title={titleText}
				onClick={handleTriggerClick}
				className={`pipeline-transition-shell relative inline-flex items-center justify-center rounded-lg border text-xs cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-gold)] focus-visible:ring-offset-1 focus-visible:ring-offset-[var(--surface-obsidian)] ${
					variant === "compact"
						? "min-h-[30px] min-w-[30px] gap-1.5 px-2.5 py-1.5"
						: "gap-2 px-2.5 py-1.5"
				} ${containerToneClass} ${
					pulse.isActiveSync ? pulse.syncShellClass : liveMicro.shellGlowClass
				}`}
			>
				{pulse.isActiveSync && pulse.syncSheenClass ? (
					<span
						aria-hidden="true"
						data-testid="pipeline-sync-sheen"
						className={`${pulse.syncSheenClass} motion-reduce:hidden`}
					/>
				) : (
					liveMicro.isLiveActive &&
					liveMicro.sheenClass && (
						<span
							aria-hidden="true"
							className={`pipeline-live-sheen-layer ${liveMicro.sheenClass} motion-reduce:hidden`}
						/>
					)
				)}
				{pulse.isActiveSync && pulse.syncTrackClass && (
					<span
						aria-hidden="true"
						data-testid="pipeline-sync-track"
						className={`${pulse.syncTrackClass} motion-reduce:hidden`}
					/>
				)}
				<PipelineHealthBeacon
					pulse={pulse}
					liveMicro={liveMicro}
					testId={
						variant === "compact"
							? "header-pipeline-health-beacon"
							: "footer-pipeline-health-beacon"
					}
				/>
				{variant === "compact" ? (
					<>
						<span
							key={stateTransitionKey}
							className={`relative z-[1] hidden sm:inline font-medium transition-colors duration-250 pipeline-state-swap ${labelClass}`}
						>
							{pulse.compactLabel}
						</span>
						{liveMicro.isLiveActive && (
							<>
								<span
									className={`relative z-[1] hidden sm:inline-block h-3 w-px shrink-0 transition-colors duration-250 ${stabilityDividerClass}`}
									aria-hidden="true"
								/>
								<PipelineLiveMicroIndicator liveMicro={liveMicro} compact />
							</>
						)}
					</>
				) : (
					<>
						<SyncStatusIcon
							icon={resyncing ? "refresh-cw" : meta.icon}
							tone={resyncing ? "copper" : meta.tone}
							animate={resyncing || meta.animate}
							testId="pipeline-status-icon"
							className="relative z-[1] w-3.5 h-3.5"
						/>
						<span
							key={`label-${stateTransitionKey}`}
							className={`relative z-[1] font-medium transition-colors duration-250 pipeline-state-swap ${labelClass}`}
						>
							{effectiveLabel}
						</span>
						{liveMicro.isLiveActive && (
							<>
								<span
									className={`relative z-[1] h-3 w-px shrink-0 transition-colors duration-250 ${stabilityDividerClass}`}
									aria-hidden="true"
								/>
								<PipelineLiveMicroIndicator liveMicro={liveMicro} />
							</>
						)}
						<span
							className={`relative z-[1] h-3 w-px shrink-0 transition-colors duration-250 ${stabilityDividerClass}`}
							aria-hidden="true"
						/>
						<span
							data-testid="stability-threshold-indicator"
							className="relative z-[1] inline-flex items-center gap-1.5 shrink-0"
						>
							<span
								data-testid="stability-threshold-meter"
								className="inline-flex items-end gap-[2px] h-2.5"
								aria-hidden="true"
							>
								{[0, 1, 2].map((idx) => (
									<span
										key={idx}
										className={`w-1 rounded-[1px] transition-all duration-300 ease-out ${
											idx === 0 ? "h-1.5" : idx === 1 ? "h-2" : "h-2.5"
										} ${renderSegmentClass(idx)}`}
									/>
								))}
							</span>
							<span
								key={`stability-${stability.tier}-${stability.shortReadout}`}
								data-testid="stability-threshold-label"
								className={`font-mono text-[11px] tabular-nums transition-colors duration-250 pipeline-state-swap ${stabilityLabelClass}`}
							>
								{stability.shortReadout}
							</span>
						</span>
						<span
							className={`relative z-[1] h-3 w-px shrink-0 transition-colors duration-250 ${stabilityDividerClass}`}
							aria-hidden="true"
						/>
						<span
							data-testid="pipeline-ci-trigger-metric"
							className={`relative z-[1] inline-flex items-center gap-1 font-mono text-[11px] tabular-nums shrink-0 transition-colors duration-250 ${
								ciRun.failed > 0
									? "text-[var(--accent-copper)] font-semibold"
									: "text-[var(--accent-gold)] font-medium"
							}`}
						>
							{ciRun.failed > 0 ? (
								<XCircle className="w-3 h-3 shrink-0" aria-hidden="true" />
							) : (
								<FlaskConical className="w-3 h-3 shrink-0" aria-hidden="true" />
							)}
							<span>Tests {ciSummary.compactReadout}</span>
						</span>
						{visibleErrors.length > 0 && (
							<>
								<span
									className={`relative z-[1] h-3 w-px shrink-0 transition-colors duration-250 ${stabilityDividerClass}`}
									aria-hidden="true"
								/>
								<span
									data-testid="pipeline-error-log-count"
									className="relative z-[1] inline-flex items-center gap-1 font-mono text-[11px] tabular-nums text-[var(--accent-copper)] font-medium pipeline-state-swap"
								>
									<AlertTriangle className="w-3 h-3 shrink-0" aria-hidden="true" />
									{visibleErrors.length}
								</span>
							</>
						)}
						{maintenanceMode && (
							<>
								<span
									className="relative z-[1] text-[var(--accent-silver-muted)]"
									aria-hidden="true"
								>
									·
								</span>
								<span className="relative z-[1] text-[var(--accent-copper)] font-medium pipeline-state-swap">
									Maintenance
								</span>
							</>
						)}
					</>
				)}
			</button>

			{modalOpen &&
				typeof document !== "undefined" &&
				createPortal(
					<div
						className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-[2px] p-4"
						onClick={(event) => {
							if (event.target === event.currentTarget) {
								closeModal();
							}
						}}
					>
						<div
							ref={modalRef}
							id={modalId}
							role="dialog"
							aria-modal="true"
							aria-labelledby="pipeline-status-modal-title"
							data-testid="pipeline-status-modal"
							className="w-full max-w-2xl rounded-xl border border-[var(--border-clover-strong)] bg-[var(--surface-popover)] text-[var(--accent-silver)] shadow-[var(--shadow-elevated)] overflow-hidden"
						>
							<div
								className="h-px w-full metallic-hairline"
								aria-hidden="true"
							/>

							{/* Header */}
							<div className="flex items-start justify-between gap-4 px-5 py-3.5 border-b border-[var(--border-clover)]">
								<div className="space-y-0.5">
									<p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--accent-silver-muted)]">
										System Check
									</p>
									<h2
										id="pipeline-status-modal-title"
										className="font-editorial text-lg font-semibold tracking-tight text-[var(--accent-silver-brighter)]"
									>
										Sync Status &amp; Automated Checks
									</h2>
									<p className="text-xs text-[var(--accent-silver-muted)]">
										{meta.description}
									</p>
								</div>
								<button
									ref={closeButtonRef}
									type="button"
									onClick={closeModal}
									aria-label="Close pipeline status modal"
									data-testid="pipeline-status-modal-close"
									className="p-1.5 rounded-lg border border-[var(--border-clover)] bg-[var(--surface-control)] text-[var(--accent-silver-muted)] hover:text-[var(--accent-silver-brighter)] hover:border-[var(--border-clover-strong)] hover:bg-[var(--surface-clover-hover)] transition-colors cursor-pointer shrink-0"
								>
									<X className="w-4 h-4" />
								</button>
							</div>

							{/* Dedicated Mode Tabs: Sync & Errors vs Latest CI Tests */}
							<div className="px-5 py-2.5 border-b border-[var(--border-clover)] bg-[var(--surface-clover-dark)]/55 flex flex-wrap items-center justify-between gap-3">
								<div
									role="tablist"
									aria-label="Pipeline diagnostics views"
									className="inline-flex items-center gap-1 p-1 rounded-lg border border-[var(--border-clover)] bg-[var(--surface-control)]"
								>
									<button
										ref={syncTabRef}
										id="pipeline-tab-sync"
										type="button"
										role="tab"
										aria-selected={activeTab === "sync"}
										aria-controls="pipeline-panel-sync"
										data-testid="pipeline-tab-sync"
										onClick={() => setActiveTab("sync")}
										onKeyDown={(event) => {
											if (event.key === "ArrowRight") {
												event.preventDefault();
												setActiveTab("ci");
												ciTabRef.current?.focus();
											}
										}}
										className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-gold)] ${
											activeTab === "sync"
												? "bg-[var(--surface-active)] text-[var(--accent-gold)] border border-[var(--accent-gold-rich)]/60"
												: "text-[var(--accent-silver-muted)] hover:text-[var(--accent-silver-brighter)] border border-transparent"
										}`}
									>
										<Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
										<span>Sync &amp; Errors</span>
										{visibleErrors.length > 0 && (
											<span className="font-mono text-[10px] tabular-nums text-[var(--accent-copper)] font-semibold">
												({visibleErrors.length})
											</span>
										)}
									</button>

									<button
										ref={ciTabRef}
										id="pipeline-tab-ci"
										type="button"
										role="tab"
										aria-selected={activeTab === "ci"}
										aria-controls="pipeline-panel-ci"
										data-testid="pipeline-tab-ci"
										onClick={() => setActiveTab("ci")}
										onKeyDown={(event) => {
											if (event.key === "ArrowLeft") {
												event.preventDefault();
												setActiveTab("sync");
												syncTabRef.current?.focus();
											}
										}}
										className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-gold)] ${
											activeTab === "ci"
												? "bg-[var(--surface-active)] text-[var(--accent-gold)] border border-[var(--accent-gold-rich)]/60"
												: "text-[var(--accent-silver-muted)] hover:text-[var(--accent-silver-brighter)] border border-transparent"
										}`}
									>
										<FlaskConical
											className="w-3.5 h-3.5 shrink-0"
											aria-hidden="true"
										/>
										<span>Test Checks</span>
										<span
											className={`font-mono text-[10px] tabular-nums ${
												ciRun.failed > 0
													? "text-[var(--accent-copper)] font-semibold"
													: "text-[var(--accent-gold)]"
											}`}
										>
											{ciSummary.compactReadout}
										</span>
									</button>
								</div>

								<div className="flex items-center gap-2 font-mono text-[11px] tabular-nums text-[var(--accent-silver-muted)]">
									<GitBranch className="w-3 h-3 text-[var(--accent-gold)]" aria-hidden="true" />
									<span>
										{ciRun.branch}@{ciRun.commitSha}
									</span>
									<span aria-hidden="true">·</span>
									<span>Check #{ciRun.runNumber}</span>
								</div>
							</div>

							{activeTab === "sync" ? (
								<div
									id="pipeline-panel-sync"
									role="tabpanel"
									aria-labelledby="pipeline-tab-sync"
									data-testid="pipeline-sync-panel"
								>
									{/* Summary Strip */}
									<div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 px-5 py-3 border-b border-[var(--border-clover)] bg-[var(--surface-clover-dark)]/40">
								<div
									data-testid="modal-sync-state-card"
									data-sync-status={status}
									data-active-sync={pulse.isActiveSync ? "true" : "false"}
									data-status-icon={resyncing ? "refresh-cw" : meta.icon}
									data-live-stream={liveStreamEnabled ? liveStreamStatus : "paused"}
									className={`relative overflow-hidden rounded-lg border px-3 py-2 transition-colors ${
										pulse.isActiveSync
											? "border-[var(--accent-copper)]/80 bg-[var(--surface-critical)]"
											: liveMicro.isLiveActive
												? "border-[var(--accent-gold)]/70 bg-[var(--surface-clover-secondary)]"
												: "border-[var(--border-clover)] bg-[var(--surface-clover-secondary)]"
									} ${pulse.isActiveSync ? pulse.syncShellClass : ""}`}
								>
									{pulse.isActiveSync && pulse.syncSheenClass && (
										<span
											aria-hidden="true"
											data-testid="modal-sync-sheen"
											className={`${pulse.syncSheenClass} motion-reduce:hidden`}
										/>
									)}
									{pulse.isActiveSync && pulse.syncTrackClass && (
										<span
											aria-hidden="true"
											data-testid="modal-sync-track"
											className={`${pulse.syncTrackClass} motion-reduce:hidden`}
										/>
									)}
									<div className="relative z-[1] flex items-center justify-between gap-2 text-[11px] text-[var(--accent-silver-muted)]">
										<span>Connection</span>
										{pulse.isActiveSync ? (
											<span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.09em] text-[var(--accent-copper)]">
												<PipelineHealthBeacon
													pulse={pulse}
													liveMicro={liveMicro}
													testId="modal-pipeline-health-beacon"
												/>
												<span>Active</span>
											</span>
										) : (
											liveMicro.isLiveActive && (
												<PipelineLiveMicroIndicator liveMicro={liveMicro} />
											)
										)}
									</div>
									<div className="relative z-[1] mt-1 flex items-center gap-2">
										<SyncStatusIcon
											icon={resyncing ? "refresh-cw" : meta.icon}
											tone={resyncing ? "copper" : meta.tone}
											animate={resyncing || meta.animate}
											testId="modal-pipeline-status-icon"
											className="w-4 h-4"
										/>
										<span className={`text-sm font-semibold ${labelClass}`}>
											{effectiveLabel}
										</span>
									</div>
									<div className="relative z-[1] mt-1 flex items-center justify-between gap-2 font-mono text-[11px] tabular-nums text-[var(--accent-silver-muted)]">
										<span>
											{pulse.isActiveSync
												? "Streaming sync pulse..."
												: `Updated ${relativeAge}`}
										</span>
										{onToggleLiveStream && (
											<button
												type="button"
												onClick={onToggleLiveStream}
												data-testid="modal-live-stream-toggle"
												className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--accent-gold)] hover:underline cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--accent-gold)]"
											>
												{liveStreamEnabled ? "Pause" : "Go Live"}
											</button>
										)}
									</div>
								</div>

								<div className="rounded-lg border border-[var(--border-clover)] bg-[var(--surface-clover-secondary)] px-3 py-2">
									<div className="text-[11px] text-[var(--accent-silver-muted)]">
										Reliability
									</div>
									<div className="mt-1 flex items-center gap-2">
										<span
											className="inline-flex items-end gap-[2px] h-3"
											aria-hidden="true"
										>
											{[0, 1, 2].map((idx) => (
												<span
													key={idx}
													className={`w-1 rounded-[1px] ${
														idx === 0 ? "h-1.5" : idx === 1 ? "h-2" : "h-3"
													} ${renderSegmentClass(idx)}`}
												/>
											))}
										</span>
										<span className={`text-sm ${stabilityLabelClass}`}>
											{stability.label}
										</span>
									</div>
									<div className="mt-0.5 font-mono text-[11px] tabular-nums text-[var(--accent-silver-muted)]">
										{stability.failureCount}/{stability.sampleCount} runs failed
									</div>
								</div>

								<div className="rounded-lg border border-[var(--border-clover)] bg-[var(--surface-clover-secondary)] px-3 py-2">
									<div className="text-[11px] text-[var(--accent-silver-muted)]">
										Saved Errors
									</div>
									<div className="mt-1 flex items-baseline gap-1.5">
										<span className="font-mono text-sm font-semibold tabular-nums text-[var(--accent-silver-brighter)]">
											{visibleErrors.length} / {MAX_RESYNC_ERROR_LOG}
										</span>
										<span className="text-[11px] text-[var(--accent-silver-muted)]">
											saved
										</span>
									</div>
									<div className="mt-0.5 text-[11px] text-[var(--accent-silver-muted)]">
										Keeps last {MAX_RESYNC_ERROR_LOG} errors
									</div>
								</div>
							</div>

							{/* Saved Sync Error Log */}
							<div className="px-5 py-3.5 space-y-2.5">
								<div className="flex flex-wrap items-center justify-between gap-2">
									<div className="flex items-center gap-2">
										<Clock
											className="w-3.5 h-3.5 text-[var(--accent-gold)] shrink-0"
											aria-hidden="true"
										/>
										<h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--accent-silver-brighter)]">
											Recent Sync Errors
										</h3>
									</div>
									<div className="flex items-center gap-2">
										<button
											type="button"
											role="switch"
											aria-checked={autoScrollToLatest}
											data-testid="auto-scroll-latest-toggle"
											onClick={() => {
												setAutoScrollToLatest((prev) => {
													const next = !prev;
													if (next) {
														setIsScrolledDown(false);
														setSeenLatestId(latestErrorId);
													} else {
														setSeenLatestId(latestErrorId);
													}
													return next;
												});
											}}
											className={`inline-flex items-center gap-2 px-2.5 py-1 rounded-md border text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-gold)] ${
												autoScrollToLatest
													? "border-[var(--accent-gold-rich)]/70 bg-[var(--surface-active)] text-[var(--accent-gold)]"
													: "border-[var(--border-clover)] bg-[var(--surface-control)] text-[var(--accent-silver-muted)] hover:text-[var(--accent-silver-brighter)] hover:border-[var(--border-clover-strong)]"
											}`}
										>
											<span>Auto-scroll to latest</span>
											<span
												aria-hidden="true"
												className={`relative inline-flex h-3.5 w-6 shrink-0 items-center rounded-full border transition-colors ${
													autoScrollToLatest
														? "bg-[var(--accent-gold-rich)]/30 border-[var(--accent-gold)]"
														: "bg-[var(--surface-clover-elevated)] border-[var(--border-clover)]"
												}`}
											>
												<span
													className={`inline-block h-2 w-2 rounded-full transition-transform ${
														autoScrollToLatest
															? "translate-x-3 bg-[var(--accent-gold)]"
															: "translate-x-0.5 bg-[var(--accent-silver-muted)]"
													}`}
												/>
											</span>
										</button>
										<button
											type="button"
											onClick={() => void handleCopyAllErrors()}
											disabled={visibleErrors.length === 0}
											data-testid="copy-all-errors-btn"
											className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap disabled:opacity-45 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-gold)] ${
												copiedAll
													? "border-[var(--accent-gold)] bg-[var(--surface-active)] text-[var(--accent-gold)]"
													: "border-[var(--border-clover)] bg-[var(--surface-control)] text-[var(--accent-silver-muted)] hover:text-[var(--accent-silver-brighter)] hover:border-[var(--border-clover-strong)]"
											}`}
										>
											{copiedAll ? (
												<>
													<Check className="w-3 h-3" aria-hidden="true" />
													<span>Copied All</span>
												</>
											) : (
												<>
													<Copy className="w-3 h-3" aria-hidden="true" />
													<span>Copy All</span>
												</>
											)}
										</button>
										{onClearErrorLog && (
											<button
												type="button"
												onClick={onClearErrorLog}
												disabled={
													visibleErrors.length === 0 || clearingErrorLog
												}
												data-testid="clear-error-log-btn"
												className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-[var(--border-clover)] bg-[var(--surface-control)] text-[11px] font-medium text-[var(--accent-silver-muted)] hover:text-[var(--accent-copper)] hover:border-[var(--border-copper)] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-45 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-gold)]"
											>
												<Trash2 className="w-3 h-3" aria-hidden="true" />
												{clearingErrorLog ? "Clearing..." : "Clear Log"}
											</button>
										)}
									</div>
								</div>

								{visibleErrors.length === 0 ? (
									<div
										data-testid="pipeline-error-history-empty"
										className="rounded-lg border border-[var(--border-clover)] bg-[var(--surface-clover-secondary)] px-4 py-6 text-center space-y-1.5"
									>
										<CheckCircle2
											className="w-5 h-5 text-[var(--accent-gold)] mx-auto"
											aria-hidden="true"
										/>
										<p className="text-xs font-medium text-[var(--accent-silver-brighter)]">
											No sync errors recorded
										</p>
										<p className="text-[11px] text-[var(--accent-silver-muted)] max-w-sm mx-auto">
											If a sync ever fails, the last {MAX_RESYNC_ERROR_LOG}{" "}
											error messages and times will show up here automatically.
										</p>
									</div>
								) : (
									<div className="space-y-1.5">
										{hasUnseenLatest && (
											<button
												type="button"
												onClick={scrollListToLatest}
												data-testid="jump-to-latest-btn"
												className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--accent-gold-rich)]/70 bg-[var(--surface-active)] text-[11px] font-medium text-[var(--accent-gold)] hover:border-[var(--accent-gold)] transition-colors cursor-pointer"
											>
												<ArrowUp className="w-3 h-3 shrink-0" aria-hidden="true" />
												<span>New failure logged above · Jump to latest</span>
											</button>
										)}
										<ol
											ref={errorListRef}
											onScroll={(event) => {
												const scrolled = event.currentTarget.scrollTop > 12;
												setIsScrolledDown(scrolled);
												if (!scrolled) {
													setSeenLatestId(latestErrorId);
												} else if (seenLatestId === null) {
													setSeenLatestId(latestErrorId);
												}
											}}
											data-testid="pipeline-error-history-list"
											data-auto-scroll={autoScrollToLatest ? "true" : "false"}
											data-latest-entry-id={latestErrorId ?? ""}
											className="space-y-1.5 max-h-[15rem] overflow-y-auto pr-0.5"
										>
											{visibleErrors.map((entry, idx) => {
												const isCopied = copiedEntryId === entry.id;
												return (
													<li
														key={entry.id}
														data-testid="pipeline-error-history-item"
														data-latest={idx === 0 ? "true" : "false"}
														className={`rounded-lg border px-3.5 py-2.5 space-y-1 transition-colors ${
															idx === 0
																? "border-[var(--border-copper)] bg-[var(--surface-active)]/40"
																: "border-[var(--border-clover)] bg-[var(--surface-clover-secondary)] hover:border-[var(--border-clover-strong)]"
														}`}
													>
														<div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 text-[11px]">
															<div className="flex items-center gap-2 min-w-0">
																<span className="font-mono font-semibold text-[var(--accent-copper)] tabular-nums">
																	#{idx + 1}
																</span>
																{idx === 0 && (
																	<span className="font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--accent-gold)]">
																		Latest
																	</span>
																)}
																<time
																	dateTime={new Date(entry.timestamp).toISOString()}
																	data-testid="error-log-timestamp"
																	className="font-mono tabular-nums text-[var(--accent-silver-brighter)]"
																>
																	{formatErrorLogTimestamp(entry.timestamp)}
																</time>
																<span className="text-[var(--accent-silver-muted)]">
																	({formatRelativeSyncAge(entry.timestamp)})
																</span>
															</div>
															<div className="flex items-center gap-2 font-mono text-[10px] tabular-nums text-[var(--accent-silver-muted)] shrink-0">
																{entry.stageLabel && (
																	<span className="text-[var(--accent-gold)]">
																		{entry.stageLabel}
																	</span>
																)}
																{typeof entry.durationMs === "number" && (
																	<span>
																		{formatResyncDuration(entry.durationMs)}
																	</span>
																)}
																{typeof entry.attempt === "number" &&
																	entry.attempt > 0 && (
																		<span>Retry #{entry.attempt}</span>
																	)}
																<button
																	type="button"
																	onClick={() => void handleCopyEntry(entry)}
																	aria-label={`Copy error entry #${idx + 1}`}
																	data-testid="copy-error-entry-btn"
																	className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[10px] font-sans transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-gold)] ${
																		isCopied
																			? "border-[var(--accent-gold)] bg-[var(--surface-active)] text-[var(--accent-gold)]"
																			: "border-[var(--border-clover)] bg-[var(--surface-control)] text-[var(--accent-silver-muted)] hover:text-[var(--accent-silver-brighter)] hover:border-[var(--border-clover-strong)]"
																	}`}
																>
																	{isCopied ? (
																		<>
																			<Check
																				className="w-2.5 h-2.5 shrink-0"
																				aria-hidden="true"
																			/>
																			<span>Copied</span>
																		</>
																	) : (
																		<>
																			<Copy
																				className="w-2.5 h-2.5 shrink-0"
																				aria-hidden="true"
																			/>
																			<span>Copy</span>
																		</>
																	)}
																</button>
															</div>
														</div>
														<p
															data-testid="error-log-message"
															className="text-xs text-[var(--accent-silver)] leading-snug break-words"
														>
															{entry.message}
														</p>
													</li>
												);
											})}
										</ol>
									</div>
								)}
							</div>
						</div>
							) : (
								<div
									id="pipeline-panel-ci"
									role="tabpanel"
									aria-labelledby="pipeline-tab-ci"
									data-testid="pipeline-ci-panel"
								>
									{/* CI KPI Strip */}
									<div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 px-5 py-3 border-b border-[var(--border-clover)] bg-[var(--surface-clover-dark)]/40">
										<div
											data-testid="ci-run-status-card"
											data-ci-run-number={ciRun.runNumber}
											data-ci-status={ciRun.status}
											className="rounded-lg border border-[var(--border-clover)] bg-[var(--surface-clover-secondary)] px-3 py-2"
										>
											<div className="text-[11px] text-[var(--accent-silver-muted)]">
												Latest Test Run
											</div>
											<div className="mt-1 flex items-center gap-2">
												{ciRun.failed > 0 ? (
													<XCircle
														className="w-4 h-4 text-[var(--accent-copper)] shrink-0"
														aria-hidden="true"
													/>
												) : (
													<CheckCircle2
														className="w-4 h-4 text-[var(--accent-gold)] shrink-0"
														aria-hidden="true"
													/>
												)}
												<span
													className={`text-sm font-semibold ${
														ciRun.failed > 0
															? "text-[var(--accent-copper)]"
															: "text-[var(--accent-gold)]"
													}`}
												>
													{ciSummary.statusLabel}
												</span>
											</div>
											<div className="mt-0.5 font-mono text-[11px] tabular-nums text-[var(--accent-silver-muted)]">
												Run #{ciRun.runNumber} · {formatResyncDuration(ciRun.durationMs)}
											</div>
										</div>

										<div
											data-testid="ci-pass-fail-card"
											className="rounded-lg border border-[var(--border-clover)] bg-[var(--surface-clover-secondary)] px-3 py-2"
										>
											<div className="flex items-center justify-between text-[11px] text-[var(--accent-silver-muted)]">
												<span>Pass Rate</span>
												<span className="font-mono font-semibold tabular-nums text-[var(--accent-silver-brighter)]">
													{ciSummary.passRateLabel}
												</span>
											</div>
											<div className="mt-1.5 flex items-baseline gap-2 font-mono text-xs tabular-nums">
												<span className="text-[var(--accent-gold)] font-semibold">
													{ciRun.passed} pass
												</span>
												<span
													className={
														ciRun.failed > 0
															? "text-[var(--accent-copper)] font-semibold"
															: "text-[var(--accent-silver-muted)]"
													}
												>
													{ciRun.failed} fail
												</span>
												{ciRun.skipped > 0 && (
													<span className="text-[var(--accent-silver-muted)]">
														{ciRun.skipped} skip
													</span>
												)}
											</div>
											<div
												aria-hidden="true"
												className="mt-1.5 h-1.5 w-full rounded-sm bg-[var(--surface-control)] overflow-hidden flex"
											>
												<div
													className="h-full bg-[var(--accent-gold)] transition-all duration-300"
													style={{ width: `${ciSummary.passedPct}%` }}
												/>
												{ciSummary.failedPct > 0 && (
													<div
														className="h-full bg-[var(--accent-copper)] transition-all duration-300"
														style={{ width: `${ciSummary.failedPct}%` }}
													/>
												)}
												{ciSummary.skippedPct > 0 && (
													<div
														className="h-full bg-[var(--accent-silver-muted)]/50 transition-all duration-300"
														style={{ width: `${ciSummary.skippedPct}%` }}
													/>
												)}
											</div>
										</div>

										<div
											data-testid="ci-sync-alignment-card"
											className="rounded-lg border border-[var(--border-clover)] bg-[var(--surface-clover-secondary)] px-3 py-2"
										>
											<div className="text-[11px] text-[var(--accent-silver-muted)]">
												Sync Connection
											</div>
											<div className="mt-1 flex items-center gap-2">
												<SyncStatusIcon
													icon={resyncing ? "refresh-cw" : meta.icon}
													tone={resyncing ? "copper" : meta.tone}
													animate={resyncing || meta.animate}
													className="w-3.5 h-3.5"
												/>
												<span
													className={`text-xs font-semibold ${
														resyncing ? "text-[var(--accent-copper)]" : labelClass
													}`}
												>
													{resyncing
														? "Updating tests..."
														: status === "offline"
															? "Saved copy"
															: status === "reconnecting"
																? "Reconnecting..."
																: "Connected & up to date"}
												</span>
											</div>
											<div className="mt-0.5 font-mono text-[11px] tabular-nums text-[var(--accent-silver-muted)]">
												Synced {ciSyncedAge}
											</div>
										</div>
									</div>

									{/* Suite Pass/Fail Breakdown */}
									<div className="px-5 py-3.5 space-y-2.5">
										<div className="flex flex-wrap items-center justify-between gap-2">
											<div className="flex items-center gap-2">
												<FlaskConical
													className="w-3.5 h-3.5 text-[var(--accent-gold)] shrink-0"
													aria-hidden="true"
												/>
												<h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--accent-silver-brighter)]">
													Test Group Results ({ciRun.suites.length})
												</h3>
											</div>
											<div className="flex items-center gap-2">
												{ciRun.failed > 0 && (
													<div className="inline-flex items-center rounded-md border border-[var(--border-clover)] bg-[var(--surface-control)] p-0.5 text-[11px]">
														<button
															type="button"
															onClick={() => setCiSuiteFilter("all")}
															className={`px-2 py-0.5 rounded transition-colors cursor-pointer ${
																ciSuiteFilter === "all"
																	? "bg-[var(--surface-active)] text-[var(--accent-gold)] font-medium"
																	: "text-[var(--accent-silver-muted)] hover:text-[var(--accent-silver-brighter)]"
															}`}
														>
															All
														</button>
														<button
															type="button"
															onClick={() => setCiSuiteFilter("failed")}
															className={`px-2 py-0.5 rounded transition-colors cursor-pointer ${
																ciSuiteFilter === "failed"
																	? "bg-[var(--surface-active)] text-[var(--accent-copper)] font-medium"
																	: "text-[var(--accent-silver-muted)] hover:text-[var(--accent-silver-brighter)]"
															}`}
														>
															Failed ({ciRun.failed})
														</button>
													</div>
												)}
												<button
													type="button"
													data-testid="copy-ci-report-btn"
													onClick={() => void handleCopyCiReport()}
													className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-gold)] ${
														copiedCiReport
															? "border-[var(--accent-gold)] bg-[var(--surface-active)] text-[var(--accent-gold)]"
															: "border-[var(--border-clover)] bg-[var(--surface-control)] text-[var(--accent-silver-muted)] hover:text-[var(--accent-silver-brighter)] hover:border-[var(--border-clover-strong)]"
													}`}
												>
													{copiedCiReport ? (
														<>
															<Check className="w-3 h-3" aria-hidden="true" />
															<span>Copied</span>
														</>
													) : (
														<>
															<Copy className="w-3 h-3" aria-hidden="true" />
															<span>Copy CI Report</span>
														</>
													)}
												</button>
											</div>
										</div>

										<ol
											data-testid="ci-suite-breakdown-list"
											className="space-y-1.5 max-h-[14rem] overflow-y-auto pr-0.5"
										>
											{visibleCiSuites.map((suite) => {
												const hasFail = suite.failed > 0;
												const suiteTotal =
													suite.passed + suite.failed + suite.skipped;
												return (
													<li
														key={suite.id}
														data-testid="ci-suite-row"
														data-suite-status={hasFail ? "failed" : "passed"}
														className={`rounded-lg border px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs transition-colors ${
															hasFail
																? "border-[var(--border-copper)] bg-[var(--surface-critical)]/50"
																: "border-[var(--border-clover)] bg-[var(--surface-clover-secondary)] hover:border-[var(--border-clover-strong)]"
														}`}
													>
														<div className="flex items-center gap-2 min-w-0">
															{hasFail ? (
																<XCircle
																	className="w-3.5 h-3.5 text-[var(--accent-copper)] shrink-0"
																	aria-hidden="true"
																/>
															) : (
																<CheckCircle2
																	className="w-3.5 h-3.5 text-[var(--accent-gold)] shrink-0"
																	aria-hidden="true"
																/>
															)}
															<span className="font-medium text-[var(--accent-silver-brighter)] truncate">
																{suite.name}
															</span>
														</div>
														<div className="flex items-center gap-3 font-mono text-[11px] tabular-nums shrink-0">
															<span className="text-[var(--accent-gold)]">
																{suite.passed}/{suiteTotal} pass
															</span>
															{hasFail && (
																<span className="text-[var(--accent-copper)] font-semibold">
																	{suite.failed} fail
																</span>
															)}
															{suite.skipped > 0 && (
																<span className="text-[var(--accent-silver-muted)]">
																	{suite.skipped} skip
																</span>
															)}
															<span className="text-[var(--accent-silver-muted)] w-12 text-right">
																{formatResyncDuration(suite.durationMs)}
															</span>
														</div>
													</li>
												);
											})}
										</ol>
									</div>
								</div>
							)}

							{/* Footer */}
							<div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-t border-[var(--border-clover)] bg-[var(--surface-clover-dark)]/50">
								<div className="flex items-center gap-2">
									{onOpenQuickActions ? (
										<button
											type="button"
											onClick={() => {
												setModalOpen(false);
												onOpenQuickActions();
											}}
											className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-[var(--border-clover)] bg-[var(--surface-control)] text-xs text-[var(--accent-silver-muted)] hover:text-[var(--accent-silver-brighter)] hover:border-[var(--border-clover-strong)] transition-colors cursor-pointer"
										>
											<SlidersHorizontal
												className="w-3.5 h-3.5"
												aria-hidden="true"
											/>
											Quick Actions
										</button>
									) : (
										<span className="text-[11px] text-[var(--accent-silver-muted)]">
											Persisted in workspace pipeline state
										</span>
									)}
								</div>

								<div className="flex items-center gap-2">
									{onTriggerResync && (
										<button
											type="button"
											onClick={onTriggerResync}
											disabled={resyncing}
											data-testid="modal-resync-now-btn"
											className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-[var(--cta-bg)] text-[var(--cta-ink)] hover:bg-[var(--cta-hover)] transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
										>
											<RefreshCw
												className={`w-3.5 h-3.5 ${resyncing ? "animate-spin" : ""}`}
												aria-hidden="true"
											/>
											{resyncing ? "Re-syncing..." : "Re-sync Now"}
										</button>
									)}
									<button
										type="button"
										onClick={closeModal}
										className="px-3 py-1.5 rounded-md border border-[var(--border-clover)] bg-[var(--surface-control)] text-xs font-medium text-[var(--accent-silver)] hover:border-[var(--border-clover-strong)] hover:text-[var(--accent-silver-brighter)] transition-colors cursor-pointer"
									>
										Close
									</button>
								</div>
							</div>
						</div>
					</div>,
					document.body,
				)}
		</>
	);
}
