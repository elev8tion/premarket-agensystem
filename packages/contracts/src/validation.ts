import { Value } from "@sinclair/typebox/value";
import type { TSchema } from "@sinclair/typebox";
import { ProviderRegistrySchema, type ProviderEntry, type ProviderRegistry } from "./provider-registry.js";
import { SourceRegistrySchema, type SourceEntry, type SourceRegistry } from "./source-registry.js";
import { ExchangeRegistrySchema, type ExchangeEntry, type ExchangeRegistry } from "./exchange-registry.js";
import { DecisionMatrixSchema, type DecisionKind, type DecisionMatrix } from "./decision-matrix.js";
import { ContributionPolicySchema, type ContributionPolicy } from "./contribution-policy.js";
import type { Evidence } from "./common.js";

export type ValidationIssue = { code: string; path: string; message: string };
export type RepositoryConfig = {
  providers: unknown;
  sources: unknown;
  exchanges: unknown;
  decisions: unknown;
  contributionPolicy: unknown;
};
export type ValidatedRegistries = {
  providers: ProviderRegistry;
  sources: SourceRegistry;
  exchanges: ExchangeRegistry;
};
export type ValidationReport = { valid: boolean; ready: boolean; issues: ValidationIssue[] };
export type CandidateRanking = {
  decisionId: string;
  entryId: string;
  registry: "providers" | "sources" | "exchanges";
  scoreBasisPoints: number | null;
  hardGatesPassed: boolean;
};
export type ChangedFile = { status: string; path: string };

const compareStrings = (left: string, right: string): number => left < right ? -1 : left > right ? 1 : 0;
const issue = (code: string, path: string, message: string): ValidationIssue => ({ code, path, message });
const sortIssues = (issues: ValidationIssue[]) => [...issues].sort((a, b) =>
  compareStrings(a.path, b.path) || compareStrings(a.code, b.code) || compareStrings(a.message, b.message));

function structural(schema: TSchema, value: unknown): ValidationIssue[] {
  if (Value.Check(schema, value)) return [];
  return [...Value.Errors(schema, value)].map((error) => issue(
    "schema.invalid",
    error.path || "/",
    `Expected ${error.message.toLowerCase()}`,
  ));
}

function duplicateIssues<T>(items: readonly T[], key: (item: T) => string, path: string, code: string, label: string): ValidationIssue[] {
  const seen = new Set<string>();
  const issues: ValidationIssue[] = [];
  items.forEach((item, index) => {
    const value = key(item);
    if (seen.has(value)) issues.push(issue(code, `${path}/${index}`, `${label} '${value}' must be unique.`));
    seen.add(value);
  });
  return issues;
}

function isCalendarDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

const defaultForbiddenKeys = ["token", "secret", "signature", "api_key", "apikey"];
function validateEvidence(records: readonly Evidence[], path: string, forbiddenKeys = defaultForbiddenKeys): ValidationIssue[] {
  const issues = duplicateIssues(records, (record) => record.id, path, "evidence.id.duplicate", "Evidence ID");
  records.forEach((record, index) => {
    const recordPath = `${path}/${index}`;
    if (!isCalendarDate(record.retrievedOn)) {
      issues.push(issue("date.invalid", `${recordPath}/retrievedOn`, "Use a real calendar date in YYYY-MM-DD form."));
    }
    try {
      const url = new URL(record.url);
      if (url.protocol !== "https:") issues.push(issue("evidence.url.https", `${recordPath}/url`, "Evidence URLs must use HTTPS."));
      if (url.username || url.password) issues.push(issue("evidence.url.credentials", `${recordPath}/url`, "Evidence URLs must not contain credentials."));
      for (const key of url.searchParams.keys()) {
        const folded = key.toLocaleLowerCase("en-US");
        if (forbiddenKeys.some((term) => folded.includes(term.toLocaleLowerCase("en-US")))) {
          issues.push(issue("evidence.url.secret-query", `${recordPath}/url`, `Query key '${key}' may contain a secret.`));
        }
      }
    } catch {
      issues.push(issue("evidence.url.invalid", `${recordPath}/url`, "Evidence URL must be an absolute URL."));
    }
  });
  return issues;
}

