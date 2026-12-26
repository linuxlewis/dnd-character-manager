import { closeDb, getDb } from "@providers/database/index.js";
import { sql } from "drizzle-orm";
import { expect, it } from "vitest";
import { changeParty } from "./party.js";

it("rolls back party creation if the owner insert fails", async () => {
	const name = crypto.randomUUID();
	try {
		await expect(
			changeParty(crypto.randomUUID(), { action: "create", name, alias: "Absent" }),
		).rejects.toThrow();
		expect(await getDb().execute(sql`SELECT id FROM parties WHERE name=${name}`)).toHaveLength(0);
	} finally {
		await closeDb();
	}
});
