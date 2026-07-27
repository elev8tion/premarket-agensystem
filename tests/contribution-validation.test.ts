import { describe, expect, it } from "vitest";
import { validateAddedEntries, validateContributionPolicy } from "../packages/contracts/src/index.js";
import { evidence, exchange, policy, provider, registries } from "./fixtures.js";

const eligibleProvider = () => provider({
  evidence: [evidence(), evidence("evidence-0002", "operator-terms")],
});
const codes = (issues: { code: string }[]) => issues.map((item) => item.code);

describe("contribution policy", () => {
  it("accepts a new candidate with required evidence", () => {
    expect(validateAddedEntries(registries(), registries({ providers: [eligibleProvider()] }), policy)).toEqual([]);
  });

  it("rejects a newly approved entry", () => {
    const current = registries({ providers: [eligibleProvider()] });
    current.providers.entries[0]!.status = "approved";
    expect(codes(validateAddedEntries(registries(), current, policy))).toContain("contribution.status");
  });

  it("rejects duplicated IDs and reassignment of an existing identity", () => {
    const entry = eligibleProvider();
    expect(codes(validateAddedEntries(registries(), registries({ providers: [entry, { ...entry, displayName: "Another Record" }] }), policy))).toContain("contribution.id.duplicate");

    const reassigned = { ...entry, operatorName: "Different Fictional Operator" };
    expect(codes(validateAddedEntries(registries({ providers: [entry] }), registries({ providers: [reassigned] }), policy))).toContain("contribution.id.identity-changed");
  });

  it("rejects missing required evidence categories", () => {
    const current = registries({ providers: [provider()] });
    expect(codes(validateAddedEntries(registries(), current, policy))).toContain("contribution.evidence.required");
  });

  it("rejects secret-like URL query keys", () => {
    const current = registries({ providers: [eligibleProvider()] });
    current.providers.entries[0]!.evidence[0]!.url = "https://docs.example.test/page?Api_Key=value";
    expect(codes(validateAddedEntries(registries(), current, policy))).toContain("evidence.url.secret-query");
  });

  it("rejects added binary artifacts only in a registry-focused contribution", () => {
    const changed = [{ status: "M", path: "config/registries/providers.json" }, { status: "A", path: "research/screenshot.PNG" }];
    expect(codes(validateAddedEntries(registries(), registries({ providers: [eligibleProvider()] }), policy, changed))).toContain("contribution.artifact.prohibited");
    expect(codes(validateAddedEntries(registries(), registries(), policy, [{ status: "A", path: "web/original.png" }]))).not.toContain("contribution.artifact.prohibited");
    expect(codes(validateAddedEntries(registries(), registries(), policy, [{ status: "M", path: "config/registries/providers.json" }, { status: "D", path: "research/borrowed.png" }]))).not.toContain("contribution.artifact.prohibited");
  });

  it("does not treat an update to an existing record as a new entry", () => {
    const baseEntry = eligibleProvider();
    const currentEntry = { ...baseEntry, displayName: "Revised Fictional Service", status: "evaluating" as const };
    expect(validateAddedEntries(registries({ providers: [baseEntry] }), registries({ providers: [currentEntry] }), policy)).toEqual([]);
  });

  it("prohibits deleting registry IDs so they remain durable tombstones", () => {
    const baseEntry = eligibleProvider();
    expect(codes(validateAddedEntries(registries({ providers: [baseEntry] }), registries(), policy))).toContain("contribution.id.deletion-prohibited");
  });

  it("rejects a weakened contribution policy", () => {
    const weakenedEvidence = structuredClone(policy);
    weakenedEvidence.requiredEvidenceKinds.providers = ["primary-documentation"];
    expect(codes(validateContributionPolicy(weakenedEvidence))).toContain("policy.evidence-baseline.missing");

    const weakenedQueryKeys = structuredClone(policy);
    weakenedQueryKeys.forbiddenUrlQueryKeys = ["token"];
    expect(codes(validateContributionPolicy(weakenedQueryKeys))).toContain("policy.forbidden-query-key.missing");

    const weakenedExtensions = structuredClone(policy);
    weakenedExtensions.prohibitedArtifactExtensions = [".png"];
    expect(codes(validateContributionPolicy(weakenedExtensions))).toContain("policy.prohibited-extension.missing");
  });

  it("rejects broken cross-references", () => {
    const current = registries({ exchanges: [exchange({ calendarProviderId: "provider-9999", officialSourceId: null })] });
    expect(codes(validateAddedEntries(registries(), current, policy))).toContain("exchange.calendar-provider.missing");
  });
});
