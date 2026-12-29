import { z } from "zod";
import {
	CharacterAbilityModifiersSchema,
	CharacterAbilityScoresSchema,
	CharacterClassNameSchema,
	CharacterLevelSchema,
	CharacterNameSchema,
} from "../../../domains/characters/types/index.js";
import { CharacterHealthSchema } from "../../../domains/health/types/index.js";
import { CurrencyBalanceSchema } from "../../../domains/inventory/types/index.js";

const publicRoll = z.object({ label: z.string(), total: z.number().int() });
export const SharedCharacterSchema = z.object({
	name: CharacterNameSchema,
	className: CharacterClassNameSchema,
	level: CharacterLevelSchema,
	health: CharacterHealthSchema,
	scores: CharacterAbilityScoresSchema,
	modifiers: CharacterAbilityModifiersSchema,
	saves: z.array(publicRoll),
	skills: z.array(publicRoll),
	spells: z.array(z.object({ name: z.string(), level: z.number().int() })),
	features: z.array(z.string()),
	inventory: z
		.object({
			coins: CurrencyBalanceSchema,
			items: z.array(z.object({ name: z.string(), quantity: z.number().int() })),
		})
		.optional(),
});
export type SharedCharacter = z.infer<typeof SharedCharacterSchema>;
