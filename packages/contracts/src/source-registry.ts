import { Type, type Static } from "@sinclair/typebox";
import { EvidenceSchema, LifecycleSchema, patterns, strictObject, uniqueArray } from "./common.js";

export const SourceRoleSchema = Type.Union([
  Type.Literal("official-issuer-disclosure"), Type.Literal("official-regulatory-filing"),
  Type.Literal("official-exchange-notice"), Type.Literal("independent-corroboration"),
]);
export const SourceEntrySchema = strictObject({
  id: Type.String({ pattern: patterns.sourceId }), displayName: Type.String({ minLength: 1 }),
  operatorName: Type.String({ minLength: 1 }), status: LifecycleSchema,
  roles: uniqueArray(SourceRoleSchema, { minItems: 1 }),
  canonicalHosts: uniqueArray(Type.String({ minLength: 1 }), { minItems: 1 }),
  accessModes: uniqueArray(Type.Union([Type.Literal("feed"), Type.Literal("api"), Type.Literal("web"), Type.Literal("manual")]), { minItems: 1 }),
  coverage: Type.Union([
    strictObject({ kind: Type.Literal("global"), countryCodes: Type.Array(Type.Never(), { maxItems: 0, uniqueItems: true }) }),
    strictObject({ kind: Type.Literal("countries"), countryCodes: uniqueArray(Type.String({ pattern: "^[A-Z]{2}$" }), { minItems: 1 }) }),
  ]),
  evidence: uniqueArray(EvidenceSchema, { minItems: 1 }), lastReviewedOn: Type.String({ pattern: patterns.date }),
});
export const SourceRegistrySchema = strictObject({
  schemaVersion: Type.Literal(1), registryType: Type.Literal("sources"), entries: uniqueArray(SourceEntrySchema),
});
(SourceRegistrySchema as { $id?: string }).$id = "urn:premarket-system:source-registry:v1";
export type SourceEntry = Static<typeof SourceEntrySchema>;
export type SourceRegistry = Static<typeof SourceRegistrySchema>;
