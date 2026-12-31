import { userTable } from "@providers/auth/schema.js";
import { closeDb, getDb } from "@providers/database/index.js";
import { eq } from "drizzle-orm";
import Fastify from "fastify";
import { afterAll, expect, it } from "vitest";
import { registerCharacterRoutes } from "../../../domains/characters/runtime/index.js";
import { createCharacter } from "../workflows/create-character.js";
import { registerSharedCharacterRoutes } from "./share.js";

afterAll(closeDb);
it("restricts settings to the owner and invalidates rotated and disabled links", async () => {
	const owner = crypto.randomUUID();
	const user = { id: owner, name: "Owner", isAnonymous: false };
	const db = getDb();
	const app = Fastify();
	await registerCharacterRoutes(app, { getCurrentUser: async () => ({ user }) });
	registerSharedCharacterRoutes(app);
	try {
		await db
			.insert(userTable)
			.values({ id: owner, name: user.name, email: `${owner}@example.test` });
		const { id } = await createCharacter({
			userId: owner,
			name: "Mira",
			className: "Wizard",
			level: 3,
			maxHp: 24,
		});
		const url = `/api/characters/${id}/share`;
		const change = (action: string) => app.inject({ url, method: "PUT", payload: { action } });
		const { token, includeInventory } = (await change("enable")).json();
		expect(token).toMatch(/^[0-9a-f]{48}$/);
		expect(includeInventory).toBe(false);
		user.id = crypto.randomUUID();
		expect((await app.inject({ url })).statusCode).toBe(404);
		expect((await change("disable")).statusCode).toBe(404);
		const result = await app.inject({ url: `/api/shared/${token}` });
		expect(result.statusCode).toBe(200);
		expect(result.headers["cache-control"]).toBe("no-store");
		expect(result.headers["set-cookie"]).toBeUndefined();
		expect(result.json()).not.toHaveProperty("inventory");
		expect(result.body).not.toMatch(/email|userId|characterId|createdAt|updatedAt|"id":/);
		expect(result.body).not.toContain(owner);
		user.id = owner;
		const rotated = (await change("regenerate")).json().token;
		expect(rotated).not.toBe(token);
		expect((await app.inject({ url: `/s/${token}` })).statusCode).toBe(404);
		const page = await app.inject({ url: `/s/${rotated}` });
		expect(page.headers["x-robots-tag"]).toContain("noindex");
		expect(page.statusCode).toBe(200);
		await change("disable");
		for (const path of [`/api/shared/${rotated}`, `/s/${rotated}`, "/s/unknown"]) {
			expect((await app.inject({ url: path })).statusCode).toBe(404);
		}
	} finally {
		await app.close();
		await db.delete(userTable).where(eq(userTable.id, owner));
	}
});
