import { userTable } from "@providers/auth/schema.js";
import { closeDb, getDb } from "@providers/database/index.js";
import { eq, inArray } from "drizzle-orm";
import Fastify from "fastify";
import { afterAll, expect, it } from "vitest";
import { createCharacterAttributesService } from "../../../domains/characters/service/index.js";
import { ABILITY_KEYS, SKILL_KEYS } from "../../../domains/characters/types/index.js";
import { characterHealthTable } from "../../../domains/health/schema/index.js";
import { inventoryTreasuriesTable } from "../../../domains/inventory/schema/index.js";
import { createCharacterItemService } from "../../../domains/inventory/service/index.js";
import { characterSpellsTable } from "../../../domains/spellcasting/schema/index.js";
import { registerCharacterDetailRoutes } from "../handlers/detail.js";
import { createCharacter } from "./create-character.js";

afterAll(closeDb);
it("downloads stored actor data only for the signed-in owner", async () => {
	const owner = crypto.randomUUID(),
		other = crypto.randomUUID();
	const db = getDb();
	const app = Fastify();
	const user = { id: owner, name: "Owner", isAnonymous: false };
	await registerCharacterDetailRoutes(app, { getCurrentUser: async () => ({ user }) });
	try {
		await db
			.insert(userTable)
			.values([owner, other].map((id) => ({ id, name: "Test", email: `${id}@example.test` })));
		const { id, experiencePoints } = await createCharacter({
			userId: owner,
			name: "Mira",
			className: "Wizard",
			level: 4,
			maxHp: 20,
		});
		await db
			.update(characterHealthTable)
			.set({ currentHp: 23, temporaryHp: 3 })
			.where(eq(characterHealthTable.characterId, id));
		await createCharacterAttributesService().updateCharacterAttributes(owner, id, {
			scores: {
				strength: 8,
				dexterity: 11,
				constitution: 12,
				intelligence: 18,
				wisdom: 13,
				charisma: 10,
			},
			savingThrowProficiencies: ABILITY_KEYS.map((key) => ({
				key,
				rank: key === "intelligence" ? "proficient" : "none",
			})),
			skillProficiencies: SKILL_KEYS.map((key) => ({
				key,
				rank: key === "arcana" ? "expertise" : key === "stealth" ? "half" : "none",
			})),
		});
		await db.insert(characterSpellsTable).values({
			characterId: id,
			slotLevel: 1,
			spellIndex: "shield",
			spellName: "Shield",
			spellLevel: 1,
			spellUrl: "/api/2024/spells/shield",
		});
		const { item } = await createCharacterItemService().createCharacterItem(owner, id, {
			name: "Pearl",
			type: "misc",
			category: "Gem",
			quantity: 2,
			properties: {},
		});
		await db
			.insert(inventoryTreasuriesTable)
			.values({ inventoryScopeId: item.inventoryScopeId, gold: 17 })
			.onConflictDoUpdate({ target: inventoryTreasuriesTable.inventoryScopeId, set: { gold: 17 } });
		const url = `/api/characters/${id}/foundry`;
		const response = await app.inject({ url });
		expect(response.statusCode).toBe(200);
		expect(response.headers["content-disposition"]).toContain(
			'attachment; filename="foundry-Mira.json"',
		);
		expect(response.json()).toMatchObject({
			name: "Mira",
			type: "character",
			system: {
				details: { xp: { value: experiencePoints } },
				attributes: { hp: { value: 20, max: 20, temp: 3 } },
				abilities: { int: { value: 18, proficient: 1 }, str: { value: 8, proficient: 0 } },
				skills: { arc: { value: 2, ability: "int" }, ste: { value: 0.5 } },
				currency: { gp: 17 },
			},
			items: [
				{ type: "class", name: "Wizard", system: { levels: 4 } },
				{ type: "spell", name: "Shield", system: { level: 1 } },
				{ type: "loot", name: "Pearl", system: { quantity: 2 } },
			],
		});
		expect(response.json().system.attributes).not.toHaveProperty("ac");
		user.id = other;
		expect((await app.inject({ url })).statusCode).toBe(404);
		user.id = owner;
		user.isAnonymous = true;
		expect((await app.inject({ url })).statusCode).toBe(401);
	} finally {
		await app.close();
		await db.delete(userTable).where(inArray(userTable.id, [owner, other]));
	}
});
