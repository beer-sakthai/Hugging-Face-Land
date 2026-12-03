import { useState } from "react";
import { Compass } from "lucide-react";

interface ResilientMediaProps {
	src: string;
	alt: string;
	caption?: string;
	className?: string;
	imgClassName?: string;
}

export function ResilientMedia({
	src,
	alt,
	caption,
	className = "",
	imgClassName = "",
}: ResilientMediaProps) {
	const [failed, setFailed] = useState(false);

	if (failed) {
		return (
			<div
				className={`relative overflow-hidden bg-gradient-to-br from-[#1B2430] via-[#273444] to-[#11161D] text-white flex flex-col items-center justify-center p-6 text-center ${className}`}
				role="img"
				aria-label={alt}
			>
				<Compass className="w-8 h-8 text-white/70 mb-2" aria-hidden="true" />
				<p className="text-sm font-medium text-white/90 max-w-xs">{caption || alt}</p>
			</div>
		);
	}

	return (
		<div className={`relative overflow-hidden bg-[#18202B] ${className}`}>
			<img
				src={src}
				alt={alt}
				referrerPolicy="no-referrer"
				onError={() => setFailed(true)}
				className={`w-full h-full object-cover ${imgClassName}`}
			/>
			{caption && (
				<div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent px-4 sm:px-5 pt-12 pb-3.5">
					<p className="text-xs sm:text-sm font-medium leading-snug text-white/95">
						{caption}
					</p>
				</div>
			)}
		</div>
	);
}
