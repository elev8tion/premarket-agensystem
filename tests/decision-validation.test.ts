import { describe, expect, it } from "vitest";
import { rankCandidates, validateDecisionMatrix, validateRepositoryConfig } from "../packages/contracts/src/index.js";
import matrixDocument from "../config/decisions/integration-matrix.json" with { type: "json" };
import policyDocument from "../config/contribution-policy.json" with { type: "json" };
import { registries as makeRegistries, selectedMatrix } from "./fixtures.js";
import type { DecisionMatrix } from "../packages/contracts/src/index.js";

const unresolved = structuredClone(matrixDocument) as DecisionMatrix;
const codes = (issues: { code: string }[]) => issues.map((item) => item.code);

describe("decision matrix", () => {
  it("accepts the committed unresolved matrix structurally and semantically", () => {
    expect(validateDecisionMatrix(unresolved, makeRegistries())).toEqual([]);
  });

  it("readiness rejects all unresolved or deferred decisions", () => {
    const empty = { providers: { schemaVersion: 1, registryType: "providers", entries: [] }, sources: { schemaVersion: 1, registryType: "sources", entries: [] }, exchanges: { schemaVersion: 1, registryType: "exchanges", entries: [] } } as const;
    const report = validateRepositoryConfig({ ...empty, decisions: unresolved, contributionPolicy: policyDocument }, { requireResolved: true });
    expect(report.ready).toBe(false);
    expect(codes(report.issues).filter((code) => code === "readiness.decision.unresolved")).toHaveLength(5);
  });

  it("requires exactly one decision of every kind with its stable ID", () => {
    const { matrix, registries } = selectedMatrix();
    matrix.decisions.pop();
    expect(codes(validateDecisionMatrix(matrix, registries))).toContain("decision.kind.cardinality");

    const renamed = selectedMatrix();
    renamed.matrix.decisions.find((decision) => decision.kind === "broker")!.id = "decision-renamed-broker";
    expect(codes(validateDecisionMatrix(renamed.matrix, renamed.registries))).toContain("decision.id.immutable");
  });

  it("requires candidate references to resolve", () => {
    const { matrix, registries } = selectedMatrix();
    matrix.decisions[0]!.candidates[0]!.ref.entryId = "provider-9999";
    expect(codes(validateDecisionMatrix(matrix, registries))).toContain("candidate.reference.missing");
  });

  it("requires registry type to match decision kind", () => {
    const { matrix, registries } = selectedMatrix();
    matrix.decisions[0]!.candidates[0]!.ref = { registry: "sources", entryId: "source-0001" };
    expect(codes(validateDecisionMatrix(matrix, registries))).toContain("candidate.registry.kind-mismatch");
  });

  it("requires selected entries to be approved", () => {
    const { matrix, registries } = selectedMatrix();
    registries.providers.entries[0]!.status = "candidate";
    expect(codes(validateDecisionMatrix(matrix, registries))).toContain("candidate.selected.not-approved");
  });

  it("prevents selection when a hard gate fails or remains unknown", () => {
    for (const result of ["fail", "unknown"] as const) {
      const { matrix, registries } = selectedMatrix();
      const assessment = matrix.decisions[0]!.candidates[0]!.assessments.find((item) => item.criterionId === "criterion-paper-environment")!;
      assessment.result = result;
      expect(codes(validateDecisionMatrix(matrix, registries))).toContain("candidate.hard-gate.not-passed");
    }
  });

  it("requires the immutable criterion set and specifications", () => {
    const { matrix, registries } = selectedMatrix();
    matrix.criteria = matrix.criteria.filter((criterion) => criterion.id !== "criterion-paper-environment");
    expect(codes(validateDecisionMatrix(matrix, registries))).toContain("criterion.required.missing");

    const altered = selectedMatrix();
    altered.matrix.criteria.find((criterion) => criterion.id === "criterion-cost-fit")!.weight = 1;
    expect(codes(validateDecisionMatrix(altered.matrix, altered.registries))).toContain("criterion.spec.weight");

    const relabeled = selectedMatrix();
    relabeled.matrix.criteria.find((criterion) => criterion.id === "criterion-paper-environment")!.label = "Contradictory replacement wording";
    expect(codes(validateDecisionMatrix(relabeled.matrix, relabeled.registries))).toContain("criterion.spec.label");
  });

  it("requires every applicable scored criterion", () => {
    const { matrix, registries } = selectedMatrix();
    const candidate = matrix.decisions[0]!.candidates[0]!;
    candidate.assessments = candidate.assessments.filter((item) => item.criterionId !== "criterion-cost-fit");
    expect(codes(validateDecisionMatrix(matrix, registries))).toContain("candidate.assessment.missing");
  });

  it("requires evidence-backed rationale for selected assessments", () => {
    const { matrix, registries } = selectedMatrix();
    const assessment = matrix.decisions[0]!.candidates[0]!.assessments[0]!;
    assessment.rationale = "";
    assessment.evidenceRefs = [];
    const result = codes(validateDecisionMatrix(matrix, registries));
    expect(result).toContain("candidate.assessment.rationale");
    expect(result).toContain("candidate.assessment.evidence");
  });

  it("requires selected provider capabilities to be available in paper mode", () => {
    for (const requiredCode of ["client-order-id", "partial-fill-events", "extended-hours-orders"] as const) {
      const missing = selectedMatrix();
      missing.registries.providers.entries[0]!.capabilities = missing.registries.providers.entries[0]!.capabilities.filter((capability) => capability.code !== requiredCode);
      expect(codes(validateDecisionMatrix(missing.matrix, missing.registries))).toContain("candidate.provider.capability-unavailable");
    }

    const unavailable = selectedMatrix();
    unavailable.registries.providers.entries[0]!.capabilities.find((capability) => capability.code === "real-time-quotes")!.availability = "unavailable";
    expect(codes(validateDecisionMatrix(unavailable.matrix, unavailable.registries))).toContain("candidate.provider.capability-unavailable");

    const inconsistentEnvironment = selectedMatrix();
    inconsistentEnvironment.registries.providers.entries[0]!.environments = ["live"];
    const repositoryReport = validateRepositoryConfig({
      ...inconsistentEnvironment.registries,
      decisions: inconsistentEnvironment.matrix,
      contributionPolicy: policyDocument,
    });
    expect(codes(repositoryReport.issues)).toContain("provider.capability.environment-mismatch");
  });

  it("requires independent corroboration to use a separate operator", () => {
    const { matrix, registries } = selectedMatrix();
    registries.sources.entries.find((entry) => entry.id === "source-0002")!.operatorName = registries.sources.entries.find((entry) => entry.id === "source-0001")!.operatorName;
    expect(codes(validateDecisionMatrix(matrix, registries))).toContain("candidate.source.operator-not-independent");
  });

  it("enforces selection cardinality", () => {
    const { matrix, registries } = selectedMatrix();
    matrix.decisions[0]!.candidates = [];
    expect(codes(validateDecisionMatrix(matrix, registries))).toContain("decision.selection.cardinality");
  });

  it("uses deterministic integer basis-point scoring", () => {
    const { matrix } = selectedMatrix();
    const ranking = rankCandidates(matrix).find((item) => item.decisionId === "decision-broker")!;
    expect(ranking.scoreBasisPoints).toBe(8000);
    expect(ranking.hardGatesPassed).toBe(true);
  });

  it("allows an owner to choose a lower score only with a rationale", () => {
    const { matrix, registries } = selectedMatrix();
    matrix.decisions[0]!.selectionRationale = null;
    expect(codes(validateDecisionMatrix(matrix, registries))).toContain("decision.selection.rationale");
    matrix.decisions[0]!.selectionRationale = "A hard-to-quantify operational constraint justifies this selection.";
    expect(codes(validateDecisionMatrix(matrix, registries))).not.toContain("decision.selection.rationale");
  });

  it("cannot express live operating mode", () => {
    const attempt = { ...unresolved, operatingMode: "live" };
    expect(codes(validateDecisionMatrix(attempt, { providers: { schemaVersion: 1, registryType: "providers", entries: [] }, sources: { schemaVersion: 1, registryType: "sources", entries: [] }, exchanges: { schemaVersion: 1, registryType: "exchanges", entries: [] } }))).toContain("schema.invalid");
  });
});
