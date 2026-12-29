import { userTable } from "@providers/auth/schema.js";
import { closeDb, getDb } from "@providers/database/index.js";
import { eq } from "drizzle-orm";
import { afterAll, expect, it } from "vitest";
import { manageCharacterShare } from "../../domains/characters/service/index.js";
import { createCharacterItemService } from "../../domains/inventory/service/index.js";
import { createCharacter } from "../character-detail/workflows/create-character.js";
import { getSharedCharacter } from "./query.js";

afterAll(closeDb);
it("projects only item quantities, names and coins while inventory sharing is enabled", async () => {
	const owner = crypto.randomUUID();
	const db = getDb();
	try {
		await db.insert(userTable).values({ id: owner, name: "Owner", email: `${owner}@example.test` });
		const { id } = await createCharacter({
			userId: owner,
			name: "Keira",
			className: "Rogue",
			level: 4,
			maxHp: 22,
		});
		await createCharacterItemService().createCharacterItem(owner, id, {
			name: "Pearl",
			type: "misc",
			category: "Gem",
			quantity: 2,
			properties: {},
			notes: "Private notes",
		});
		const { token } = await manageCharacterShare(owner, id, { action: "enable" });
		if (!token) throw new Error("Missing share token");
		await manageCharacterShare(owner, id, { action: "inventory", includeInventory: true });
		expect((await getSharedCharacter(token))?.inventory).toEqual({
			items: [{ name: "Pearl", quantity: 2 }],
			coins: { cp: 0, sp: 0, gp: 0, pp: 0 },
		});
		await manageCharacterShare(owner, id, { action: "inventory", includeInventory: false });
		expect((await getSharedCharacter(token))?.inventory).toBeUndefined();
	} finally {
		await db.delete(userTable).where(eq(userTable.id, owner));
	}
});
