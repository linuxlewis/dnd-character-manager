import { expect, it } from "vitest";
import { shareRouteContracts } from "./character-share-contracts.js";

it("requires an explicit inventory choice and ignores client-supplied tokens", () => {
	const update = shareRouteContracts[1].requestBody;
	expect(update.safeParse({ action: "inventory" }).success).toBe(false);
	expect(update.parse({ action: "enable", token: "chosen", includeInventory: true })).toEqual({
		action: "enable",
	});
});
