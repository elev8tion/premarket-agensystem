import { Type, type Static, type TSchema } from "@sinclair/typebox";

export const patterns = {
  providerId: "^provider-[0-9]{4}$",
  sourceId: "^source-[0-9]{4}$",
  exchangeId: "^exchange-[0-9]{4}$",
  evidenceId: "^evidence-[0-9]{4}$",
  decisionId: "^decision-[a-z0-9]+(?:-[a-z0-9]+)*$",
  criterionId: "^criterion-[a-z0-9]+(?:-[a-z0-9]+)*$",
  date: "^[0-9]{4}-[0-9]{2}-[0-9]{2}$",
} as const;

export const strictObject = <T extends Record<string, TSchema>>(properties: T) =>
  Type.Object(properties, { additionalProperties: false });

export const EvidenceSchema = strictObject({
  id: Type.String({ pattern: patterns.evidenceId }),
  kind: Type.Union([
    Type.Literal("primary-documentation"), Type.Literal("operator-terms"),
    Type.Literal("service-status"), Type.Literal("market-calendar"),
    Type.Literal("regulatory-record"),
  ]),
  url: Type.String({ minLength: 1 }),
  retrievedOn: Type.String({ pattern: patterns.date }),
});
export type Evidence = Static<typeof EvidenceSchema>;

export const LifecycleSchema = Type.Union([
  Type.Literal("candidate"), Type.Literal("evaluating"), Type.Literal("approved"),
  Type.Literal("rejected"), Type.Literal("deferred"),
]);
export type Lifecycle = Static<typeof LifecycleSchema>;

export const uniqueArray = <T extends TSchema>(items: T, options: Record<string, unknown> = {}) =>
  Type.Array(items, { uniqueItems: true, ...options });