export function validateProviderRegistry(value: unknown): ValidationIssue[] {
  const issues = structural(ProviderRegistrySchema, value);
  if (issues.length) return sortIssues(issues);
  const registry = value as ProviderRegistry;
  issues.push(...duplicateIssues(registry.entries, (entry) => entry.id, "/entries", "provider.id.duplicate", "Provider ID"));
  registry.entries.forEach((entry, index) => {
    const base = `/entries/${index}`;
    issues.push(...validateEvidence(entry.evidence, `${base}/evidence`));
    issues.push(...duplicateIssues(entry.capabilities, (capability) => capability.code, `${base}/capabilities`, "provider.capability.duplicate", "Capability code"));
    const evidenceIds = new Set(entry.evidence.map((evidence) => evidence.id));
    const providerEnvironments = new Set(entry.environments);
    entry.capabilities.forEach((capability, capabilityIndex) => {
      capability.environments.forEach((environment, environmentIndex) => {
        if (!providerEnvironments.has(environment)) issues.push(issue("provider.capability.environment-mismatch", `${base}/capabilities/${capabilityIndex}/environments/${environmentIndex}`, `Capability environment '${environment}' must also appear in the provider environments.`));
      });
      capability.evidenceIds.forEach((evidenceId, evidenceIndex) => {
        if (!evidenceIds.has(evidenceId)) issues.push(issue(
          "provider.capability.evidence-missing",
          `${base}/capabilities/${capabilityIndex}/evidenceIds/${evidenceIndex}`,
          `Evidence '${evidenceId}' does not exist on provider '${entry.id}'.`,
        ));
      });
    });
    if (!isCalendarDate(entry.lastReviewedOn)) issues.push(issue("date.invalid", `${base}/lastReviewedOn`, "Use a real calendar date in YYYY-MM-DD form."));
  });
  return sortIssues(issues);
}

function validHostname(host: string): boolean {
  if (host !== host.toLowerCase() || host.includes("*") || host.includes(":")) return false;
  if (!/^(?=.{1,253}$)[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*$/.test(host)) return false;
  return true;
}

export function validateSourceRegistry(value: unknown): ValidationIssue[] {
  const issues = structural(SourceRegistrySchema, value);
  if (issues.length) return sortIssues(issues);
  const registry = value as SourceRegistry;
  issues.push(...duplicateIssues(registry.entries, (entry) => entry.id, "/entries", "source.id.duplicate", "Source ID"));
  registry.entries.forEach((entry, index) => {
    const base = `/entries/${index}`;
    issues.push(...validateEvidence(entry.evidence, `${base}/evidence`));
    entry.canonicalHosts.forEach((host, hostIndex) => {
      if (!validHostname(host)) issues.push(issue("source.host.invalid", `${base}/canonicalHosts/${hostIndex}`, "Use a lowercase hostname without a scheme, port, path, query, fragment, or wildcard."));
    });
    if (!isCalendarDate(entry.lastReviewedOn)) issues.push(issue("date.invalid", `${base}/lastReviewedOn`, "Use a real calendar date in YYYY-MM-DD form."));
  });
  return sortIssues(issues);
}

function validTimezone(timezone: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: timezone }).format();
    return true;
  } catch { return false; }
}

export function validateExchangeRegistry(value: unknown): ValidationIssue[] {
  const issues = structural(ExchangeRegistrySchema, value);
  if (issues.length) return sortIssues(issues);
  const registry = value as ExchangeRegistry;
  issues.push(...duplicateIssues(registry.entries, (entry) => entry.id, "/entries", "exchange.id.duplicate", "Exchange ID"));
  registry.entries.forEach((entry, index) => {
    const base = `/entries/${index}`;
    issues.push(...validateEvidence(entry.evidence, `${base}/evidence`));
    if (!validTimezone(entry.timezone)) issues.push(issue("exchange.timezone.invalid", `${base}/timezone`, "Use a timezone recognized by Intl.DateTimeFormat."));
    if (entry.regularSessionLocal.opensAt === entry.regularSessionLocal.closesAt) issues.push(issue("exchange.session.zero-length", `${base}/regularSessionLocal`, "Regular session opening and closing times must differ."));
    if (entry.status === "approved" && !entry.evidence.some((evidence) => evidence.kind === "market-calendar")) {
      issues.push(issue("exchange.approved.calendar-evidence", `${base}/evidence`, "An approved exchange requires market-calendar evidence."));
    }
    if (!isCalendarDate(entry.lastReviewedOn)) issues.push(issue("date.invalid", `${base}/lastReviewedOn`, "Use a real calendar date in YYYY-MM-DD form."));
  });
  return sortIssues(issues);
}

