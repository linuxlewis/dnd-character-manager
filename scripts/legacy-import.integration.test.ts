import { randomUUID } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import postgres from "postgres";
import { expect, it } from "vitest";
import { z } from "zod";
import { runImport } from "./legacy-import.js";
import { snapshot } from "./legacy-source.js";

it("previews a WAL snapshot and imports exactly once into a personal bag", async () => {
	const sql = postgres(z.string().min(1).parse(process.env.DATABASE_URL));
	const dir = mkdtempSync(join(tmpdir(), "fixture-"));
	const path = join(dir, "legacy.db");
	const db = new DatabaseSync(path);
	const token = randomUUID();
	const sourceId = token.replaceAll("-", "");
	try {
		db.exec(`pragma journal_mode=wal;
 create table inventories(id,slug,platinum,gold,silver,copper);
 insert into inventories values('${sourceId}','hellfire-club',1,2,3,40),('other','hellfire-club-ccba',0,100,0,0);
 create table items(id,inventory_id,is_standard_item,name,type,quantity,category,properties,thumbnail_url);
 insert into items values('${sourceId}','${sourceId}',0,'Arrow','misc',4,null,null,'javascript:alert(1)'),('bad','other',0,'Excluded','misc',2,null,null,null);
 create table history_entries(id,inventory_id,entity_id,entity_type,entity_name,action,details,created_at);
 insert into history_entries values('${sourceId}','${sourceId}','${"a".repeat(32)}','item','Gone','removed','{}','2026-01-01');`);
		const source = snapshot(path);
		expect(source.report.items).toMatchObject([
			{ category: "Misc", properties: {}, thumbnailUrl: null },
		]);
		await sql`insert into "user"(id,name,email) values (${token},'Test',${`${token}@example.test`})`;
		await sql`insert into "session"(user_id,token,expires_at) values (${token},${token},now()+interval '1 hour')`;
		await sql`insert into characters(id,user_id,name,class,level) values (${token},${token},'Test','Rogue',1)`;
		await sql`insert into inventory_scopes(id,character_id) values (${token},${token})`;
		await sql`insert into inventory_treasuries(inventory_scope_id,gold) values (${token},9)`;
		await sql`insert into inventory_items(inventory_scope_id,name,type,category) values (${token},'Arrow','misc','Misc')`;
		const preview = async () =>
			z
				.object({ approval: z.string(), possibleCopies: z.array(z.string()) })
				.parse(await runImport(sql, token, source));
		await sql`insert into characters(user_id,name,class,level) values (${token},'Extra','Rogue',1)`;
		await expect(preview()).rejects.toThrow(/exactly one/);
		await sql`delete from characters where user_id=${token} and name='Extra'`;
		const initial = await preview();
		expect(initial.possibleCopies).toEqual(["Arrow"]);
		await sql`update inventory_treasuries set gold=10 where inventory_scope_id=${token}`;
		await expect(runImport(sql, token, source, initial.approval)).rejects.toThrow(
			/Preview changed/,
		);
		const { approval } = await preview();
		// Force a late archive constraint failure after the item and treasury writes.
		db.exec("update history_entries set action='bad' || char(0)");
		const broken = snapshot(path);
		const review = z.object({ approval: z.string() }).parse(await runImport(sql, token, broken));
		await expect(runImport(sql, token, broken, review.approval)).rejects.toThrow();
		expect(await preview()).toEqual(expect.objectContaining({ approval }));
		const results = await Promise.all([
			runImport(sql, token, source, approval),
			runImport(sql, token, source, approval),
		]);
		await expect(runImport(sql, token, broken)).rejects.toThrow(/already imported/);
		await expect(runImport(sql, randomUUID(), null)).rejects.toThrow();
		expect(results[0]).toEqual(results[1]);
		expect(
			await sql`select quantity,is_equipped,properties,catalogue_item_id from inventory_items where inventory_scope_id=${token} order by quantity`,
		).toMatchObject([
			{ quantity: 1 },
			{ quantity: 4, is_equipped: false, properties: {}, catalogue_item_id: null },
		]);
		expect(
			await sql`select * from inventory_treasuries where inventory_scope_id=${token}`,
		).toMatchObject([{ gold: 12, copper: 40, silver: 3, platinum: 1 }]);
		expect(
			await sql`select details from inventory_history_entries where inventory_scope_id=${token}`,
		).toMatchObject([
			{
				details: {
					changes: { old: { gp: 10 }, new: { gp: 12 } },
					note: expect.stringContaining("hellfire-club"),
				},
			},
		]);
		expect(await runImport(sql, token, null)).toMatchObject({
			archives: [{ entries: source.history }],
		});
	} finally {
		db.close();
		rmSync(dir, { recursive: true, force: true });
		await sql`delete from "user" where id=${token}`;
		await sql`delete from legacy_inventory_imports where character_id=${token}`;
		await sql.end();
	}
});
