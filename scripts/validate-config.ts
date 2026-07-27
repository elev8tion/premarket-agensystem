import { readFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import {
  validateAddedEntries,
  validateRepositoryConfig,
  type ContributionPolicy,
  type RepositoryConfig,
  type ValidatedRegistries,
  type ValidationIssue,
} from "../packages/contracts/src/index.js";
import { checkSchemas } from "./generate-schemas.js";

const paths = {
  providers: "config/registries/providers.json",
  sources: "config/registries/sources.json",
  exchanges: "config/registries/exchanges.json",
  decisions: "config/decisions/integration-matrix.json",
  contributionPolicy: "config/contribution-policy.json",
} as const;

async function readJson(relativePath: string): Promise<unknown> {
  try {
    return JSON.parse(await readFile(resolve(process.cwd(), relativePath), "utf8"));
  } catch {
    throw new Error(`Cannot read or parse '${relativePath}'.`);
  }
}

async function loadCurrent(): Promise<RepositoryConfig> {
  const [providers, sources, exchanges, decisions, contributionPolicy] = await Promise.all([
    readJson(paths.providers), readJson(paths.sources), readJson(paths.exchanges),
    readJson(paths.decisions), readJson(paths.contributionPolicy),
  ]);
  return { providers, sources, exchanges, decisions, contributionPolicy };
}

function git(args: readonly string[]): string {
  return execFileSync("git", [...args], { cwd: process.cwd(), encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
}

function loadBaseRegistries(ref: string): ValidatedRegistries {
  git(["rev-parse", "--verify", `${ref}^{commit}`]);
  const load = <T extends keyof ValidatedRegistries>(path: string, registryType: T): ValidatedRegistries[T] => {
    const trackedPath = git(["ls-tree", "--name-only", ref, "--", path]).trim();
    if (!trackedPath) return { schemaVersion: 1, registryType, entries: [] } as unknown as ValidatedRegistries[T];
    const raw = git(["show", `${ref}:${path}`]);
    try {
      return JSON.parse(raw) as ValidatedRegistries[T];
    } catch {
      throw new Error(`Base revision contains invalid JSON at '${path}'.`);
    }
  };
  return {
    providers: load(paths.providers, "providers"),
    sources: load(paths.sources, "sources"),
    exchanges: load(paths.exchanges, "exchanges"),
  };
}

function printIssues(issues: readonly ValidationIssue[]): void {
  for (const item of issues) console.error(`${item.path} [${item.code}] ${item.message}`);
}

function parseArguments(args: readonly string[]): { contribution: boolean; requireResolved: boolean; baseRef?: string } {
  let contribution = false;
  let requireResolved = false;
  let baseRef: string | undefined;
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (arg === "--") continue;
    if (arg === "--contribution") contribution = true;
    else if (arg === "--require-resolved") requireResolved = true;
    else if (arg === "--base-ref") {
      const value = args[index + 1];
      if (!value) throw new Error("--base-ref requires a revision");
      if (value.startsWith("-") || /[\r\n\0]/u.test(value)) throw new Error("--base-ref contains unsafe characters");
      baseRef = value;
      index += 1;
    } else throw new Error(`unknown argument '${arg}'`);
  }
  if (contribution && !baseRef) throw new Error("--contribution requires --base-ref <revision>");
  if (!contribution && baseRef) throw new Error("--base-ref is only valid with --contribution");
  if (contribution && requireResolved) throw new Error("--contribution and --require-resolved cannot be combined");
  return { contribution, requireResolved, ...(baseRef === undefined ? {} : { baseRef }) };
}

async function main(): Promise<void> {
  let options: ReturnType<typeof parseArguments>;
  try { options = parseArguments(process.argv.slice(2)); }
  catch (error) {
    console.error(`Usage error: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 2;
    return;
  }
  try {
    const current = await loadCurrent();
    const report = validateRepositoryConfig(current, { requireResolved: options.requireResolved });
    const schemaDrift = await checkSchemas();
    const issues = [...report.issues];
    for (const path of schemaDrift) issues.push({ code: "schema.drift", path: `/${path}`, message: "Regenerate and commit this schema." });
    if (options.contribution && issues.length === 0) {
      const base = loadBaseRegistries(options.baseRef!);
      const changedFiles = git(["diff", "--name-status", options.baseRef!, "--"]).split(/\r?\n/u).filter(Boolean).map((line) => {
        const fields = line.split("\t");
        const status = fields[0] ?? "";
        const path = fields.length > 2 ? fields[fields.length - 1]! : fields[1] ?? "";
        return { status: status.startsWith("D") ? "D" : status, path };
      });
      issues.push(...validateAddedEntries(
        base,
        { providers: current.providers, sources: current.sources, exchanges: current.exchanges } as ValidatedRegistries,
        current.contributionPolicy as ContributionPolicy,
        changedFiles,
      ));
    }
    issues.sort((a, b) => a.path < b.path ? -1 : a.path > b.path ? 1 : a.code < b.code ? -1 : a.code > b.code ? 1 : 0);
    if (issues.length) {
      printIssues(issues);
      process.exitCode = 1;
      return;
    }
    if (options.contribution) console.log("Contribution validation passed.");
    else if (options.requireResolved) console.log("Repository configuration is valid and all 5 decisions are selected.");
    else console.log("Repository configuration is valid; 5 unresolved decisions are permitted before readiness.");
  } catch (error) {
    const message = error instanceof Error ? error.message.split("\n")[0] : String(error);
    console.error(`Configuration validation could not run: ${message}`);
    process.exitCode = 2;
  }
}

main();