export function validateContributionPolicy(value: unknown): ValidationIssue[] {
  const issues = structural(ContributionPolicySchema, value);
  if (issues.length) return sortIssues(issues);
  const policy = value as ContributionPolicy;
  const requiredAttestations = new Set(["independent-primary-research", "original-wording", "project-assigned-identifiers", "no-transferred-code-or-media", "no-secrets"]);
  for (const attestation of policy.requiredAttestations) requiredAttestations.delete(attestation);
  if (requiredAttestations.size) issues.push(issue("policy.attestations.missing", "/requiredAttestations", `Missing required attestations: ${[...requiredAttestations].sort(compareStrings).join(", ")}.`));

  const evidenceBaseline = {
    providers: ["primary-documentation", "legal-terms"],
    sources: ["primary-documentation"],
    exchanges: ["primary-documentation", "market-calendar"],
  } as const;
  for (const registry of ["providers", "sources", "exchanges"] as const) {
    const configured = new Set<string>(policy.requiredEvidenceKinds[registry]);
    for (const evidenceKind of evidenceBaseline[registry]) {
      if (!configured.has(evidenceKind)) issues.push(issue("policy.evidence-baseline.missing", `/requiredEvidenceKinds/${registry}`, `Policy must require '${evidenceKind}' evidence for ${registry}.`));
    }
  }
  for (const key of defaultForbiddenKeys) {
    if (!policy.forbiddenUrlQueryKeys.some((configured) => configured.toLocaleLowerCase("en-US") === key)) {
      issues.push(issue("policy.forbidden-query-key.missing", "/forbiddenUrlQueryKeys", `Policy must forbid the '${key}' query-key pattern.`));
    }
  }
  for (const extension of [".bmp", ".gif", ".jpeg", ".jpg", ".png", ".svg", ".webp"]) {
    if (!policy.prohibitedArtifactExtensions.includes(extension)) issues.push(issue("policy.prohibited-extension.missing", "/prohibitedArtifactExtensions", `Policy must prohibit '${extension}' in registry-focused contributions.`));
  }
  return sortIssues(issues);
}

const requiredDecisionKinds: DecisionKind[] = ["broker", "market-data", "official-catalyst", "independent-corroboration", "primary-exchange"];
type CriterionSpec = { label: string; kind: "hard-gate" | "scored"; weight: number; appliesTo: readonly DecisionKind[] };
const requiredCriterionSpecs: Record<string, CriterionSpec> = {
  "criterion-paper-environment": { label: "Provides an isolated paper execution environment", kind: "hard-gate", weight: 0, appliesTo: ["broker"] },
  "criterion-credential-isolation": { label: "Supports credentials isolated by environment and purpose", kind: "hard-gate", weight: 0, appliesTo: ["broker", "market-data"] },
  "criterion-client-order-reconciliation": { label: "Supports client order identity and state reconciliation", kind: "hard-gate", weight: 0, appliesTo: ["broker"] },
  "criterion-timestamped-premarket-data": { label: "Provides timestamped data for the pre-market window", kind: "hard-gate", weight: 0, appliesTo: ["market-data"] },
  "criterion-official-publication-provenance": { label: "Establishes provenance for official publications", kind: "hard-gate", weight: 0, appliesTo: ["official-catalyst"] },
  "criterion-independent-operator": { label: "Has an operator independent from the official source", kind: "hard-gate", weight: 0, appliesTo: ["independent-corroboration"] },
  "criterion-timezone-holidays-early-closes": { label: "Covers timezone, holidays, and early-close behavior", kind: "hard-gate", weight: 0, appliesTo: ["primary-exchange"] },
  "criterion-automation-permitted": { label: "Published terms permit the intended automated access", kind: "hard-gate", weight: 0, appliesTo: ["broker", "market-data", "official-catalyst", "independent-corroboration", "primary-exchange"] },
  "criterion-documentation-quality": { label: "Documentation is complete and precise", kind: "scored", weight: 25, appliesTo: ["broker", "market-data", "official-catalyst", "independent-corroboration", "primary-exchange"] },
  "criterion-operational-transparency": { label: "Operational status and change information are visible", kind: "scored", weight: 20, appliesTo: ["broker", "market-data", "official-catalyst", "independent-corroboration", "primary-exchange"] },
  "criterion-rate-limit-fit": { label: "Published access limits fit the planned workload", kind: "scored", weight: 20, appliesTo: ["broker", "market-data", "official-catalyst", "independent-corroboration"] },
  "criterion-adapter-complexity": { label: "Integration can remain narrow and maintainable", kind: "scored", weight: 20, appliesTo: ["broker", "market-data", "official-catalyst", "independent-corroboration", "primary-exchange"] },
  "criterion-cost-fit": { label: "Expected paper-phase cost fits the operating budget", kind: "scored", weight: 15, appliesTo: ["broker", "market-data", "official-catalyst", "independent-corroboration", "primary-exchange"] },
};
const requiredDecisionIds: Record<DecisionKind, string> = {
  broker: "decision-broker",
  "market-data": "decision-market-data",
  "official-catalyst": "decision-official-catalyst",
  "independent-corroboration": "decision-independent-corroboration",
  "primary-exchange": "decision-primary-exchange",
};

