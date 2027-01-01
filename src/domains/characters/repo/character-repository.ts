import type { DatabaseTransaction } from "@providers/database/index.js";
import { getDb } from "@providers/database/index.js";
import { and, asc, eq } from "drizzle-orm";
import { z } from "zod";
import { lockOwnedCharacter } from "../access/index.js";
import { charactersTable, characterSharesTable as shares } from "../schema/index.js";
import type { CharacterSummary } from "../types/index.js";
import {
	CharacterIdSchema,
	CharacterShareSchema,
	CharacterUserIdSchema,
	type UpdateCharacterShareRequest,
} from "../types/index.js";
import { toCharacterSummary } from "./character-mappers.js";

export interface CharacterRepository {
	listCharacters(userId: string): Promise<CharacterSummary[]>;
	transferCharactersToUser(fromUserId: string, toUserId: string): Promise<number>;
	updateCharacterLevel(userId: string, characterId: string, level: number): Promise<string | null>;
	updateCharacterName(userId: string, characterId: string, name: string): Promise<string | null>;
	updateCharacterExperience(
		userId: string,
		characterId: string,
		experiencePoints: number,
	): Promise<string | null>;
}

export function createCharacterRepository(): CharacterRepository {
	return {
		async listCharacters(userId) {
			const rows = await getDb()
				.select({
					id: charactersTable.id,
					name: charactersTable.name,
					className: charactersTable.className,
					level: charactersTable.level,
				})
				.from(charactersTable)
				.where(eq(charactersTable.userId, userId))
				.orderBy(asc(charactersTable.name));

			return rows.map(toCharacterSummary);
		},

		async transferCharactersToUser(fromUserId, toUserId) {
			const transferred = await getDb()
				.update(charactersTable)
				.set({ userId: toUserId, updatedAt: new Date() })
				.where(eq(charactersTable.userId, fromUserId))
				.returning({ id: charactersTable.id });

			return transferred.length;
		},

		async updateCharacterLevel(userId, characterId, level) {
			const [updated] = await getDb()
				.update(charactersTable)
				.set({ level, updatedAt: new Date() })
				.where(and(eq(charactersTable.id, characterId), eq(charactersTable.userId, userId)))
				.returning({ id: charactersTable.id });

			if (!updated) return null;
			return CharacterIdSchema.parse(updated.id);
		},

		async updateCharacterName(userId, characterId, name) {
			const [updated] = await getDb()
				.update(charactersTable)
				.set({ name, updatedAt: new Date() })
				.where(and(eq(charactersTable.id, characterId), eq(charactersTable.userId, userId)))
				.returning({ id: charactersTable.id });

			if (!updated) return null;
			return CharacterIdSchema.parse(updated.id);
		},

		async updateCharacterExperience(userId, characterId, experiencePoints) {
			const [updated] = await getDb()
				.update(charactersTable)
				.set({ experiencePoints, updatedAt: new Date() })
				.where(and(eq(charactersTable.id, characterId), eq(charactersTable.userId, userId)))
				.returning({ id: charactersTable.id });

			if (!updated) return null;
			return CharacterIdSchema.parse(updated.id);
		},
	};
}

export async function insertCharacterIdentity(
	userId: string,
	input: Omit<CharacterSummary, "id">,
	transaction: DatabaseTransaction,
) {
	const [created] = await transaction
		.insert(charactersTable)
		.values({ userId, ...input })
		.returning({ id: charactersTable.id });
	return CharacterIdSchema.parse(created?.id);
}

export async function accessCharacterShare(
	userId: string,
	characterId: string,
	change?: UpdateCharacterShareRequest,
	newToken?: string,
) {
	return getDb().transaction(async (tx) => {
		if (!(await lockOwnedCharacter(userId, characterId, tx))) return null;
		const matches = eq(shares.characterId, characterId);
		if (change?.action === "disable") await tx.delete(shares).where(matches);
		if (change?.action === "enable" && newToken)
			await tx
				.insert(shares)
				.values({ characterId, token: newToken })
				.onConflictDoNothing({ target: shares.characterId });
		if (change?.action === "regenerate" && newToken)
			await tx.update(shares).set({ token: newToken }).where(matches);
		if (change?.action === "inventory")
			await tx.update(shares).set({ includeInventory: change.includeInventory }).where(matches);
		const [row] = await tx
			.select({ token: shares.token, includeInventory: shares.includeInventory })
			.from(shares)
			.where(matches);
		return CharacterShareSchema.parse(row ?? { token: null, includeInventory: false });
	});
}

const ShareAccessSchema = z.object({
	userId: CharacterUserIdSchema,
	characterId: CharacterIdSchema,
	includeInventory: z.boolean(),
});
export async function findCharacterShareAccess(token: string) {
	const [row] = await getDb()
		.select({
			userId: charactersTable.userId,
			characterId: shares.characterId,
			includeInventory: shares.includeInventory,
		})
		.from(shares)
		.innerJoin(charactersTable, eq(shares.characterId, charactersTable.id))
		.where(eq(shares.token, token));
	return row ? ShareAccessSchema.parse(row) : null;
}
