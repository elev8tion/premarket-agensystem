import { readFile, mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import {
  ProviderRegistrySchema,
  SourceRegistrySchema,
  ExchangeRegistrySchema,
  DecisionMatrixSchema,
  ContributionPolicySchema,
} from "../packages/contracts/src/index.js";

const schemaDocuments = {
  "provider-registry.schema.json": ProviderRegistrySchema,
  "source-registry.schema.json": SourceRegistrySchema,
  "exchange-registry.schema.json": ExchangeRegistrySchema,
  "decision-matrix.schema.json": DecisionMatrixSchema,
  "contribution-policy.schema.json": ContributionPolicySchema,
} as const;

const compareStrings = (left: string, right: string): number => left < right ? -1 : left > right ? 1 : 0;

function recursivelySorted(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(recursivelySorted);
  if (value !== null && typeof value === "object") {
    return Object.fromEntries(Object.entries(value as Record<string, unknown>)
      .sort(([left], [right]) => compareStrings(left, right))
      .map(([key, child]) => [key, recursivelySorted(child)]));
  }
  return value;
}

export function generateSchemas(): Record<string, string> {
  return Object.fromEntries(Object.entries(schemaDocuments).map(([name, schema]) => [
    name,
    `${JSON.stringify(recursivelySorted(schema), null, 2)}\n`,
  ]));
}

export async function checkSchemas(root = process.cwd()): Promise<string[]> {
  const drift: string[] = [];
  for (const [name, generated] of Object.entries(generateSchemas())) {
    try {
      const committed = await readFile(resolve(root, "schemas", name), "utf8");
      if (committed !== generated) drift.push(`schemas/${name}`);
    } catch {
      drift.push(`schemas/${name}`);
    }
  }
  return drift.sort();
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  if (args.some((arg) => arg !== "--check")) {
    console.error("Usage: tsx scripts/generate-schemas.ts [--check]");
    process.exitCode = 2;
    return;
  }
  if (args.includes("--check")) {
    const drift = await checkSchemas();
    if (drift.length) {
      for (const file of drift) console.error(`${file}: generated schema differs from the committed file`);
      process.exitCode = 1;
    } else console.log("Schemas are synchronized (5 files).");
    return;
  }
  await mkdir(resolve(process.cwd(), "schemas"), { recursive: true });
  for (const [name, contents] of Object.entries(generateSchemas())) await writeFile(resolve(process.cwd(), "schemas", name), contents);
  console.log("Wrote 5 schemas.");
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error: unknown) => {
    console.error(`Schema generation failed: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 2;
  });
}
