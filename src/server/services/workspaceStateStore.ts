import crypto from "crypto";
import fs from "fs";
import path from "path";

export const WORKSPACE_NAMESPACES = [
  "quick-actions",
  "dashboard-migration",
  "design-docs",
  "hf-ecosystem",
] as const;

export type WorkspaceNamespace = (typeof WORKSPACE_NAMESPACES)[number];

const ALLOWED_NAMESPACES = new Set<string>(WORKSPACE_NAMESPACES);
const SAFE_NAMESPACE_PATTERN = /^[a-z0-9-]+$/;

interface PersistedEnvelope<T> {
  version: number;
  updatedAt: string;
  data: T;
}

export interface NamespaceDiagnostics {
  exists: boolean;
  updatedAt: string | null;
  sizeBytes: number;
}

export interface WorkspaceStoreDiagnostics {
  writable: boolean;
  namespaces: Record<WorkspaceNamespace, NamespaceDiagnostics>;
}

export interface WorkspaceStateStore {
  load<T>(
    namespace: WorkspaceNamespace,
    fallback: () => T,
    validate?: (candidate: unknown) => candidate is T
  ): T;
  save<T>(namespace: WorkspaceNamespace, data: T): boolean;
  clear(namespace: WorkspaceNamespace): void;
  getDiagnostics(): WorkspaceStoreDiagnostics;
}

function assertSafePath(resolvedBase: string, candidatePath: string): string {
  const resolvedCandidate = path.resolve(candidatePath);
  const basePrefix = resolvedBase.endsWith(path.sep)
    ? resolvedBase
    : `${resolvedBase}${path.sep}`;
  if (!resolvedCandidate.startsWith(basePrefix)) {
    throw new Error("Refused to access storage path outside workspace data boundary.");
  }
  return resolvedCandidate;
}

export function resolveSafeNamespaceFile(
  baseDir: string,
  namespace: string
): string {
  if (!ALLOWED_NAMESPACES.has(namespace) || !SAFE_NAMESPACE_PATTERN.test(namespace)) {
    throw new Error(`Invalid workspace storage namespace: ${namespace}`);
  }
  const resolvedBase = path.resolve(baseDir);
  return assertSafePath(resolvedBase, path.join(resolvedBase, `${namespace}.json`));
}

export function createWorkspaceStateStore(baseDir?: string): WorkspaceStateStore {
  const resolvedBase = path.resolve(baseDir ?? path.join(process.cwd(), ".data"));

  function ensureDirectory(): void {
    fs.mkdirSync(resolvedBase, { recursive: true, mode: 0o700 });
  }

  function load<T>(
    namespace: WorkspaceNamespace,
    fallback: () => T,
    validate?: (candidate: unknown) => candidate is T
  ): T {
    const targetPath = resolveSafeNamespaceFile(resolvedBase, namespace);
    if (!fs.existsSync(targetPath)) {
      return fallback();
    }

    try {
      const raw = fs.readFileSync(targetPath, "utf8");
      const parsed = JSON.parse(raw) as Partial<PersistedEnvelope<unknown>>;
      if (
        !parsed ||
        typeof parsed !== "object" ||
        parsed.version !== 1 ||
        !("data" in parsed)
      ) {
        console.warn(`[workspaceStateStore] Invalid envelope for ${namespace}; using defaults.`);
        return fallback();
      }

      if (validate && !validate(parsed.data)) {
        console.warn(`[workspaceStateStore] Validation failed for ${namespace}; using defaults.`);
        return fallback();
      }

      return parsed.data as T;
    } catch (error) {
      console.warn(
        `[workspaceStateStore] Failed reading ${namespace}; falling back to defaults:`,
        error instanceof Error ? error.message : String(error)
      );
      return fallback();
    }
  }

  function save<T>(namespace: WorkspaceNamespace, data: T): boolean {
    const targetPath = resolveSafeNamespaceFile(resolvedBase, namespace);
    const tmpName = `.${namespace}.${process.pid}.${crypto.randomBytes(6).toString("hex")}.tmp`;
    const tmpPath = assertSafePath(resolvedBase, path.join(resolvedBase, tmpName));

    try {
      ensureDirectory();
      const envelope: PersistedEnvelope<T> = {
        version: 1,
        updatedAt: new Date().toISOString(),
        data,
      };
      const serialized = JSON.stringify(envelope, null, 2);
      fs.writeFileSync(tmpPath, serialized, { encoding: "utf8", mode: 0o600 });
      fs.renameSync(tmpPath, targetPath);
      return true;
    } catch (error) {
      try {
        if (fs.existsSync(tmpPath)) {
          fs.rmSync(tmpPath, { force: true });
        }
      } catch {
        // Ignore temp file cleanup errors.
      }
      console.error(
        `[workspaceStateStore] Failed persisting ${namespace}:`,
        error instanceof Error ? error.message : String(error)
      );
      return false;
    }
  }

  function clear(namespace: WorkspaceNamespace): void {
    const targetPath = resolveSafeNamespaceFile(resolvedBase, namespace);
    try {
      if (fs.existsSync(targetPath)) {
        fs.rmSync(targetPath, { force: true });
      }
    } catch (error) {
      console.error(
        `[workspaceStateStore] Failed clearing ${namespace}:`,
        error instanceof Error ? error.message : String(error)
      );
    }
  }

  function getDiagnostics(): WorkspaceStoreDiagnostics {
    let writable: boolean;
    try {
      ensureDirectory();
      fs.accessSync(resolvedBase, fs.constants.W_OK);
      writable = true;
    } catch {
      writable = false;
    }

    const namespaces = {} as Record<WorkspaceNamespace, NamespaceDiagnostics>;
    for (const namespace of WORKSPACE_NAMESPACES) {
      const targetPath = resolveSafeNamespaceFile(resolvedBase, namespace);
      try {
        const stat = fs.statSync(targetPath);
        namespaces[namespace] = {
          exists: true,
          updatedAt: stat.mtime.toISOString(),
          sizeBytes: stat.size,
        };
      } catch {
        namespaces[namespace] = {
          exists: false,
          updatedAt: null,
          sizeBytes: 0,
        };
      }
    }

    return {
      writable,
      namespaces,
    };
  }

  return {
    load,
    save,
    clear,
    getDiagnostics,
  };
}

export const workspaceStateStore = createWorkspaceStateStore();
