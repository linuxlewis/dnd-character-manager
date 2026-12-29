import { getDb } from "@providers/database/index.js";
import { eq } from "drizzle-orm";
import { z } from "zod";
import {
	charactersTable as characters,
	characterSharesTable as shares,
} from "../../domains/characters/schema/index.js";
import { createCharacterAttributesService } from "../../domains/characters/service/index.js";
import {
	CharacterSummarySchema,
	CharacterUserIdSchema,
} from "../../domains/characters/types/index.js";
import { toCharacterHealth } from "../../domains/health/config/index.js";
import { characterHealthTable as hp } from "../../domains/health/schema/index.js";
import {
	createCharacterItemService,
	createCharacterTreasuryService,
} from "../../domains/inventory/service/index.js";
import { createCharacterSpellService } from "../../domains/spellcasting/service/index.js";
import { SharedCharacterSchema } from "./types/index.js";

const ShareRowSchema = CharacterSummarySchema.extend({
	userId: CharacterUserIdSchema,
	includeInventory: z.boolean(),
	currentHp: z.number(),
	maxHp: z.number(),
	temporaryHp: z.number(),
});

async function getInventory(userId: string, id: string) {
	const [{ items }, { treasury }] = await Promise.all([
		createCharacterItemService().listCharacterItems(userId, id),
		createCharacterTreasuryService().getCharacterTreasury(userId, id),
	]);
	return {
		coins: treasury.balances,
		items: items.map(({ name, quantity }) => ({ name, quantity })),
	};
}

export async function getSharedCharacter(token: string) {
	const [row] = await getDb()
		.select({
			id: characters.id,
			userId: characters.userId,
			name: characters.name,
			className: characters.className,
			level: characters.level,
			includeInventory: shares.includeInventory,
			currentHp: hp.currentHp,
			maxHp: hp.maxHp,
			temporaryHp: hp.temporaryHp,
		})
		.from(shares)
		.innerJoin(characters, eq(shares.characterId, characters.id))
		.innerJoin(hp, eq(hp.characterId, characters.id))
		.where(eq(shares.token, token));
	if (!row) return null;
	const character = ShareRowSchema.parse(row);
	const { userId, id, name, className, level, includeInventory } = character;
	const [{ attributes }, { spells }, inventory] = await Promise.all([
		createCharacterAttributesService().getCharacterAttributes(userId, id),
		createCharacterSpellService().listCharacterSpells(userId, id),
		includeInventory ? getInventory(userId, id) : undefined,
	]);
	const rolls = (category: "skill" | "saving-throw") =>
		attributes.rollReference
			.filter((entry) => entry.category === category)
			.map(({ label, total }) => ({ label, total }));
	return SharedCharacterSchema.parse({
		name,
		className,
		level,
		health: toCharacterHealth(character),
		scores: attributes.scores,
		modifiers: attributes.modifiers,
		saves: rolls("saving-throw"),
		skills: rolls("skill"),
		spells: spells
			.filter((entry) => entry.source === "spell")
			.map(({ name, level }) => ({ name, level })),
		features: spells.filter((entry) => entry.source === "feature").map((entry) => entry.name),
		inventory,
	});
}
