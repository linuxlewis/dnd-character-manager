import type { ApiRouteContract } from "@providers/openapi/index.js";
import { z } from "zod";
import {
	CharacterIdSchema,
	CharacterShareSchema,
	UpdateCharacterShareRequestSchema,
} from "../types/index.js";

const error = z.object({ error: z.string() });
const owner = {
	path: "/api/characters/:characterId/share",
	pathParams: z.object({ characterId: CharacterIdSchema }),
	tags: ["characters"],
	responses: {
		200: { description: "Character sharing settings", schema: CharacterShareSchema },
		400: { description: "Invalid request", schema: error },
		404: { description: "Character not found", schema: error },
	},
} as const;
const client = {
	imports: [
		{
			kind: "type",
			module: "../domains/characters/types/index.js",
			names: ["CharacterShare", "UpdateCharacterShareRequest"],
		},
		{
			kind: "value",
			module: "../domains/characters/types/index.js",
			names: ["CharacterShareSchema"],
		},
	],
	pathParamsType: "{ characterId: string }",
	responseParser: "CharacterShareSchema",
	responseType: "CharacterShare",
} as const;
export const shareRouteContracts = [
	{
		...owner,
		method: "get",
		operationId: "getCharacterShare",
		summary: "Read sharing settings",
		client: { ...client, functionName: "getCharacterShare" },
	},
	{
		...owner,
		method: "put",
		operationId: "updateCharacterShare",
		summary: "Manage sharing",
		requestBody: UpdateCharacterShareRequestSchema,
		client: {
			...client,
			functionName: "updateCharacterShare",
			requestBodyType: "UpdateCharacterShareRequest",
		},
	},
] as const satisfies readonly ApiRouteContract[];
