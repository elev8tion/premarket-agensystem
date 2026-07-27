import { Type, type Static } from "@sinclair/typebox";
import { strictObject, uniqueArray } from "./common.js";

export const AttestationSchema = Type.Union([
  Type.Literal("primary-evidence-attached"),
  Type.Literal("sequential-identifiers"),
  Type.Literal("candidate-status"),
  Type.Literal("decision-matrix-linked"),
  Type.Literal("no-secrets"),
]);
const EvidenceKindSchema = Type.Union([
  Type.Literal("primary-documentation"),
  Type.Literal("operator-terms"),
  Type.Literal("service-status"),
  Type.Literal("market-calendar"),
  Type.Literal("regulatory-record"),
]);
export const ContributionPolicySchema = strictObject({
  schemaVersion: Type.Literal(1),
  registryFiles: Type.Tuple([
    Type.Literal("config/registries/providers.json"),
    Type.Literal("config/registries/sources.json"),
    Type.Literal("config/registries/exchanges.json"),
  ]),
  newEntryStatus: Type.Literal("candidate"),
  requiredEvidenceKinds: strictObject({
    providers: uniqueArray(EvidenceKindSchema, { minItems: 1 }),
    sources: uniqueArray(EvidenceKindSchema, { minItems: 1 }),
    exchanges: uniqueArray(EvidenceKindSchema, { minItems: 1 }),
  }),
  forbiddenUrlQueryKeys: uniqueArray(Type.String({ minLength: 1 }), { minItems: 1 }),
  prohibitedArtifactExtensions: uniqueArray(Type.String({ pattern: "^\\.[a-z0-9]+$" }), { minItems: 1 }),
  requiredAttestations: uniqueArray(AttestationSchema, { minItems: 5, maxItems: 5 }),
});
(ContributionPolicySchema as { $id?: string }).$id = "urn:premarket-system:contribution-policy:v1";
export type ContributionPolicy = Static<typeof ContributionPolicySchema>;
