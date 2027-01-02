import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { randomBytes } from "node:crypto";
import fs from "node:fs";
import net, { type AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import { fileURLToPath } from "node:url";

// Boots the real server.ts entrypoint so route wiring and the WebSocket upgrade
// handler are exercised exactly as they run in production.
const SERVER_ENTRY = fileURLToPath(new URL("../../server.ts", import.meta.url));

let child: ChildProcess;
let tempDir: string;
let port: number;
let output = "";

async function getFreePort(): Promise<number> {
	const probe = net.createServer();
	await new Promise<void>((resolve) => probe.listen(0, "127.0.0.1", resolve));
	const free = (probe.address() as AddressInfo).port;
	await new Promise<void>((resolve) => probe.close(() => resolve()));
	return free;
}

function request(
	method: string,
	route: string,
	body?: unknown,
): Promise<Response> {
	return fetch(`http://127.0.0.1:${port}${route}`, {
		method,
		headers: { "Content-Type": "application/json" },
		body: body === undefined ? undefined : JSON.stringify(body),
		signal: AbortSignal.timeout(5_000),
	});
}

/** Sends a raw upgrade request (plus an optional frame) and waits for the server to close it. */
function rawUpgrade(target: string, frameAfterUpgrade?: Buffer): Promise<string> {
	return new Promise((resolve, reject) => {
		const socket = net.connect(port, "127.0.0.1");
		let received = "";
		let frameSent = false;
		socket.setTimeout(5_000, () => {
			socket.destroy();
			reject(new Error(`Server left the upgrade for ${target} open`));
		});
		socket.on("connect", () => {
			socket.write(
				[
					`GET ${target} HTTP/1.1`,
					"Host: localhost",
					"Connection: Upgrade",
					"Upgrade: websocket",
					"Sec-WebSocket-Version: 13",
					`Sec-WebSocket-Key: ${randomBytes(16).toString("base64")}`,
					"",
					"",
				].join("\r\n"),
			);
		});
		socket.on("data", (chunk) => {
			received += chunk.toString("latin1");
			if (frameAfterUpgrade && !frameSent && received.includes("\r\n\r\n")) {
				frameSent = true;
				socket.write(frameAfterUpgrade);
			}
		});
		socket.on("error", () => {
			// A reset is an acceptable way for the server to refuse the connection.
		});
		socket.on("close", () => resolve(received));
	});
}

async function assertServerAlive(): Promise<void> {
	// Give an uncaught exception time to terminate the process before probing it.
	await new Promise((resolve) => setTimeout(resolve, 100));
	assert.equal(child.exitCode, null, `server exited:\n${output}`);
	assert.equal((await request("GET", "/api/system/health")).status, 200);
}

describe("server.ts hardening", () => {
	before(async () => {
		port = await getFreePort();
		// Running from a temp directory keeps .data/ and .env out of the checkout.
		tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "server-hardening-"));
		child = spawn(
			process.execPath,
			["--import", import.meta.resolve("tsx"), SERVER_ENTRY],
			{
				cwd: tempDir,
				env: {
					PATH: process.env.PATH,
					NODE_ENV: "production",
					PORT: String(port),
				},
				stdio: ["ignore", "pipe", "pipe"],
			},
		);
		child.stdout?.on("data", (chunk) => (output += String(chunk)));
		child.stderr?.on("data", (chunk) => (output += String(chunk)));

		const deadline = Date.now() + 30_000;
		while (!output.includes("listening on")) {
			assert.equal(child.exitCode, null, `server failed to start:\n${output}`);
			assert.ok(Date.now() < deadline, `server start timed out:\n${output}`);
			await new Promise((resolve) => setTimeout(resolve, 50));
		}
	});

	after(async () => {
		if (child.exitCode === null && child.signalCode === null) {
			const exited = new Promise((resolve) => child.once("exit", resolve));
			child.kill("SIGKILL");
			await exited;
		}
		fs.rmSync(tempDir, { recursive: true, force: true });
	});

	it("rejects unknown checklist items without storing them", async () => {
		for (const itemId of ["not-a-real-item", "__proto__", "toString"]) {
			const res = await request("PATCH", "/api/hf/checklist", {
				itemId,
				done: true,
			});
			assert.equal(res.status, 404, itemId);
		}
		const ok = await request("PATCH", "/api/hf/checklist", {
			itemId: "t1-hub",
			done: true,
		});
		assert.equal(ok.status, 200);
		const { checklistState } = (await ok.json()) as {
			checklistState: Record<string, boolean>;
		};
		assert.equal(checklistState["t1-hub"], true);
		assert.equal(Object.hasOwn(checklistState, "not-a-real-item"), false);
	});

	it("rejects bias checklist ids inherited from Object.prototype", async () => {
		const inherited = await request("PATCH", "/api/course/bias-checklist", {
			id: "toString",
			checked: true,
		});
		assert.equal(inherited.status, 400);
		const ok = await request("PATCH", "/api/course/bias-checklist", {
			id: "model-card",
			checked: true,
		});
		assert.equal(ok.status, 200);
	});

	it("keeps only answers to known questions of the submitted assessment", async () => {
		const res = await request("POST", "/api/course/quiz", {
			assessment: "quick-quiz",
			answers: { "qq-1": 1, "made-up": 2, constructor: 3 },
			submitted: false,
		});
		assert.equal(res.status, 200);
		const { courseState } = (await res.json()) as {
			courseState: { quickQuizAnswers: Record<string, number> };
		};
		assert.deepEqual(courseState.quickQuizAnswers, { "qq-1": 1 });
	});

	it("only records overrides for pull requests and checks that exist", async () => {
		const { sliceWorkItemsIntoPRs } = await import("../lib/patchingEngine");
		const bootstrap = (await (await request("GET", "/api/bootstrap")).json()) as {
			tasks: Parameters<typeof sliceWorkItemsIntoPRs>[0];
			prStrategy: Parameters<typeof sliceWorkItemsIntoPRs>[1];
			maxLoc: number;
		};
		const [pr] = sliceWorkItemsIntoPRs(
			bootstrap.tasks,
			bootstrap.prStrategy,
			bootstrap.maxLoc,
		);
		const checkId = pr.checklist[0].id;

		const unknownPr = await request("PATCH", "/api/release/prs/nope", {
			status: "merged",
		});
		assert.equal(unknownPr.status, 404);

		// An unknown check must not leave the status half applied.
		const unknownCheck = await request("PATCH", `/api/release/prs/${pr.id}`, {
			status: "merged",
			checkId: "nope",
			done: true,
		});
		assert.equal(unknownCheck.status, 404);

		const ok = await request("PATCH", `/api/release/prs/${pr.id}`, {
			checkId,
			done: true,
		});
		assert.equal(ok.status, 200);
		assert.deepEqual(await ok.json(), {
			prStatusOverrides: {},
			prChecklistOverrides: { [checkId]: true },
		});
	});

	it("survives malformed WebSocket upgrade targets", async () => {
		for (const target of ["//", "http://[", "/ws", "/ws?instanceId=missing"]) {
			assert.equal(await rawUpgrade(target), "", target);
		}
		await assertServerAlive();
	});

	it("survives protocol-violating frames on an open WebSocket", async () => {
		const started = await request("POST", "/api/workflow/start", {});
		const { instanceId } = (await started.json()) as { instanceId: string };
		// RFC 6455 requires client frames to be masked; this one is not.
		const unmaskedFrame = Buffer.from([0x81, 0x01, 0x61]);
		const response = await rawUpgrade(
			`/ws?instanceId=${instanceId}`,
			unmaskedFrame,
		);
		assert.match(response, /^HTTP\/1\.1 101 /);
		await assertServerAlive();
	});

	it("rate limits hf-design requests before token verification", async () => {
		const first = await request("GET", "/api/hf-design/projects");
		assert.equal(first.status, 401);
		const limit = Number(first.headers.get("x-ratelimit-limit"));
		assert.ok(limit > 0, "limiter should run ahead of authentication");

		const statuses = await Promise.all(
			Array.from({ length: limit }, async () =>
				(await request("GET", "/api/hf-design/projects")).status,
			),
		);
		assert.equal(statuses.filter((status) => status === 401).length, limit - 1);
		assert.equal(statuses.filter((status) => status === 429).length, 1);
	});

	it("rate limits database health probes but never plain health checks", async () => {
		const first = await request("GET", "/api/system/health?probeDb=1");
		assert.equal(first.status, 200);
		const limit = Number(first.headers.get("x-ratelimit-limit"));
		assert.ok(limit > 0, "database probes should be rate limited");

		for (let i = 1; i < limit; i += 1) {
			await request("GET", "/api/system/health?probeDb=1");
		}
		const limited = await request("GET", "/api/system/health?probeDb=1");
		assert.equal(limited.status, 429);
		assert.equal((await request("GET", "/api/system/health")).status, 200);
	});
});
