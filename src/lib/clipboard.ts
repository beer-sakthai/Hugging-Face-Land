export async function copyTextToClipboard(text: string): Promise<boolean> {
	if (typeof window === "undefined") return false;

	if (navigator.clipboard?.writeText) {
		try {
			await navigator.clipboard.writeText(text);
			return true;
		} catch {
			// Fall through to legacy textarea copy for sandboxed iframes or non-HTTPS contexts
		}
	}

	if (typeof document === "undefined") return false;
	const textarea = document.createElement("textarea");
	textarea.value = text;
	textarea.setAttribute("readonly", "true");
	textarea.style.position = "fixed";
	textarea.style.opacity = "0";
	textarea.style.pointerEvents = "none";
	textarea.style.left = "-9999px";
	document.body.appendChild(textarea);

	const previousActive = document.activeElement as HTMLElement | null;
	textarea.select();
	textarea.setSelectionRange(0, text.length);

	let copied: boolean;
	try {
		copied = document.execCommand("copy");
	} catch {
		copied = false;
	} finally {
		document.body.removeChild(textarea);
		previousActive?.focus?.();
	}

	return copied;
}
