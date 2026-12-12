import type { HfCourseId } from "../../lib/hfLearnCatalog";

interface CourseCloverEmblemProps {
	courseId: HfCourseId;
}

/**
 * Bespoke geometric Clover Green (#36C66C) + Champagne Gold (#E5C98B) vector emblems
 * nested inside recessed obsidian icon wells — inspired by minimal black-and-green
 * botanical/geometric card iconography.
 */
export function CourseCloverEmblem({ courseId }: CourseCloverEmblemProps) {
	const renderGlyph = () => {
		switch (courseId) {
			case "llm-course":
				// Orbital interlocking rings (transformer self-attention)
				return (
					<>
						<ellipse
							cx="12"
							cy="20"
							rx="5.5"
							ry="10.5"
							stroke="var(--accent-clover)"
							strokeWidth="1.4"
						/>
						<ellipse
							cx="20"
							cy="20"
							rx="5.5"
							ry="10.5"
							stroke="var(--accent-clover)"
							strokeWidth="1.4"
							strokeOpacity="0.85"
						/>
						<ellipse
							cx="28"
							cy="20"
							rx="5.5"
							ry="10.5"
							stroke="var(--accent-clover)"
							strokeWidth="1.4"
						/>
						<circle cx="12" cy="9.5" r="1.6" fill="var(--accent-gold)" />
						<circle cx="28" cy="30.5" r="1.6" fill="var(--accent-gold)" />
					</>
				);
			case "agents-course":
				// 4-leaf geometric clover loop (Thought -> Action -> Observation -> Answer)
				return (
					<>
						<circle cx="16" cy="16" r="5.5" stroke="var(--accent-clover)" strokeWidth="1.4" />
						<circle cx="24" cy="16" r="5.5" stroke="var(--accent-clover)" strokeWidth="1.4" />
						<circle cx="16" cy="24" r="5.5" stroke="var(--accent-clover)" strokeWidth="1.4" />
						<circle cx="24" cy="24" r="5.5" stroke="var(--accent-clover)" strokeWidth="1.4" />
						<circle cx="20" cy="20" r="2.2" fill="var(--accent-gold)" />
					</>
				);
			case "context-course":
				// Layered geometric squares (progressive-disclosure context)
				return (
					<>
						<rect
							x="10"
							y="21"
							width="9"
							height="9"
							rx="1"
							fill="var(--accent-clover)"
							fillOpacity="0.85"
						/>
						<rect
							x="19"
							y="10"
							width="11"
							height="11"
							rx="1"
							fill="var(--accent-clover)"
						/>
						<circle cx="19" cy="21" r="1.8" fill="var(--accent-gold)" />
						<path
							d="M10 15V10H15"
							stroke="var(--accent-copper)"
							strokeWidth="1.4"
							strokeLinecap="round"
						/>
					</>
				);
			case "smol-course":
				// Compact faceted diamond within silver-copper frame
				return (
					<>
						<polygon
							points="20,8 31,20 20,32 9,20"
							stroke="var(--accent-clover)"
							strokeWidth="1.4"
							fill="var(--accent-clover)"
							fillOpacity="0.14"
						/>
						<polygon
							points="20,13 26,20 20,27 14,20"
							fill="var(--accent-clover)"
						/>
						<circle cx="20" cy="20" r="1.8" fill="var(--surface-obsidian)" />
					</>
				);
			case "diffusion-course":
				// Denoising concentric clover ripple
				return (
					<>
						<circle
							cx="20"
							cy="20"
							r="11.5"
							stroke="var(--accent-clover)"
							strokeWidth="1.2"
							strokeDasharray="2.5 3"
						/>
						<circle
							cx="20"
							cy="20"
							r="7.5"
							stroke="var(--accent-clover)"
							strokeWidth="1.5"
						/>
						<circle cx="20" cy="20" r="3.2" fill="var(--accent-gold)" />
						<circle cx="11" cy="12" r="1.2" fill="var(--accent-copper)" />
						<circle cx="29" cy="28" r="1.2" fill="var(--accent-copper)" />
					</>
				);
			case "computer-vision-course":
				// ViT 3x3 patch grid with focal clover cell
				return (
					<>
						<rect x="9" y="9" width="6" height="6" rx="1" stroke="var(--accent-clover)" strokeWidth="1.2" />
						<rect x="17" y="9" width="6" height="6" rx="1" fill="var(--accent-clover)" fillOpacity="0.35" />
						<rect x="25" y="9" width="6" height="6" rx="1" stroke="var(--accent-clover)" strokeWidth="1.2" />
						<rect x="9" y="17" width="6" height="6" rx="1" fill="var(--accent-clover)" fillOpacity="0.35" />
						<rect x="17" y="17" width="6" height="6" rx="1" fill="var(--accent-clover)" />
						<rect x="25" y="17" width="6" height="6" rx="1" fill="var(--accent-clover)" fillOpacity="0.35" />
						<rect x="9" y="25" width="6" height="6" rx="1" stroke="var(--accent-clover)" strokeWidth="1.2" />
						<rect x="17" y="25" width="6" height="6" rx="1" fill="var(--accent-clover)" fillOpacity="0.35" />
						<rect x="25" y="25" width="6" height="6" rx="1" stroke="var(--accent-gold)" strokeWidth="1.2" />
					</>
				);
			case "ml-for-3d-course":
				// Isometric wireframe cube with gold apex
				return (
					<>
						<polygon
							points="20,8 30,14 30,26 20,32 10,26 10,14"
							stroke="var(--accent-clover)"
							strokeWidth="1.4"
							fill="var(--accent-clover)"
							fillOpacity="0.1"
						/>
						<path
							d="M10 14L20 20L30 14M20 20V32"
							stroke="var(--accent-clover)"
							strokeWidth="1.4"
						/>
						<circle cx="20" cy="20" r="2" fill="var(--accent-gold)" />
					</>
				);
			case "audio-course":
				// Acoustic harmonic bars
				return (
					<>
						<line x1="10" y1="16" x2="10" y2="24" stroke="var(--accent-copper)" strokeWidth="2" strokeLinecap="round" />
						<line x1="15" y1="12" x2="15" y2="28" stroke="var(--accent-clover)" strokeWidth="2" strokeLinecap="round" />
						<line x1="20" y1="9" x2="20" y2="31" stroke="var(--accent-gold)" strokeWidth="2.2" strokeLinecap="round" />
						<line x1="25" y1="13" x2="25" y2="27" stroke="var(--accent-clover)" strokeWidth="2" strokeLinecap="round" />
						<line x1="30" y1="17" x2="30" y2="23" stroke="var(--accent-copper)" strokeWidth="2" strokeLinecap="round" />
					</>
				);
			case "robotics-course":
				// Articulated LeRobot kinematic linkage
				return (
					<>
						<path
							d="M11 29L18 19L27 14"
							stroke="var(--accent-clover)"
							strokeWidth="1.8"
							strokeLinecap="round"
							strokeLinejoin="round"
						/>
						<path
							d="M27 14L31 11M27 14L31 17"
							stroke="var(--accent-gold)"
							strokeWidth="1.5"
							strokeLinecap="round"
						/>
						<circle cx="11" cy="29" r="2.6" fill="var(--accent-clover)" />
						<circle cx="18" cy="19" r="2.2" fill="var(--accent-gold)" />
						<circle cx="27" cy="14" r="2" fill="var(--accent-clover)" />
					</>
				);
			case "deep-rl-course":
				// Ascending reward curve with gold peak
				return (
					<>
						<path
							d="M9 28C13 28 15 21 19 20C23 19 25 12 31 11"
							stroke="var(--accent-clover)"
							strokeWidth="1.8"
							strokeLinecap="round"
						/>
						<line
							x1="9"
							y1="14"
							x2="31"
							y2="14"
							stroke="var(--accent-copper)"
							strokeWidth="1.1"
							strokeDasharray="2.5 2.5"
						/>
						<circle cx="31" cy="11" r="2.3" fill="var(--accent-gold)" />
					</>
				);
			case "ml-games-course":
				// Isometric directional diamond pad
				return (
					<>
						<rect
							x="17"
							y="9"
							width="6"
							height="6"
							rx="1.2"
							fill="var(--accent-clover)"
						/>
						<rect
							x="17"
							y="25"
							width="6"
							height="6"
							rx="1.2"
							fill="var(--accent-clover)"
							fillOpacity="0.65"
						/>
						<rect
							x="9"
							y="17"
							width="6"
							height="6"
							rx="1.2"
							fill="var(--accent-clover)"
							fillOpacity="0.65"
						/>
						<rect
							x="25"
							y="17"
							width="6"
							height="6"
							rx="1.2"
							fill="var(--accent-gold)"
						/>
					</>
				);
			case "cookbook":
				// Twin open blueprint leaves
				return (
					<>
						<path
							d="M9 12C13 10 17 11 20 14C23 11 27 10 31 12V28C27 26 23 27 20 30C17 27 13 26 9 28V12Z"
							stroke="var(--accent-clover)"
							strokeWidth="1.4"
							fill="var(--accent-clover)"
							fillOpacity="0.12"
							strokeLinejoin="round"
						/>
						<line x1="20" y1="14" x2="20" y2="30" stroke="var(--accent-gold)" strokeWidth="1.4" />
					</>
				);
		}
	};

	return (
		<div
			className="clover-emblem-well w-10 h-10 rounded-none bg-[var(--surface-control)] border border-[var(--border-clover-strong)] flex items-center justify-center shrink-0"
			aria-hidden="true"
		>
			<svg viewBox="0 0 40 40" className="w-8 h-8" fill="none">
				{renderGlyph()}
			</svg>
		</div>
	);
}
