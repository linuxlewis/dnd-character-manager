import { randomBytes } from "node:crypto";
import type { DatabaseTransaction } from "@providers/database/index.js";
import { getDb } from "@providers/database/index.js";
import { findOwnedCharacter } from "../access/index.js";
import {
	accessCharacterShare,
	findCharacterShareAccess,
	insertCharacterIdentity,
} from "../repo/character-repository.js";
import type { CharacterRepository } from "../repo/index.js";
import { createCharacterRepository } from "../repo/index.js";
import type {
	CharacterSummary,
	UpdateCharacterExperienceRequest,
	UpdateCharacterLevelRequest,
	UpdateCharacterNameRequest,
	UpdateCharacterShareRequest,
} from "../types/index.js";
import { CharacterSummarySchema, CharacterUserIdSchema, ShareTokenSchema } from "../types/index.js";
import { CharacterNotFoundError } from "./character-errors.js";

export interface CharacterService {
	listCharacters(userId: string): Promise<CharacterSummary[]>;
	transferCharactersToUser(fromUserId: string, toUserId: string): Promise<number>;
	updateCharacterLevel(
		userId: string,
		characterId: string,
		input: UpdateCharacterLevelRequest,
	): Promise<string>;
	updateCharacterName(
		userId: string,
		characterId: string,
		input: UpdateCharacterNameRequest,
	): Promise<string>;
	updateCharacterExperience(
		userId: string,
		characterId: string,
		input: UpdateCharacterExperienceRequest,
	): Promise<string>;
}

export function createCharacterService(
	repository: CharacterRepository = createCharacterRepository(),
): CharacterService {
	return {
		listCharacters(userId) {
			return repository.listCharacters(userId);
		},

		transferCharactersToUser(fromUserId, toUserId) {
			if (fromUserId === toUserId) return Promise.resolve(0);
			return repository.transferCharactersToUser(fromUserId, toUserId);
		},

		async updateCharacterLevel(userId, characterId, input) {
			const character = await repository.updateCharacterLevel(userId, characterId, input.level);
			if (!character) throw new CharacterNotFoundError();
			return character;
		},

		async updateCharacterName(userId, characterId, input) {
			const character = await repository.updateCharacterName(
				userId,
				characterId,
				input.name.trim(),
			);
			if (!character) throw new CharacterNotFoundError();
			return character;
		},

		async updateCharacterExperience(userId, characterId, input) {
			const character = await repository.updateCharacterExperience(
				userId,
				characterId,
				input.experiencePoints,
			);
			if (!character) throw new CharacterNotFoundError();
			return character;
		},
	};
}

const CharacterIdentityInputSchema = CharacterSummarySchema.omit({ id: true });

export function initializeCharacterIdentity(
	userId: string,
	input: Omit<CharacterSummary, "id">,
	transaction: DatabaseTransaction,
) {
	const identity = CharacterIdentityInputSchema.parse({ ...input, name: input.name.trim() });
	return insertCharacterIdentity(CharacterUserIdSchema.parse(userId), identity, transaction);
}

export async function requireOwnedCharacter(userId: string, characterId: string) {
	const character = await findOwnedCharacter(userId, characterId, getDb());
	if (!character) throw new CharacterNotFoundError();
	return character;
}

export async function manageCharacterShare(
	userId: string,
	characterId: string,
	change?: UpdateCharacterShareRequest,
) {
	const token =
		change?.action === "enable" || change?.action === "regenerate"
			? randomBytes(24).toString("hex")
			: undefined;
	const share = await accessCharacterShare(userId, characterId, change, token);
	if (!share) throw new CharacterNotFoundError();
	return share;
}

export function resolveCharacterShare(token: string) {
	return findCharacterShareAccess(ShareTokenSchema.parse(token));
}
