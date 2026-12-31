import { z } from "zod";
import {
	CharacterAbilityModifiersSchema,
	CharacterAbilityScoresSchema,
	CharacterClassNameSchema,
	CharacterExperiencePointsSchema,
	CharacterExperienceProgressSchema,
	CharacterLevelSchema,
	CharacterNameSchema,
	CharacterSummarySchema,
} from "../../../domains/characters/types/index.js";
import {
	CharacterHealthSchema,
	HealthChangeResponseSchema,
	MaxHitPointsSchema,
} from "../../../domains/health/types/index.js";
import { CurrencyBalanceSchema } from "../../../domains/inventory/types/index.js";
export const CreateCharacterRequestSchema = z.object({
	name: CharacterNameSchema,
	className: CharacterClassNameSchema,
	level: CharacterLevelSchema,
	maxHp: MaxHitPointsSchema,
});
export type CreateCharacterRequest = z.infer<typeof CreateCharacterRequestSchema>;

export const CharacterDetailSchema = CharacterSummarySchema.extend({
	experiencePoints: CharacterExperiencePointsSchema,
	experience: CharacterExperienceProgressSchema,
	health: CharacterHealthSchema,
	recentHealthChanges: z.array(HealthChangeResponseSchema).max(5),
});
export type CharacterDetail = z.infer<typeof CharacterDetailSchema>;

export const CharacterDetailResponseSchema = z.object({
	character: CharacterDetailSchema,
});
export type CharacterDetailResponse = z.infer<typeof CharacterDetailResponseSchema>;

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
