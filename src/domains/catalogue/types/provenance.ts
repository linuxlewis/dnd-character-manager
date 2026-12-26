import { z } from "zod";

export const CatalogueSourceSchema = z.enum(["foundry-dnd5e", "open5e", "dnd5eapi-legacy"]);
export const CatalogueSpellSourceSchema = CatalogueSourceSchema.or(z.literal("dnd-data"));
export type CatalogueSource = z.infer<typeof CatalogueSourceSchema>;

export const RulesVersionSchema = z.enum(["2014", "2024"]);
export type RulesVersion = z.infer<typeof RulesVersionSchema>;

export const CatalogueCapabilitySchema = z.enum(["spells", "equipment"]);
export type CatalogueCapability = z.infer<typeof CatalogueCapabilitySchema>;

export const CataloguePackSchema = z.enum(["spells24", "dnd-data-spells", "equipment24"]);
export type CataloguePack = z.infer<typeof CataloguePackSchema>;

export const SourceRevisionSchema = z
	.string()
	.min(1)
	.max(200)
	.regex(/^[A-Za-z0-9._:/-]+$/);
export type SourceRevision = z.infer<typeof SourceRevisionSchema>;

export const ImmutableSourceRevisionSchema = SourceRevisionSchema.regex(/^[0-9a-f]{40}$/);
export type ImmutableSourceRevision = z.infer<typeof ImmutableSourceRevisionSchema>;

export const CatalogueSeedCapabilityPackSchema = z.discriminatedUnion("capability", [
	z.object({ capability: z.literal("spells"), pack: z.literal("spells24") }),
	z.object({ capability: z.literal("equipment"), pack: z.literal("equipment24") }),
]);

export const CatalogueSeedProvenanceFieldsSchema = z.object({
	source: z.literal("foundry-dnd5e"),
	sourceKey: z.string().min(1).max(240),
	sourcePath: z.string().min(1).max(500),
	rulesVersion: RulesVersionSchema,
	license: z.string().max(120),
	sourcePayload: z.unknown(),
	sourceRevision: ImmutableSourceRevisionSchema,
	sourceUrl: z.string().url().max(1_000),
});

function validateFoundrySeedSourceUrl(
	value: z.infer<typeof CatalogueSeedProvenanceFieldsSchema>,
	context: z.RefinementCtx,
) {
	if (!value.sourceUrl.startsWith("https://raw.githubusercontent.com/foundryvtt/dnd5e/")) {
		context.addIssue({
			code: "custom",
			path: ["sourceUrl"],
			message: "Foundry seed sourceUrl must point to the dnd5e repository",
		});
	}
	const expectedUrl = `https://raw.githubusercontent.com/foundryvtt/dnd5e/${value.sourceRevision}/${value.sourcePath}`;
	if (value.sourceUrl !== expectedUrl) {
		context.addIssue({
			code: "custom",
			path: ["sourceUrl"],
			message: "Foundry seed sourceUrl must identify the immutable source revision and path",
		});
	}
}

const CatalogueFoundrySpellSeedProvenanceFieldsSchema = CatalogueSeedProvenanceFieldsSchema.extend({
	sourcePath: z
		.string()
		.min(1)
		.max(500)
		.regex(/^packs\/_source\/spells24\//),
	capability: z.literal("spells"),
	pack: z.literal("spells24"),
});

const CatalogueFoundryEquipmentSeedProvenanceFieldsSchema =
	CatalogueSeedProvenanceFieldsSchema.extend({
		sourcePath: z
			.string()
			.min(1)
			.max(500)
			.regex(/^packs\/_source\/equipment24\//),
		capability: z.literal("equipment"),
		pack: z.literal("equipment24"),
	});

export const CatalogueFoundrySpellSeedProvenanceSchema =
	CatalogueFoundrySpellSeedProvenanceFieldsSchema.superRefine(validateFoundrySeedSourceUrl);

export const CatalogueDndDataSpellSeedProvenanceSchema = z.object({
	source: z.literal("dnd-data"),
	sourceKey: z.string().min(1).max(240),
	sourcePath: z.literal("data/spells.json"),
	rulesVersion: RulesVersionSchema,
	license: z.literal(""),
	sourcePayload: z.unknown(),
	sourceRevision: z.literal("1.0.0"),
	sourceUrl: z.literal("https://registry.npmjs.org/dnd-data/-/dnd-data-1.0.0.tgz"),
	capability: z.literal("spells"),
	pack: z.literal("dnd-data-spells"),
});

export const CatalogueFoundryEquipmentSeedProvenanceSchema =
	CatalogueFoundryEquipmentSeedProvenanceFieldsSchema.superRefine(validateFoundrySeedSourceUrl);

export const CatalogueFoundrySeedProvenanceSchema = z
	.discriminatedUnion("capability", [
		CatalogueFoundrySpellSeedProvenanceFieldsSchema,
		CatalogueFoundryEquipmentSeedProvenanceFieldsSchema,
	])
	.superRefine(validateFoundrySeedSourceUrl);

export const CatalogueSeedProvenanceSchema = CatalogueFoundrySeedProvenanceSchema;
export type CatalogueSeedProvenance = z.infer<typeof CatalogueSeedProvenanceSchema>;
export type CatalogueSeedCapabilityPack = z.infer<typeof CatalogueSeedCapabilityPackSchema>;
export type CatalogueSeedProvenanceFields = z.infer<typeof CatalogueSeedProvenanceFieldsSchema>;
export type CatalogueFoundrySpellSeedProvenance = z.infer<
	typeof CatalogueFoundrySpellSeedProvenanceSchema
>;
export type CatalogueFoundryEquipmentSeedProvenance = z.infer<
	typeof CatalogueFoundryEquipmentSeedProvenanceSchema
>;
export type CatalogueFoundrySeedProvenance = z.infer<typeof CatalogueFoundrySeedProvenanceSchema>;
