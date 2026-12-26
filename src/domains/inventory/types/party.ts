import { z } from "zod";

const alias = z.string().trim().min(1).max(40);
const name = z.string().trim().min(1).max(80);
const partyId = z.uuid();
const code = z
	.string()
	.trim()
	.regex(/^[a-f0-9]{64}$/);
export const PartyCommandSchema = z.discriminatedUnion("action", [
	z.strictObject({ action: z.literal("create"), name, alias }),
	z.strictObject({ action: z.literal("join"), code, alias }),
	z.strictObject({ action: z.literal("invite"), partyId }),
	z.strictObject({ action: z.literal("revoke"), partyId, invitationId: z.uuid() }),
	z.strictObject({ action: z.literal("remove"), partyId, memberId: z.uuid() }),
	z.strictObject({ action: z.literal("leave"), partyId }),
]);
export type PartyCommand = z.infer<typeof PartyCommandSchema>;
export const PartyResultSchema = z.object({ partyId, code: code.optional() });
export type PartyResult = z.infer<typeof PartyResultSchema>;
export const PartyListSchema = z.object({
	parties: z.array(
		z.object({
			id: partyId,
			name,
			owner: z.boolean(),
			members: z.array(
				z.object({ id: z.uuid(), alias, role: z.enum(["owner", "member"]), self: z.boolean() }),
			),
			invitation: z
				.object({ id: z.uuid(), expiresAt: z.iso.datetime({ offset: true }) })
				.nullable(),
		}),
	),
});
export type PartyList = z.infer<typeof PartyListSchema>;
