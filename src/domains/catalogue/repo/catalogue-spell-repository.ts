import { getDb } from "@providers/database/index.js";
import { and, asc, count, eq, gt, ilike, lte, sql } from "drizzle-orm";
import { z } from "zod";
import { canonicalSpellName } from "../config/spell-name.js";
import { catalogueSpellsTable } from "../schema/index.js";
import type {
	CatalogueSpellDetails,
	CatalogueSpellSearchResult,
	CatalogueSpellSeed,
} from "../types/index.js";
import {
	CatalogueSpellDetailsSchema,
	CatalogueSpellDetailTextSchema,
	CatalogueSpellMetadataItemSchema,
	CatalogueSpellSearchResultSchema,
	CatalogueSpellSeedSchema,
	CatalogueSpellSourceSchema,
	RulesVersionSchema,
} from "../types/index.js";

const CatalogueSpellRowSchema = z.object({
	source: CatalogueSpellSourceSchema,
	sourceKey: z.string(),
	sourcePath: z.string(),
	rulesVersion: RulesVersionSchema,
	license: z.string(),
	spellIndex: z.string(),
	spellName: z.string(),
	spellLevel: z.number().int(),
	spellUrl: z.string(),
	spellDesc: z.array(CatalogueSpellDetailTextSchema),
	spellHigherLevel: z.array(CatalogueSpellDetailTextSchema),
	spellMetadata: z.array(CatalogueSpellMetadataItemSchema),
	sourcePayload: z.unknown(),
});

export interface SearchCatalogueSpellsInput {
	query: string;
	slotLevel: number;
}

export interface CatalogueSpellRepository {
	upsertSpells(spells: CatalogueSpellSeed[]): Promise<number>;
	countSpells(source?: CatalogueSpellDetails["source"]): Promise<number>;
	findSrdSpellNames(): Promise<string[]>;
	searchSpells(input: SearchCatalogueSpellsInput): Promise<CatalogueSpellSearchResult[]>;
	findSpell(spellIndex: string): Promise<CatalogueSpellDetails | null>;
}

export function createCatalogueSpellRepository(): CatalogueSpellRepository {
	return {
		async upsertSpells(spells) {
			const parsed = z.array(CatalogueSpellSeedSchema).parse(spells);
			if (parsed.length === 0) return 0;

			await getDb()
				.insert(catalogueSpellsTable)
				.values(parsed.map(toCatalogueSpellInsert))
				.onConflictDoUpdate({
					target: catalogueSpellsTable.spellIndex,
					set: {
						source: sql.raw("excluded.source"),
						sourceKey: sql.raw("excluded.source_key"),
						sourcePath: sql.raw("excluded.source_path"),
						rulesVersion: sql.raw("excluded.rules_version"),
						license: sql.raw("excluded.license"),
						spellName: sql.raw("excluded.spell_name"),
						spellLevel: sql.raw("excluded.spell_level"),
						spellUrl: sql.raw("excluded.spell_url"),
						spellDesc: sql.raw("excluded.spell_desc"),
						spellHigherLevel: sql.raw("excluded.spell_higher_level"),
						spellMetadata: sql.raw("excluded.spell_metadata"),
						sourcePayload: sql.raw("excluded.source_payload"),
						updatedAt: sql`now()`,
					},
				});

			return parsed.length;
		},

		async countSpells(source) {
			const [row] = await getDb()
				.select({ value: count() })
				.from(catalogueSpellsTable)
				.where(source ? eq(catalogueSpellsTable.source, source) : undefined);
			return Number(row?.value ?? 0);
		},

		async findSrdSpellNames() {
			const rows = await getDb()
				.select({ name: catalogueSpellsTable.spellName })
				.from(catalogueSpellsTable)
				.where(eq(catalogueSpellsTable.source, "foundry-dnd5e"));
			return z
				.array(z.object({ name: z.string() }))
				.parse(rows)
				.map((row) => row.name);
		},

		async searchSpells(input) {
			const query = input.query.trim();
			if (!query) return [];

			const rows = await getDb()
				.select(catalogueSpellColumns())
				.from(catalogueSpellsTable)
				.where(
					and(
						spellBucketCondition(input.slotLevel),
						ilike(catalogueSpellsTable.spellName, `%${query}%`),
					),
				)
				.orderBy(asc(catalogueSpellsTable.spellLevel), asc(catalogueSpellsTable.spellName));

			const preferred = new Map<string, (typeof rows)[number]>();
			for (const row of rows) {
				const key = canonicalSpellName(row.spellName);
				const current = preferred.get(key);
				if (!current || (row.source === "foundry-dnd5e" && current.source !== "foundry-dnd5e")) {
					preferred.set(key, row);
				}
			}
			return [...preferred.values()]
				.sort(
					(left, right) =>
						left.spellLevel - right.spellLevel || left.spellName.localeCompare(right.spellName),
				)
				.map(toCatalogueSpellSearchResult);
		},

		async findSpell(spellIndex) {
			const [row] = await getDb()
				.select(catalogueSpellColumns())
				.from(catalogueSpellsTable)
				.where(eq(catalogueSpellsTable.spellIndex, spellIndex))
				.limit(1);

			return row ? toCatalogueSpellDetails(row) : null;
		},
	};
}

