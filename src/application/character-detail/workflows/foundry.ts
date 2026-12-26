import { randomBytes } from "node:crypto";
import { createCharacterAttributesService } from "../../../domains/characters/service/index.js";
import { SKILL_TO_ABILITY, type SkillKey } from "../../../domains/characters/types/index.js";
import {
	createCharacterItemService,
	createCharacterTreasuryService,
} from "../../../domains/inventory/service/index.js";
import { createCharacterSpellService } from "../../../domains/spellcasting/service/index.js";
import { getCharacter } from "../query.js";

const skills = {
	athletics: "ath",
	acrobatics: "acr",
	"sleight-of-hand": "slt",
	stealth: "ste",
	arcana: "arc",
	history: "his",
	investigation: "inv",
	nature: "nat",
	religion: "rel",
	"animal-handling": "ani",
	insight: "ins",
	medicine: "med",
	perception: "prc",
	survival: "sur",
	deception: "dec",
	intimidation: "itm",
	performance: "prf",
	persuasion: "per",
} satisfies Record<SkillKey, string>;
const ranks = { none: 0, half: 0.5, proficient: 1, expertise: 2 };

// Foundry v13, dnd5e 5.2.1 (the catalogue pin). Class items determine actor level.
export async function exportFoundryActor(userId: string, id: string) {
	const character = await getCharacter(userId, id);
	const [{ attributes }, { spells }, { items }, { treasury }] = await Promise.all([
		createCharacterAttributesService().getCharacterAttributes(userId, id),
		createCharacterSpellService().listCharacterSpells(userId, id),
		createCharacterItemService().listCharacterItems(userId, id),
		createCharacterTreasuryService().getCharacterTreasury(userId, id),
	]);
	const { currentHp, maxHp, temporaryHp } = character.health;
	// Current HP includes the temporary pool here. Foundry tracks it separately.
	const temp = Math.min(currentHp, temporaryHp);
	return {
		name: character.name,
		type: "character",
		system: {
			details: { xp: { value: character.experiencePoints } },
			attributes: { hp: { value: currentHp - temp, max: maxHp, temp } },
			abilities: Object.fromEntries(
				attributes.savingThrowProficiencies.map(({ key, rank }) => [
					key.slice(0, 3),
					{ value: attributes.scores[key], proficient: ranks[rank] },
				]),
			),
			skills: Object.fromEntries(
				attributes.skillProficiencies.map(({ key, rank }) => [
					skills[key],
					{ value: ranks[rank], ability: SKILL_TO_ABILITY[key].slice(0, 3) },
				]),
			),
			currency: treasury.balances,
		},
		items: [
			{
				name: character.className,
				type: "class",
				system: { levels: character.level, identifier: character.className.toLowerCase() },
			},
			...spells.map(({ name, source, level }) =>
				source === "feature"
					? { name, type: "feat", system: {} }
					: { name, type: "spell", system: { level } },
			),
			...items.map(({ name, type, quantity, rarity, weight, estimatedValue }) => ({
				name,
				type: ["potion", "scroll", "consumable"].includes(type) ? "consumable" : "loot",
				system: {
					quantity,
					weight: weight === null ? undefined : { value: weight, units: "lb" },
					price:
						estimatedValue === null ? undefined : { value: estimatedValue, denomination: "gp" },
					rarity: rarity === "very_rare" ? "veryRare" : (rarity ?? undefined),
					...(type === "potion" || type === "scroll" ? { type: { value: type } } : {}),
				},
			})),
		].map((item) => ({ ...item, _id: randomBytes(8).toString("hex") })),
	};
}