function sameStringSet(left: readonly string[], right: readonly string[]): boolean {
  return left.length === right.length && [...left].sort(compareStrings).every((value, index) => value === [...right].sort(compareStrings)[index]);
}
function expectedRegistry(kind: DecisionKind): "providers" | "sources" | "exchanges" {
  if (kind === "broker" || kind === "market-data") return "providers";
  if (kind === "primary-exchange") return "exchanges";
  return "sources";
}
function findEntry(registries: ValidatedRegistries, registry: keyof ValidatedRegistries, id: string): ProviderEntry | SourceEntry | ExchangeEntry | undefined {
  return registries[registry].entries.find((entry) => entry.id === id);
}
function evidenceReferenceExists(registries: ValidatedRegistries, reference: { registry: keyof ValidatedRegistries; entryId: string; evidenceId: string }): boolean {
  const entry = findEntry(registries, reference.registry, reference.entryId);
  return Boolean(entry?.evidence.some((evidence) => evidence.id === reference.evidenceId));
}

export function validateDecisionMatrix(value: unknown, registries: ValidatedRegistries): ValidationIssue[] {
  const issues = structural(DecisionMatrixSchema, value);
  if (issues.length) return sortIssues(issues);
  const matrix = value as DecisionMatrix;
  issues.push(...duplicateIssues(matrix.criteria, (criterion) => criterion.id, "/criteria", "criterion.id.duplicate", "Criterion ID"));
  issues.push(...duplicateIssues(matrix.decisions, (decision) => decision.id, "/decisions", "decision.id.duplicate", "Decision ID"));
  matrix.criteria.forEach((criterion, index) => {
    if (criterion.kind === "hard-gate" && criterion.weight !== 0) issues.push(issue("criterion.hard-gate.weight", `/criteria/${index}/weight`, "Hard-gate weight must be 0."));
    if (criterion.kind === "scored" && (criterion.weight < 1 || criterion.weight > 100)) issues.push(issue("criterion.scored.weight", `/criteria/${index}/weight`, "Scored criterion weight must be an integer from 1 through 100."));
    const expected = requiredCriterionSpecs[criterion.id];
    if (!expected) issues.push(issue("criterion.unexpected", `/criteria/${index}/id`, `Criterion '${criterion.id}' is not part of the immutable Phase 0 gate set.`));
    else {
      if (criterion.label !== expected.label) issues.push(issue("criterion.spec.label", `/criteria/${index}/label`, `Criterion '${criterion.id}' has immutable wording.`));
      if (criterion.kind !== expected.kind) issues.push(issue("criterion.spec.kind", `/criteria/${index}/kind`, `Criterion '${criterion.id}' must use kind '${expected.kind}'.`));
      if (criterion.weight !== expected.weight) issues.push(issue("criterion.spec.weight", `/criteria/${index}/weight`, `Criterion '${criterion.id}' must use weight ${expected.weight}.`));
      if (!sameStringSet(criterion.appliesTo, expected.appliesTo)) issues.push(issue("criterion.spec.applicability", `/criteria/${index}/appliesTo`, `Criterion '${criterion.id}' has immutable decision applicability.`));
    }
  });
  for (const criterionId of Object.keys(requiredCriterionSpecs).sort(compareStrings)) {
    if (!matrix.criteria.some((criterion) => criterion.id === criterionId)) issues.push(issue("criterion.required.missing", "/criteria", `Required criterion '${criterionId}' is missing.`));
  }
  for (const kind of requiredDecisionKinds) {
    const count = matrix.decisions.filter((decision) => decision.kind === kind).length;
    if (count !== 1) issues.push(issue("decision.kind.cardinality", "/decisions", `Expected exactly one '${kind}' decision; found ${count}.`));
  }
  const criteriaById = new Map(matrix.criteria.map((criterion) => [criterion.id, criterion]));
  matrix.decisions.forEach((decision, decisionIndex) => {
    const base = `/decisions/${decisionIndex}`;
    if (decision.id !== requiredDecisionIds[decision.kind]) issues.push(issue("decision.id.immutable", `${base}/id`, `Decision kind '${decision.kind}' must use ID '${requiredDecisionIds[decision.kind]}'.`));
    const selected = decision.candidates.filter((candidate) => candidate.disposition === "selected");
    if (decision.status === "selected") {
      if (!decision.selectionRationale?.trim()) issues.push(issue("decision.selection.rationale", `${base}/selectionRationale`, "A selected decision requires a non-empty rationale."));
      if (decision.blockingReason !== null) issues.push(issue("decision.selection.blocking-reason", `${base}/blockingReason`, "A selected decision must not have a blocking reason."));
      const exactOne = decision.kind === "broker" || decision.kind === "market-data" || decision.kind === "primary-exchange";
      if ((exactOne && selected.length !== 1) || (!exactOne && selected.length < 1)) issues.push(issue("decision.selection.cardinality", `${base}/candidates`, exactOne ? "This decision requires exactly one selected candidate." : "This decision requires at least one selected candidate."));
    } else {
      if (!decision.blockingReason?.trim()) issues.push(issue("decision.pending.blocking-reason", `${base}/blockingReason`, "An unresolved or deferred decision requires a blocking reason."));
      if (decision.selectionRationale !== null) issues.push(issue("decision.pending.rationale", `${base}/selectionRationale`, "An unresolved or deferred decision must not have a selection rationale."));
      if (selected.length) issues.push(issue("decision.pending.selected-candidate", `${base}/candidates`, "An unresolved or deferred decision must not contain a selected candidate."));
    }
    decision.candidates.forEach((candidate, candidateIndex) => {
      const candidatePath = `${base}/candidates/${candidateIndex}`;
      if (candidate.ref.registry !== expectedRegistry(decision.kind)) issues.push(issue("candidate.registry.kind-mismatch", `${candidatePath}/ref/registry`, `Decision kind '${decision.kind}' requires the '${expectedRegistry(decision.kind)}' registry.`));
      const entry = findEntry(registries, candidate.ref.registry, candidate.ref.entryId);
      if (!entry) issues.push(issue("candidate.reference.missing", `${candidatePath}/ref/entryId`, `Entry '${candidate.ref.entryId}' does not exist in '${candidate.ref.registry}'.`));
      if (candidate.disposition === "selected" && entry?.status !== "approved") issues.push(issue("candidate.selected.not-approved", `${candidatePath}/ref/entryId`, "A selected candidate must reference an approved registry entry."));
      if (candidate.disposition === "selected" && entry && candidate.ref.registry === "providers") {
        const provider = entry as ProviderEntry;
        const requiredService = decision.kind === "broker" ? "broker-execution" : decision.kind === "market-data" ? "market-data" : null;
        if (requiredService && !provider.serviceKinds.includes(requiredService)) issues.push(issue("candidate.provider.service-kind", `${candidatePath}/ref/entryId`, `Selected provider must advertise '${requiredService}'.`));
        const gatedCapabilities = decision.kind === "broker"
          ? ["paper-orders", "client-order-id", "order-reconciliation", "partial-fill-events", "extended-hours-orders"]
          : decision.kind === "market-data" ? ["real-time-quotes", "quote-timestamps"] : [];
        if ((decision.kind === "broker" || decision.kind === "market-data") && !provider.environments.includes("paper")) {
          issues.push(issue("candidate.provider.paper-environment", `${candidatePath}/ref/entryId`, `Selected ${decision.kind} provider must provide a paper environment.`));
        }
        for (const capabilityCode of gatedCapabilities) {
          const capability = provider.capabilities.find((item) => item.code === capabilityCode);
          if (!capability || capability.availability !== "available" || !capability.environments.includes("paper")) {
            issues.push(issue("candidate.provider.capability-unavailable", `${candidatePath}/ref/entryId`, `Selected ${decision.kind} provider requires '${capabilityCode}' to be available in paper mode.`));
          }
        }
      }
      if (candidate.disposition === "selected" && entry && candidate.ref.registry === "sources") {
        const source = entry as SourceEntry;
        if (decision.kind === "official-catalyst") {
          const officialRoles = ["official-issuer-disclosure", "official-regulatory-filing", "official-exchange-notice"] as const;
          if (!source.roles.some((role) => officialRoles.includes(role as typeof officialRoles[number]))) issues.push(issue("candidate.source.official-role", `${candidatePath}/ref/entryId`, "Selected official source must advertise an official publication role."));
          if (!source.evidence.some((evidence) => evidence.kind === "primary-documentation")) issues.push(issue("candidate.source.official-evidence", `${candidatePath}/ref/entryId`, "Selected official source requires primary documentation of its operator relationship."));
        }
        if (decision.kind === "independent-corroboration" && !source.roles.includes("independent-corroboration")) issues.push(issue("candidate.source.independent-role", `${candidatePath}/ref/entryId`, "Selected independent source must advertise the independent-corroboration role."));
      }
      issues.push(...duplicateIssues(candidate.assessments, (assessment) => assessment.criterionId, `${candidatePath}/assessments`, "assessment.criterion.duplicate", "Assessment criterion"));
      candidate.assessments.forEach((assessment, assessmentIndex) => {
        const assessmentPath = `${candidatePath}/assessments/${assessmentIndex}`;
        const criterion = criteriaById.get(assessment.criterionId);
        if (!criterion) issues.push(issue("assessment.criterion.missing", `${assessmentPath}/criterionId`, `Criterion '${assessment.criterionId}' does not exist.`));
        if (criterion?.kind === "hard-gate" && assessment.score !== null) issues.push(issue("assessment.hard-gate.score", `${assessmentPath}/score`, "Hard-gate assessments require score null."));
        if (criterion?.kind === "scored" && assessment.result !== "not-applicable" && assessment.score === null) issues.push(issue("assessment.scored.score", `${assessmentPath}/score`, "Applicable scored assessments require a score from 0 through 5."));
        assessment.evidenceRefs.forEach((reference, referenceIndex) => {
          if (!evidenceReferenceExists(registries, reference)) issues.push(issue("assessment.evidence.missing", `${assessmentPath}/evidenceRefs/${referenceIndex}`, "Evidence reference does not resolve to an evidence record."));
        });
      });
      if (candidate.disposition === "selected") {
        const applicable = matrix.criteria.filter((criterion) => criterion.appliesTo.includes(decision.kind));
        for (const criterion of applicable) {
          const assessment = candidate.assessments.find((item) => item.criterionId === criterion.id);
          if (!assessment) issues.push(issue("candidate.assessment.missing", `${candidatePath}/assessments`, `Selected candidate lacks assessment '${criterion.id}'.`));
          else {
            if (!assessment.rationale.trim()) issues.push(issue("candidate.assessment.rationale", `${candidatePath}/assessments`, `Assessment '${criterion.id}' requires a non-empty rationale.`));
            if (assessment.evidenceRefs.length === 0) issues.push(issue("candidate.assessment.evidence", `${candidatePath}/assessments`, `Assessment '${criterion.id}' requires evidence.`));
            else if (!assessment.evidenceRefs.some((reference) => reference.registry === candidate.ref.registry && reference.entryId === candidate.ref.entryId)) {
              issues.push(issue("candidate.assessment.candidate-evidence", `${candidatePath}/assessments`, `Assessment '${criterion.id}' requires evidence from candidate '${candidate.ref.entryId}'.`));
            }
            if (criterion.kind === "hard-gate" && assessment.result !== "pass") issues.push(issue("candidate.hard-gate.not-passed", `${candidatePath}/assessments`, `Hard gate '${criterion.id}' must pass before selection.`));
            else if (criterion.kind === "scored" && (assessment.score === null || assessment.score < 0 || assessment.score > 5)) issues.push(issue("candidate.scored.invalid", `${candidatePath}/assessments`, `Scored criterion '${criterion.id}' requires a score from 0 through 5.`));
          }
        }
      }
    });
  });
  const officialOperators = new Set(matrix.decisions
    .filter((decision) => decision.kind === "official-catalyst")
    .flatMap((decision) => decision.candidates.filter((candidate) => candidate.disposition === "selected"))
    .map((candidate) => registries.sources.entries.find((entry) => entry.id === candidate.ref.entryId)?.operatorName.trim().toLocaleLowerCase("en-US"))
    .filter((operator): operator is string => Boolean(operator)));
  matrix.decisions
    .filter((decision) => decision.kind === "independent-corroboration")
    .flatMap((decision) => decision.candidates.filter((candidate) => candidate.disposition === "selected"))
    .forEach((candidate) => {
      const source = registries.sources.entries.find((entry) => entry.id === candidate.ref.entryId);
      if (source && officialOperators.has(source.operatorName.trim().toLocaleLowerCase("en-US"))) issues.push(issue("candidate.source.operator-not-independent", "/decisions", `Independent source '${source.id}' must have a separate operator identity from selected official sources.`));
    });
  return sortIssues(issues);
}