function spellBucketCondition(slotLevel: number) {
	if (slotLevel === 0) return eq(catalogueSpellsTable.spellLevel, 0);
	return and(
		gt(catalogueSpellsTable.spellLevel, 0),
		lte(catalogueSpellsTable.spellLevel, slotLevel),
	);
}

export function toCatalogueSpellSearchResult(row: unknown): CatalogueSpellSearchResult {
	const parsed = CatalogueSpellRowSchema.parse(row);
	return CatalogueSpellSearchResultSchema.parse({
		spellIndex: parsed.spellIndex,
		name: parsed.spellName,
		level: parsed.spellLevel,
		url: parsed.spellUrl,
	});
}

export function toCatalogueSpellDetails(row: unknown): CatalogueSpellDetails {
	const parsed = CatalogueSpellRowSchema.parse(row);
	return CatalogueSpellDetailsSchema.parse({
		source: parsed.source,
		sourceKey: parsed.sourceKey,
		sourcePath: parsed.sourcePath,
		rulesVersion: parsed.rulesVersion,
		license: parsed.license,
		spellIndex: parsed.spellIndex,
		name: parsed.spellName,
		level: parsed.spellLevel,
		url: parsed.spellUrl,
		desc: parsed.spellDesc,
		higherLevel: parsed.spellHigherLevel,
		metadata: parsed.spellMetadata,
		sourcePayload: parsed.sourcePayload,
	});
}

function toCatalogueSpellInsert(spell: CatalogueSpellSeed) {
	return {
		source: spell.source,
		sourceKey: spell.sourceKey,
		sourcePath: spell.sourcePath,
		rulesVersion: spell.rulesVersion,
		license: spell.license,
		spellIndex: spell.spellIndex,
		spellName: spell.name,
		spellLevel: spell.level,
		spellUrl: spell.url,
		spellDesc: spell.desc,
		spellHigherLevel: spell.higherLevel,
		spellMetadata: spell.metadata,
		sourcePayload: spell.sourcePayload,
	};
}

function catalogueSpellColumns() {
	return {
		source: catalogueSpellsTable.source,
		sourceKey: catalogueSpellsTable.sourceKey,
		sourcePath: catalogueSpellsTable.sourcePath,
		rulesVersion: catalogueSpellsTable.rulesVersion,
		license: catalogueSpellsTable.license,
		spellIndex: catalogueSpellsTable.spellIndex,
		spellName: catalogueSpellsTable.spellName,
		spellLevel: catalogueSpellsTable.spellLevel,
		spellUrl: catalogueSpellsTable.spellUrl,
		spellDesc: catalogueSpellsTable.spellDesc,
		spellHigherLevel: catalogueSpellsTable.spellHigherLevel,
		spellMetadata: catalogueSpellsTable.spellMetadata,
		sourcePayload: catalogueSpellsTable.sourcePayload,
	};
}
