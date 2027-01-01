import {
	createCharacterAttributesService,
	resolveCharacterShare,
} from "../../../domains/characters/service/index.js";
import {
	createCharacterItemService,
	createCharacterTreasuryService,
} from "../../../domains/inventory/service/index.js";
import { createCharacterSpellService } from "../../../domains/spellcasting/service/index.js";
import { getCharacter } from "../query.js";
import { SharedCharacterSchema } from "../types/index.js";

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
	const access = await resolveCharacterShare(token);
	if (!access) return null;
	const { userId, characterId: id, includeInventory } = access;
	const [{ name, className, level, health }, { attributes }, { spells }, inventory] =
		await Promise.all([
			getCharacter(userId, id),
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
		health,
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