function validateCrossReferences(registries: ValidatedRegistries): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  registries.exchanges.entries.forEach((exchange, index) => {
    const base = `/exchanges/entries/${index}`;
    if (exchange.calendarProviderId !== null) {
      const provider = registries.providers.entries.find((entry) => entry.id === exchange.calendarProviderId);
      if (!provider) issues.push(issue("exchange.calendar-provider.missing", `${base}/calendarProviderId`, `Provider '${exchange.calendarProviderId}' does not exist.`));
      else if (!provider.capabilities.some((capability) => capability.code === "exchange-calendar" && capability.availability === "available")) issues.push(issue("exchange.calendar-provider.capability", `${base}/calendarProviderId`, "Calendar provider must advertise an available exchange-calendar capability."));
    }
    if (exchange.officialSourceId !== null) {
      const source = registries.sources.entries.find((entry) => entry.id === exchange.officialSourceId);
      if (!source) issues.push(issue("exchange.official-source.missing", `${base}/officialSourceId`, `Source '${exchange.officialSourceId}' does not exist.`));
      else if (!source.roles.includes("official-exchange-notice")) issues.push(issue("exchange.official-source.role", `${base}/officialSourceId`, "Official source must have the official-exchange-notice role."));
    }
  });
  return issues;
}

export function validateRepositoryConfig(input: RepositoryConfig, options: { requireResolved?: boolean } = {}): ValidationReport {
  const issues: ValidationIssue[] = [];
  const providerIssues = validateProviderRegistry(input.providers).map((item) => ({ ...item, path: `/providers${item.path === "/" ? "" : item.path}` }));
  const sourceIssues = validateSourceRegistry(input.sources).map((item) => ({ ...item, path: `/sources${item.path === "/" ? "" : item.path}` }));
  const exchangeIssues = validateExchangeRegistry(input.exchanges).map((item) => ({ ...item, path: `/exchanges${item.path === "/" ? "" : item.path}` }));
  const policyIssues = validateContributionPolicy(input.contributionPolicy).map((item) => ({ ...item, path: `/contributionPolicy${item.path === "/" ? "" : item.path}` }));
  issues.push(...providerIssues, ...sourceIssues, ...exchangeIssues, ...policyIssues);
  const registriesValid = providerIssues.length === 0 && sourceIssues.length === 0 && exchangeIssues.length === 0;
  if (registriesValid) {
    const registries = input as unknown as ValidatedRegistries;
    const normalized = { providers: registries.providers, sources: registries.sources, exchanges: registries.exchanges };
    issues.push(...validateCrossReferences(normalized));
    issues.push(...validateDecisionMatrix(input.decisions, normalized).map((item) => ({ ...item, path: `/decisions${item.path === "/" ? "" : item.path}` })));
  } else {
    issues.push(...structural(DecisionMatrixSchema, input.decisions).map((item) => ({ ...item, path: `/decisions${item.path === "/" ? "" : item.path}` })));
  }
  let readinessIssues: ValidationIssue[] = [];
  if (options.requireResolved && Value.Check(DecisionMatrixSchema, input.decisions)) {
    const matrix = input.decisions as DecisionMatrix;
    readinessIssues = matrix.decisions
      .filter((decision) => decision.status !== "selected")
      .map((decision, index) => issue("readiness.decision.unresolved", `/readiness/${index}`, `Decision '${decision.id}' is ${decision.status}; owner selection is required.`));
    issues.push(...readinessIssues);
  }
  const sorted = sortIssues(issues);
  const decisionsResolved = Value.Check(DecisionMatrixSchema, input.decisions)
    && (input.decisions as DecisionMatrix).decisions.every((decision) => decision.status === "selected");
  return { valid: sorted.length === 0, ready: decisionsResolved && sorted.length === 0, issues: sorted };
}

