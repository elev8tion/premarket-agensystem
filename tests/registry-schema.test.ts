import { describe, expect, it } from "vitest";
import {
  validateExchangeRegistry,
  validateProviderRegistry,
  validateRepositoryConfig,
  validateSourceRegistry,
} from "../packages/contracts/src/index.js";
import { evidence, exchange, provider, registries, source } from "./fixtures.js";

const emptyPolicy = {
  schemaVersion: 1, registryFiles: ["config/registries/providers.json", "config/registries/sources.json", "config/registries/exchanges.json"],
  newEntryStatus: "candidate", requiredEvidenceKinds: { providers: ["primary-documentation", "legal-terms"], sources: ["primary-documentation"], exchanges: ["primary-documentation", "market-calendar"] },
  forbiddenUrlQueryKeys: ["token", "secret", "signature", "api_key", "apikey"],
  prohibitedArtifactExtensions: [".png"], requiredAttestations: ["independent-primary-research", "original-wording", "project-assigned-identifiers", "no-transferred-code-or-media", "no-secrets"],
};
const unresolved = { schemaVersion: 1, operatingMode: "paper-only", scoringScale: { minimum: 0, maximum: 5 }, criteria: [], decisions: [] };

function codes(issues: { code: string }[]) { return issues.map((item) => item.code); }

describe("registry contracts", () => {
  it("accepts all three empty registries", () => {
    const empty = registries();
    expect(validateProviderRegistry(empty.providers)).toEqual([]);
    expect(validateSourceRegistry(empty.sources)).toEqual([]);
    expect(validateExchangeRegistry(empty.exchanges)).toEqual([]);
  });

  it("accepts independently authored minimal fixtures", () => {
    expect(validateProviderRegistry(registries({ providers: [provider()] }).providers)).toEqual([]);
    expect(validateSourceRegistry(registries({ sources: [source()] }).sources)).toEqual([]);
    expect(validateExchangeRegistry(registries({ exchanges: [exchange()] }).exchanges)).toEqual([]);
  });

  it("rejects unknown properties and malformed neutral IDs", () => {
    const value = registries({ providers: [provider({ id: "vendor-one" as never })] }).providers as unknown as Record<string, unknown>;
    (value.entries as Record<string, unknown>[])[0]!.extra = true;
    const results = validateProviderRegistry(value);
    expect(codes(results)).toContain("schema.invalid");
    expect(results.length).toBeGreaterThanOrEqual(2);
  });

  it("rejects non-HTTPS, credential-bearing, secret-query, and impossible-date evidence", () => {
    const cases = [
      "http://docs.example.test/page",
      "https://user:pass@docs.example.test/page",
      "https://docs.example.test/page?accessToken=value",
    ];
    for (const url of cases) expect(validateProviderRegistry(registries({ providers: [provider({ evidence: [{ ...evidence(), url }] })] }).providers)).not.toEqual([]);
    expect(codes(validateProviderRegistry(registries({ providers: [provider({ lastReviewedOn: "2025-02-30" })] }).providers))).toContain("date.invalid");
  });

  it("rejects duplicate evidence IDs and capability codes", () => {
    const entry = provider({
      evidence: [evidence(), { ...evidence(), url: "https://other.example.test/page" }],
      capabilities: [
        { code: "paper-orders", availability: "available", environments: ["paper"], evidenceIds: ["evidence-0001"] },
        { code: "paper-orders", availability: "unavailable", environments: [], evidenceIds: ["evidence-0001"] },
      ],
    });
    const result = validateProviderRegistry(registries({ providers: [entry] }).providers);
    expect(codes(result)).toContain("evidence.id.duplicate");
    expect(codes(result)).toContain("provider.capability.duplicate");
  });

  it("rejects capability evidence references missing from the provider", () => {
    const entry = provider({ capabilities: [{ code: "paper-orders", availability: "available", environments: ["paper"], evidenceIds: ["evidence-9999"] }] });
    expect(codes(validateProviderRegistry(registries({ providers: [entry] }).providers))).toContain("provider.capability.evidence-missing");
  });

  it("rejects invalid host, country, time, currency, and timezone values", () => {
    expect(codes(validateSourceRegistry(registries({ sources: [source({ canonicalHosts: ["https://EXAMPLE.test/path"] })] }).sources))).toContain("source.host.invalid");
    expect(validateSourceRegistry(registries({ sources: [source({ coverage: { kind: "countries", countryCodes: ["usa" as never] } })] }).sources)).not.toEqual([]);
    expect(validateExchangeRegistry(registries({ exchanges: [exchange({ regularSessionLocal: { opensAt: "25:00", closesAt: "16:00" } })] }).exchanges)).not.toEqual([]);
    expect(validateExchangeRegistry(registries({ exchanges: [exchange({ currencyCode: "usd" as never })] }).exchanges)).not.toEqual([]);
    expect(codes(validateExchangeRegistry(registries({ exchanges: [exchange({ timezone: "Mars/Base" })] }).exchanges))).toContain("exchange.timezone.invalid");
  });

  it("rejects broken calendar-provider and official-source references", () => {
    const current = registries({ exchanges: [exchange()] });
    const report = validateRepositoryConfig({ ...current, decisions: unresolved, contributionPolicy: emptyPolicy });
    expect(codes(report.issues)).toContain("exchange.calendar-provider.missing");
    expect(codes(report.issues)).toContain("exchange.official-source.missing");
  });
});
