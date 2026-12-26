import { expect, it } from "vitest";
import { partyService } from "./party.js";

it("requires a signed-in account even with a session ID", () => {
	expect(partyService({ id: crypto.randomUUID(), isAnonymous: true })).toBeNull();
});