export function validateAddedEntries(
  base: ValidatedRegistries,
  current: ValidatedRegistries,
  policy: ContributionPolicy,
  changedFiles: readonly ChangedFile[] = [],
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const registryNames = ["providers", "sources", "exchanges"] as const;
  const allBaseIds = new Map<string, string>();
  for (const registryName of registryNames) for (const entry of base[registryName].entries) allBaseIds.set(entry.id, registryName);
  for (const registryName of registryNames) {
    const baseIds = new Set(base[registryName].entries.map((entry) => entry.id));
    const currentIdSet = new Set(current[registryName].entries.map((entry) => entry.id));
    for (const baseEntry of base[registryName].entries) {
      if (!currentIdSet.has(baseEntry.id)) issues.push(issue("contribution.id.deletion-prohibited", `/${registryName}/entries`, `Registry ID '${baseEntry.id}' must be retained; use rejected or deferred status as a tombstone.`));
    }
    const currentIds = new Set<string>();
    current[registryName].entries.forEach((entry, index) => {
      const path = `/${registryName}/entries/${index}`;
      if (currentIds.has(entry.id)) issues.push(issue("contribution.id.duplicate", `${path}/id`, `ID '${entry.id}' is duplicated in the current registry.`));
      currentIds.add(entry.id);
      if (baseIds.has(entry.id)) {
        const baseEntry = base[registryName].entries.find((candidate) => candidate.id === entry.id);
        if (baseEntry) {
          if (baseEntry.operatorName !== entry.operatorName) issues.push(issue("contribution.id.identity-changed", `${path}/operatorName`, `Existing ID '${entry.id}' cannot be reassigned to a different operator.`));
          if (registryName === "exchanges" && (baseEntry as ExchangeEntry).venueCode !== (entry as ExchangeEntry).venueCode) {
            issues.push(issue("contribution.id.identity-changed", `${path}/venueCode`, `Existing exchange ID '${entry.id}' cannot be reassigned to a different venue code.`));
          }
        }
        return;
      }
      const priorRegistry = allBaseIds.get(entry.id);
      if (priorRegistry) issues.push(issue("contribution.id.reused", `${path}/id`, `ID '${entry.id}' already exists in the base '${priorRegistry}' registry.`));
      if (entry.status !== policy.newEntryStatus) issues.push(issue("contribution.status", `${path}/status`, `New entries must use status '${policy.newEntryStatus}'.`));
      const kinds = new Set(entry.evidence.map((evidence) => evidence.kind));
      for (const requiredKind of policy.requiredEvidenceKinds[registryName]) {
        if (!kinds.has(requiredKind)) issues.push(issue("contribution.evidence.required", `${path}/evidence`, `New '${registryName}' entry requires '${requiredKind}' evidence.`));
      }
      issues.push(...validateEvidence(entry.evidence, `${path}/evidence`, policy.forbiddenUrlQueryKeys));
    });
  }
  const registryFocused = changedFiles.some((file) => policy.registryFiles.includes(file.path as never));
  if (registryFocused) {
    changedFiles.filter((file) => file.status !== "D").forEach((file) => {
      const lower = file.path.toLowerCase();
      const extension = policy.prohibitedArtifactExtensions.find((item) => lower.endsWith(item));
      if (extension) issues.push(issue("contribution.artifact.prohibited", `/changedFiles/${file.path}`, `Registry-focused changes must not add or modify '${extension}' artifacts.`));
    });
  }
  issues.push(...validateCrossReferences(current));
  return sortIssues(issues);
}

