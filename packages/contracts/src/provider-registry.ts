import { Type, type Static } from "@sinclair/typebox";
import { EvidenceSchema, LifecycleSchema, patterns, strictObject, uniqueArray } from "./common.js";

export const ProviderCapabilityCodeSchema = Type.Union([
  Type.Literal("paper-orders"), Type.Literal("client-order-id"),
  Type.Literal("order-reconciliation"), Type.Literal("partial-fill-events"),
  Type.Literal("extended-hours-orders"), Type.Literal("real-time-quotes"),
  Type.Literal("quote-timestamps"), Type.Literal("top-movers"),
  Type.Literal("historical-daily-bars"), Type.Literal("exchange-calendar"),
  Type.Literal("holidays"), Type.Literal("early-closes"),
]);
export const ProviderEnvironmentSchema = Type.Union([
  Type.Literal("sandbox"), Type.Literal("paper"), Type.Literal("live"),
]);
export const ProviderCapabilitySchema = strictObject({
  code: ProviderCapabilityCodeSchema,
  availability: Type.Union([Type.Literal("available"), Type.Literal("unavailable"), Type.Literal("unknown")]),
  environments: uniqueArray(ProviderEnvironmentSchema),
  evidenceIds: uniqueArray(Type.String({ pattern: patterns.evidenceId }), { minItems: 1 }),
});
export const ProviderEntrySchema = strictObject({
  id: Type.String({ pattern: patterns.providerId }), displayName: Type.String({ minLength: 1 }),
  operatorName: Type.String({ minLength: 1 }), status: LifecycleSchema,
  serviceKinds: uniqueArray(Type.Union([Type.Literal("broker-execution"), Type.Literal("market-data"), Type.Literal("exchange-calendar")]), { minItems: 1 }),
  environments: uniqueArray(ProviderEnvironmentSchema, { minItems: 1 }),
  capabilities: uniqueArray(ProviderCapabilitySchema), evidence: uniqueArray(EvidenceSchema, { minItems: 1 }),
  lastReviewedOn: Type.String({ pattern: patterns.date }),
});
export const ProviderRegistrySchema = strictObject({
  schemaVersion: Type.Literal(1), registryType: Type.Literal("providers"),
  entries: uniqueArray(ProviderEntrySchema),
});
// Set IDs directly because strictObject deliberately accepts only properties.
(ProviderRegistrySchema as { $id?: string }).$id = "urn:premarket-system:provider-registry:v1";
export type ProviderEntry = Static<typeof ProviderEntrySchema>;
export type ProviderRegistry = Static<typeof ProviderRegistrySchema>;
