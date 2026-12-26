import { expect, it } from "vitest";
import { PartyCommandSchema } from "./party.js";

it("rejects blank names and client-selected roles", () => {
	const create = { action: "create", name: "  ", alias: "Ada" };
	expect(PartyCommandSchema.safeParse(create).success).toBe(false);
	expect(PartyCommandSchema.safeParse({ ...create, name: "Friends", role: "owner" }).success).toBe(
		false,
	);
});