export function rankCandidates(matrix: DecisionMatrix): CandidateRanking[] {
  const criteria = new Map(matrix.criteria.map((criterion) => [criterion.id, criterion]));
  const rankings: CandidateRanking[] = [];
  for (const decision of matrix.decisions) {
    for (const candidate of decision.candidates) {
      const applicableScored = matrix.criteria.filter((criterion) => criterion.kind === "scored" && criterion.appliesTo.includes(decision.kind));
      const hardGates = matrix.criteria.filter((criterion) => criterion.kind === "hard-gate" && criterion.appliesTo.includes(decision.kind));
      const hardGatesPassed = hardGates.every((criterion) => candidate.assessments.find((assessment) => assessment.criterionId === criterion.id)?.result === "pass");
      let weightedScore = 0;
      let totalWeight = 0;
      let complete = true;
      for (const criterion of applicableScored) {
        const assessment = candidate.assessments.find((item) => item.criterionId === criterion.id);
        if (!assessment || assessment.score === null) { complete = false; continue; }
        weightedScore += criterion.weight * assessment.score;
        totalWeight += criterion.weight;
      }
      rankings.push({
        decisionId: decision.id,
        entryId: candidate.ref.entryId,
        registry: candidate.ref.registry,
        scoreBasisPoints: complete && totalWeight > 0 ? Math.floor((10_000 * weightedScore) / (5 * totalWeight)) : null,
        hardGatesPassed,
      });
    }
  }
  return rankings.sort((a, b) => compareStrings(a.decisionId, b.decisionId) || Number(b.hardGatesPassed) - Number(a.hardGatesPassed) || (b.scoreBasisPoints ?? -1) - (a.scoreBasisPoints ?? -1) || compareStrings(a.entryId, b.entryId));
}
