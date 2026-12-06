import test from "node:test";
import assert from "node:assert/strict";
import { copyTextToClipboard } from "./clipboard";

function stubGlobal(key: "window" | "navigator" | "document", value: unknown) {
	const desc = Object.getOwnPropertyDescriptor(globalThis, key);
	Object.defineProperty(globalThis, key, {
		configurable: true,
		writable: true,
		value,
	});
	return () => {
		if (desc) {
			Object.defineProperty(globalThis, key, desc);
		} else {
			delete (globalThis as Record<string, unknown>)[key];
		}
	};
}

test("copyTextToClipboard returns false in SSR environments without window", async (t) => {
	const restoreWindow = stubGlobal("window", undefined);
	t.after(restoreWindow);

	const result = await copyTextToClipboard("hello");
	assert.equal(result, false);
});

test("copyTextToClipboard uses navigator.clipboard.writeText when available", async (t) => {
	let writtenText = "";
	const restoreWindow = stubGlobal("window", {});
	const restoreNav = stubGlobal("navigator", {
		clipboard: {
			writeText: async (text: string) => {
				writtenText = text;
			},
		},
	});
	t.after(() => {
		restoreNav();
		restoreWindow();
	});

	const result = await copyTextToClipboard("pipeline-log-entry");
	assert.equal(result, true);
	assert.equal(writtenText, "pipeline-log-entry");
});

test("copyTextToClipboard falls back to textarea + execCommand when Clipboard API rejects", async (t) => {
	let appendedNode: unknown = null;
	let removedNode: unknown = null;
	let focusRestored = false;
	let selectedRange: [number, number] | null = null;
	let execCommandArg = "";

	const fakeTextarea = {
		value: "",
		style: {} as Record<string, string>,
		setAttribute: () => {},
		select: () => {},
		setSelectionRange: (start: number, end: number) => {
			selectedRange = [start, end];
		},
	};

	const restoreWindow = stubGlobal("window", {});
	const restoreNav = stubGlobal("navigator", {
		clipboard: {
			writeText: async () => {
				throw new Error("Permission denied");
			},
		},
	});
	const restoreDoc = stubGlobal("document", {
		activeElement: {
			focus: () => {
				focusRestored = true;
			},
		},
		createElement: () => fakeTextarea,
		body: {
			appendChild: (node: unknown) => {
				appendedNode = node;
			},
			removeChild: (node: unknown) => {
				removedNode = node;
			},
		},
		execCommand: (cmd: string) => {
			execCommandArg = cmd;
			return true;
		},
	});
	t.after(() => {
		restoreDoc();
		restoreNav();
		restoreWindow();
	});

	const ok = await copyTextToClipboard("fallback-payload");
	assert.equal(ok, true);
	assert.equal(fakeTextarea.value, "fallback-payload");
	assert.deepEqual(selectedRange, [0, "fallback-payload".length]);
	assert.equal(execCommandArg, "copy");
	assert.equal(appendedNode, fakeTextarea);
	assert.equal(removedNode, fakeTextarea);
	assert.equal(focusRestored, true);
});

test("copyTextToClipboard cleans up textarea and returns false when execCommand throws", async (t) => {
	let removed = false;
	const fakeTextarea = {
		value: "",
		style: {} as Record<string, string>,
		setAttribute: () => {},
		select: () => {},
		setSelectionRange: () => {},
	};

	const restoreWindow = stubGlobal("window", {});
	const restoreNav = stubGlobal("navigator", {});
	const restoreDoc = stubGlobal("document", {
		activeElement: null,
		createElement: () => fakeTextarea,
		body: {
			appendChild: () => {},
			removeChild: () => {
				removed = true;
			},
		},
		execCommand: () => {
			throw new Error("execCommand unavailable");
		},
	});
	t.after(() => {
		restoreDoc();
		restoreNav();
		restoreWindow();
	});

	const ok = await copyTextToClipboard("fail-gracefully");
	assert.equal(ok, false);
	assert.equal(removed, true);
});
