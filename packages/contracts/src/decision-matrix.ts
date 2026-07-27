import { Type, type Static } from "@sinclair/typebox";
import { patterns, strictObject, uniqueArray } from "./common.js";

export const DecisionKindSchema = Type.Union([
  Type.Literal("broker"), Type.Literal("market-data"), Type.Literal("official-catalyst"),
  Type.Literal("independent-corroboration"), Type.Literal("primary-exchange"),
]);
export const CriterionSchema = strictObject({
  id: Type.String({ pattern: patterns.criterionId }), label: Type.String({ minLength: 1 }),
  kind: Type.Union([Type.Literal("hard-gate"), Type.Literal("scored")]),
  weight: Type.Integer({ minimum: 0, maximum: 100 }),
  appliesTo: uniqueArray(DecisionKindSchema, { minItems: 1 }),
});
export const EvidenceReferenceSchema = strictObject({
  registry: Type.Union([Type.Literal("providers"), Type.Literal("sources"), Type.Literal("exchanges")]),
  entryId: Type.String(), evidenceId: Type.String({ pattern: patterns.evidenceId }),
});
export const AssessmentSchema = strictObject({
  criterionId: Type.String({ pattern: patterns.criterionId }),
  result: Type.Union([Type.Literal("pass"), Type.Literal("fail"), Type.Literal("unknown"), Type.Literal("not-applicable")]),
  score: Type.Union([Type.Integer({ minimum: 0, maximum: 5 }), Type.Null()]),
  rationale: Type.String(), evidenceRefs: uniqueArray(EvidenceReferenceSchema),
});
export const CandidateAssessmentSchema = strictObject({
  ref: strictObject({
    registry: Type.Union([Type.Literal("providers"), Type.Literal("sources"), Type.Literal("exchanges")]),
    entryId: Type.String(),
  }),
  disposition: Type.Union([Type.Literal("under-review"), Type.Literal("selected"), Type.Literal("rejected")]),
  assessments: uniqueArray(AssessmentSchema),
});
export const DecisionSchema = strictObject({
  id: Type.String({ pattern: patterns.decisionId }), kind: DecisionKindSchema,
  owner: Type.String({ minLength: 1 }),
  status: Type.Union([Type.Literal("unresolved"), Type.Literal("deferred"), Type.Literal("selected")]),
  blockingReason: Type.Union([Type.String({ minLength: 1 }), Type.Null()]),
  selectionRationale: Type.Union([Type.String({ minLength: 1 }), Type.Null()]),
  candidates: uniqueArray(CandidateAssessmentSchema),
});
export const DecisionMatrixSchema = strictObject({
  schemaVersion: Type.Literal(1), operatingMode: Type.Literal("paper-only"),
  scoringScale: strictObject({ minimum: Type.Literal(0), maximum: Type.Literal(5) }),
  criteria: uniqueArray(CriterionSchema), decisions: uniqueArray(DecisionSchema),
});
(DecisionMatrixSchema as { $id?: string }).$id = "urn:premarket-system:decision-matrix:v1";
export type DecisionKind = Static<typeof DecisionKindSchema>;
export type Criterion = Static<typeof CriterionSchema>;
export type CandidateAssessment = Static<typeof CandidateAssessmentSchema>;
export type DecisionMatrix = Static<typeof DecisionMatrixSchema>;
