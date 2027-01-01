import { expect, it } from "vitest";
import { characterRouteContracts } from "./contract.js";

it("keeps identity, attribute and sharing operations", () => {
	expect(characterRouteContracts.map((route) => route.operationId)).toEqual([
		"listCharacters",
		"getCharacterAttributes",
		"updateCharacterAttributes",
		"getCharacterShare",
		"updateCharacterShare",
	]);
	expect(
		characterRouteContracts
			.filter((route) => route.path.includes(":"))
			.every((route) => Object.hasOwn(route, "pathParams")),
	).toBe(true);
});
