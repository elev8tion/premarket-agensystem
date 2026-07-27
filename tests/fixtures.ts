import type {
  ContributionPolicy,
  DecisionMatrix,
  ExchangeEntry,
  ProviderEntry,
  SourceEntry,
  ValidatedRegistries,
} from "../packages/contracts/src/index.js";
import matrixDocument from "../config/decisions/integration-matrix.json" with { type: "json" };
import policyDocument from "../config/contribution-policy.json" with { type: "json" };

export const evidence = (id = "evidence-0001", kind: "primary-documentation" | "operator-terms" | "market-calendar" = "primary-documentation") => ({
  id, kind, url: `https://docs.example.test/${id}`, retrievedOn: "2025-01-15",
});

export function provider(overrides: Partial<ProviderEntry> = {}): ProviderEntry {
  return {
    id: "provider-0001", displayName: "Fictional Paper Service", operatorName: "Example Research Operator",
    status: "candidate", serviceKinds: ["broker-execution", "market-data", "exchange-calendar"],
    environments: ["paper"],
    capabilities: [
      { code: "paper-orders", availability: "available", environments: ["paper"], evidenceIds: ["evidence-0001"] },
      { code: "client-order-id", availability: "available", environments: ["paper"], evidenceIds: ["evidence-0001"] },
      { code: "order-reconciliation", availability: "available", environments: ["paper"], evidenceIds: ["evidence-0001"] },
      { code: "partial-fill-events", availability: "available", environments: ["paper"], evidenceIds: ["evidence-0001"] },
      { code: "extended-hours-orders", availability: "available", environments: ["paper"], evidenceIds: ["evidence-0001"] },
      { code: "real-time-quotes", availability: "available", environments: ["paper"], evidenceIds: ["evidence-0001"] },
      { code: "quote-timestamps", availability: "available", environments: ["paper"], evidenceIds: ["evidence-0001"] },
      { code: "exchange-calendar", availability: "available", environments: ["paper"], evidenceIds: ["evidence-0001"] },
    ],
    evidence: [evidence()], lastReviewedOn: "2025-01-15", ...overrides,
  };
}

export function source(overrides: Partial<SourceEntry> = {}): SourceEntry {
  return {
    id: "source-0001", displayName: "Fictional Notice Service", operatorName: "Example Notice Operator",
    status: "candidate", roles: ["official-exchange-notice", "official-issuer-disclosure"],
    canonicalHosts: ["notices.example.test"], accessModes: ["web"], coverage: { kind: "global", countryCodes: [] },
    evidence: [evidence()], lastReviewedOn: "2025-01-15", ...overrides,
  };
}

export function exchange(overrides: Partial<ExchangeEntry> = {}): ExchangeEntry {
  return {
    id: "exchange-0001", displayName: "Fictional Test Venue", operatorName: "Example Venue Operator",
    status: "candidate", venueCode: "TST1", countryCode: "ZZ", timezone: "Etc/UTC", currencyCode: "XTS",
    regularSessionLocal: { opensAt: "08:00", closesAt: "16:00" }, supportsEarlyClose: true,
    calendarProviderId: "provider-0001", officialSourceId: "source-0001",
    evidence: [evidence("evidence-0001", "market-calendar")], lastReviewedOn: "2025-01-15", ...overrides,
  };
}

export function registries(entries: { providers?: ProviderEntry[]; sources?: SourceEntry[]; exchanges?: ExchangeEntry[] } = {}): ValidatedRegistries {
  return {
    providers: { schemaVersion: 1, registryType: "providers", entries: entries.providers ?? [] },
    sources: { schemaVersion: 1, registryType: "sources", entries: entries.sources ?? [] },
    exchanges: { schemaVersion: 1, registryType: "exchanges", entries: entries.exchanges ?? [] },
  };
}

export function selectedMatrix(): { matrix: DecisionMatrix; registries: ValidatedRegistries } {
  const approvedProvider = provider({ status: "approved" });
  const official = source({ status: "approved" });
  const independent = source({
    id: "source-0002", displayName: "Independent Fictional Reports", operatorName: "Separate Research Operator",
    status: "approved", roles: ["independent-corroboration"], canonicalHosts: ["research.example.test"],
  });
  const approvedExchange = exchange({ status: "approved" });
  const all = registries({ providers: [approvedProvider], sources: [official, independent], exchanges: [approvedExchange] });
  const matrix = structuredClone(matrixDocument) as DecisionMatrix;
  const refFor = {
    broker: { registry: "providers", entryId: approvedProvider.id },
    "market-data": { registry: "providers", entryId: approvedProvider.id },
    "official-catalyst": { registry: "sources", entryId: official.id },
    "independent-corroboration": { registry: "sources", entryId: independent.id },
    "primary-exchange": { registry: "exchanges", entryId: approvedExchange.id },
  } as const;
  matrix.decisions.forEach((decision) => {
    decision.status = "selected";
    decision.blockingReason = null;
    decision.selectionRationale = "Owner selected this candidate after comparing the documented gates and weighted criteria.";
    const candidateRef = refFor[decision.kind];
    const candidateEntry = all[candidateRef.registry].entries.find((entry) => entry.id === candidateRef.entryId)!;
    const assessments = matrix.criteria.filter((criterion) => criterion.appliesTo.includes(decision.kind)).map((criterion) => ({
      criterionId: criterion.id,
      result: "pass" as const,
      score: criterion.kind === "hard-gate" ? null : 4,
      rationale: "The independently reviewed evidence supports this assessment.",
      evidenceRefs: [{ registry: candidateRef.registry, entryId: candidateRef.entryId, evidenceId: candidateEntry.evidence[0]!.id }],
    }));
    decision.candidates = [{ ref: candidateRef, disposition: "selected", assessments }];
  });
  return { matrix, registries: all };
}

export const policy = structuredClone(policyDocument) as ContributionPolicy;
