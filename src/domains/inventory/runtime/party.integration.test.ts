import { getDb } from "@providers/database/index.js";
import { sql } from "drizzle-orm";
import { expect, it } from "vitest";
import { createInventoryRouteDatabaseTracker } from "../../../../tests/support/inventory-route-database.js";
import { buildServer } from "../../../app-server.js";

it("serializes single-use joins, rolls back duplicates and immediately revokes access", async () => {
	const app = await buildServer();
	const tracker = createInventoryRouteDatabaseTracker();
	const name = crypto.randomUUID();
	const request = (cookie: string, payload?: Record<string, string>) =>
		app.inject({
			method: payload ? "POST" : "GET",
			url: "/api/parties",
			headers: { cookie },
			payload,
		});
	async function account() {
		const cookie = await tracker.createSessionCookie(app);
		const me = await app.inject({ url: "/api/current-user", headers: { cookie } });
		await getDb().execute(sql`UPDATE "user" SET is_anonymous=false WHERE id=${me.json().user.id}`);
		return cookie;
	}
	try {
		await tracker.reset();
		expect((await request(await tracker.createSessionCookie(app))).statusCode).toBe(403);
		const owner = await account(),
			a = await account(),
			b = await account();
		const created = await request(owner, { action: "create", name, alias: "Host" });
		expect(created.statusCode).toBe(200);
		const { partyId } = created.json();
		const invite = { action: "invite", partyId };
		expect((await request(a)).json()).toEqual({ parties: [] });
		expect((await request(a, invite)).statusCode).toBe(409);
		expect((await request(owner, { action: "leave", partyId })).statusCode).toBe(409);
		const issue = async () => (await request(owner, invite)).json().code;
		const join = (code: string) => ({ action: "join", code, alias: "Guest" });
		const revoked = await issue();
		const roster = async () => (await request(owner)).json().parties[0];
		expect(
			(
				await request(owner, {
					action: "revoke",
					partyId,
					invitationId: (await roster()).invitation.id,
				})
			).statusCode,
		).toBe(200);
		expect((await request(a, join(revoked))).statusCode).toBe(409);
		const expired = await issue();
		await getDb().execute(
			sql`UPDATE party_invitations SET expires_at=now() WHERE party_id=${partyId}`,
		);
		expect((await request(a, join(expired))).statusCode).toBe(409);
		const code = await issue();
		expect((await request(owner, join(code))).statusCode).toBe(409);
		const results = await Promise.all([request(a, join(code)), request(b, join(code))]);
		expect(results.map((r) => r.statusCode).sort()).toEqual([200, 409]);
		const member = results[0].statusCode === 200 ? a : b;
		expect((await request(member, invite)).statusCode).toBe(409);
		const memberId = (await roster()).members[1].id;
		expect((await request(owner, { action: "remove", partyId, memberId })).statusCode).toBe(200);
		expect((await request(member)).json()).toEqual({ parties: [] });
		expect((await request(member, join(code))).statusCode).toBe(409);
	} finally {
		await getDb().execute(sql`DELETE FROM parties WHERE name=${name}`);
		await tracker.cleanup();
		await app.close();
	}
});
