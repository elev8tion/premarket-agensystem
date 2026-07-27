import { Type, type Static } from "@sinclair/typebox";
import { EvidenceSchema, LifecycleSchema, patterns, strictObject, uniqueArray } from "./common.js";

export const ExchangeEntrySchema = strictObject({
  id: Type.String({ pattern: patterns.exchangeId }), displayName: Type.String({ minLength: 1 }),
  operatorName: Type.String({ minLength: 1 }), status: LifecycleSchema,
  venueCode: Type.String({ pattern: "^[A-Z0-9]{4}$" }), countryCode: Type.String({ pattern: "^[A-Z]{2}$" }),
  timezone: Type.String({ minLength: 1 }), currencyCode: Type.String({ pattern: "^[A-Z]{3}$" }),
  regularSessionLocal: strictObject({
    opensAt: Type.String({ pattern: "^(?:[01][0-9]|2[0-3]):[0-5][0-9]$" }),
    closesAt: Type.String({ pattern: "^(?:[01][0-9]|2[0-3]):[0-5][0-9]$" }),
  }),
  supportsEarlyClose: Type.Boolean(),
  calendarProviderId: Type.Union([Type.String({ pattern: patterns.providerId }), Type.Null()]),
  officialSourceId: Type.Union([Type.String({ pattern: patterns.sourceId }), Type.Null()]),
  evidence: uniqueArray(EvidenceSchema, { minItems: 1 }), lastReviewedOn: Type.String({ pattern: patterns.date }),
});
export const ExchangeRegistrySchema = strictObject({
  schemaVersion: Type.Literal(1), registryType: Type.Literal("exchanges"), entries: uniqueArray(ExchangeEntrySchema),
});
(ExchangeRegistrySchema as { $id?: string }).$id = "urn:premarket-system:exchange-registry:v1";
export type ExchangeEntry = Static<typeof ExchangeEntrySchema>;
export type ExchangeRegistry = Static<typeof ExchangeRegistrySchema>;
