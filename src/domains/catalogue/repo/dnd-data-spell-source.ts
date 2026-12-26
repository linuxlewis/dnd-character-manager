import { readFile } from "node:fs/promises";
import { z } from "zod";
import { spellNameSlug } from "../config/spell-name.js";
import type { CatalogueSpellSeed } from "../types/index.js";
import { CatalogueSpellSeedSchema } from "../types/index.js";

export const DND_DATA_BOOKS = [
	"Player's Handbook (2024)",
	"Tasha's Cauldron of Everything",
	"Xanathar's Guide to Everything",
] as const;

const DndDataSpellSchema = z
	.object({
		name: z.string().min(1),
		description: z.string().min(1),
		properties: z
			.object({
				Category: z.literal("Spells"),
				Level: z.number().int().min(0).max(9),
				School: z.string().optional(),
				Components: z.string().optional(),
				"Casting Time": z.string().optional(),
				"data-RangeAoe": z.string().optional(),
			})
			.passthrough(),
		publisher: z.literal("Wizards of the Coast"),
		book: z.enum(DND_DATA_BOOKS),
	})
	.passthrough();

export type DndDataBook = (typeof DND_DATA_BOOKS)[number];

export async function loadDndDataSpellSeeds(): Promise<
	Array<{ book: DndDataBook; seed: CatalogueSpellSeed }>
> {
	const path = new URL(import.meta.resolve("dnd-data/spells"));
	const payload = z
		.array(z.looseObject({ book: z.string().optional() }))
		.parse(JSON.parse(await readFile(path, "utf8")));
	return DND_DATA_BOOKS.flatMap((book) =>
		payload
			.filter((entry) => entry.book === book)
			.map((entry) => ({ book, seed: parseDndDataSpell(entry) })),
	);
}

function parseDndDataSpell(entry: unknown): CatalogueSpellSeed {
	const sourcePayload = DndDataSpellSchema.parse(entry);
	const rulesVersion = sourcePayload.book === DND_DATA_BOOKS[0] ? "2024" : "2014";
	const [description, ...higherLevel] = sourcePayload.description
		.trim()
		.replace(/Rang e:/g, "Range:")
		.replace(/ +:/g, ":")
		.split(/ (?:At Higher Levels|Using a Higher-Level Spell Slot)\. /i);
	const slug = spellNameSlug(sourcePayload.name);
	const spellIndex = `dnd-data-${slug}`;
	const metadata = [
		field("Casting Time", sourcePayload.properties["Casting Time"]),
		field("Range", sourcePayload.properties["data-RangeAoe"]),
		field("Components", sourcePayload.properties.Components),
		field("School", sourcePayload.properties.School),
		field("Book", sourcePayload.book),
	].filter((value) => value !== null);
	return CatalogueSpellSeedSchema.parse({
		source: "dnd-data",
		sourceKey: `${spellNameSlug(sourcePayload.book)}:${slug}`,
		sourcePath: "data/spells.json",
		rulesVersion,
		license: "",
		sourcePayload,
		sourceRevision: "1.0.0",
		sourceUrl: "https://registry.npmjs.org/dnd-data/-/dnd-data-1.0.0.tgz",
		capability: "spells",
		pack: "dnd-data-spells",
		spellIndex,
		name: sourcePayload.name,
		level: sourcePayload.properties.Level,
		url: `/api/${rulesVersion}/spells/${spellIndex}`,
		desc: [description],
		higherLevel,
		metadata,
	});
}

function field(label: string, value: string | undefined) {
	const trimmed = value?.trim();
	return trimmed ? { label, value: trimmed } : null;
}
