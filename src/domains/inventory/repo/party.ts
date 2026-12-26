import { randomBytes } from "node:crypto";
import { getDb } from "@providers/database/index.js";
import { sql } from "drizzle-orm";
import { z } from "zod";
import { type PartyCommand, PartyListSchema, PartyResultSchema } from "../types/index.js";

export class PartyConflict extends Error {}
const idRow = z.object({ id: z.uuid() });
export async function listParties(userId: string) {
	const parties = await getDb().execute(sql`
SELECT p.id,p.name, me.role='owner' AS owner,
 json_agg(json_build_object('id',m.id,'alias',m.alias,'role',m.role,'self',m.id=me.id)
 ORDER BY m.role DESC,m.alias,m.id) AS members,
 CASE WHEN i.id IS NOT NULL THEN json_build_object('id',i.id,'expiresAt',i.expires_at) END AS invitation
FROM party_members me JOIN parties p ON p.id=me.party_id
JOIN party_members m ON m.party_id=p.id
LEFT JOIN party_invitations i ON i.party_id=p.id AND me.role='owner' AND i.expires_at>now()
WHERE me.user_id=${userId}
GROUP BY p.id, me.id, i.party_id ORDER BY p.name,p.id`);
	return PartyListSchema.parse({ parties });
}

export async function changeParty(userId: string, input: PartyCommand) {
	return getDb().transaction(async (tx) => {
		if (input.action === "create") {
			const [row] = await tx.execute(
				sql`INSERT INTO parties(name) VALUES (${input.name}) RETURNING id`,
			);
			const { id } = idRow.parse(row);
			await tx.execute(
				sql`INSERT INTO party_members(party_id,user_id,alias,role) VALUES (${id},${userId},${input.alias},'owner')`,
			);
			return PartyResultSchema.parse({ partyId: id });
		}
		const target =
			input.action === "join"
				? sql`(SELECT party_id FROM party_invitations WHERE digest=digest(${input.code},'sha256'))`
				: sql`${input.partyId}`;
		const [party] = await tx.execute(sql`SELECT id FROM parties WHERE id=${target} FOR UPDATE`);
		if (!party) throw new PartyConflict();
		const { id: partyId } = idRow.parse(party);
		if (input.action === "join") {
			const claimed = await tx.execute(
				sql`DELETE FROM party_invitations WHERE party_id=${partyId} AND digest=digest(${input.code},'sha256') AND expires_at>clock_timestamp() RETURNING id`,
			);
			if (!claimed.length) throw new PartyConflict();
			const joined = await tx.execute(
				sql`INSERT INTO party_members(party_id,user_id,alias,role) VALUES (${partyId},${userId},${input.alias},'member') ON CONFLICT DO NOTHING RETURNING id`,
			);
			if (!joined.length) throw new PartyConflict();
			return { partyId };
		}
		if (input.action === "leave") {
			const left = await tx.execute(
				sql`DELETE FROM party_members WHERE party_id=${partyId} AND user_id=${userId} AND role='member' RETURNING id`,
			);
			if (!left.length) throw new PartyConflict();
			return { partyId };
		}
		const owner = await tx.execute(
			sql`SELECT id FROM party_members WHERE party_id=${partyId} AND user_id=${userId} AND role='owner'`,
		);
		if (!owner.length) throw new PartyConflict();
		if (input.action === "invite") {
			const code = randomBytes(32).toString("hex");
			const issued =
				await tx.execute(sql`INSERT INTO party_invitations(party_id,digest) VALUES (${partyId},digest(${code},'sha256'))
ON CONFLICT (party_id) DO UPDATE SET id=excluded.id,digest=excluded.digest,expires_at=excluded.expires_at
WHERE party_invitations.expires_at<=clock_timestamp() RETURNING id`);
			if (!issued.length) throw new PartyConflict();
			return PartyResultSchema.parse({ partyId, code });
		}
		const changed = await tx.execute(
			input.action === "remove"
				? sql`DELETE FROM party_members WHERE party_id=${partyId} AND id=${input.memberId} AND role='member' RETURNING id`
				: sql`DELETE FROM party_invitations WHERE party_id=${partyId} AND id=${input.invitationId} RETURNING id`,
		);
		if (!changed.length) throw new PartyConflict();
		return { partyId };
	});
}
