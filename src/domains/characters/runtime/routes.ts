import { getOrCreateCurrentUser } from "@providers/auth/session.js";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import {
	type CharacterAttributesService,
	CharacterNotFoundError,
	type CharacterService,
	createCharacterAttributesService,
	createCharacterService,
	manageCharacterShare,
} from "../service/index.js";
import { CharacterIdSchema, UpdateCharacterShareRequestSchema } from "../types/index.js";
import { registerCharacterAttributesRoutes } from "./routes.attributes.js";

export async function registerCharacterRoutes(
	app: FastifyInstance,
	options: {
		characterService?: CharacterService;
		characterAttributesService?: CharacterAttributesService;
		getCurrentUser?: typeof getOrCreateCurrentUser;
	} = {},
) {
	const service = options.characterService ?? createCharacterService();
	const attributesService =
		options.characterAttributesService ?? createCharacterAttributesService();
	const getCurrentUser = options.getCurrentUser ?? getOrCreateCurrentUser;

	app.get("/api/characters", async (request, reply) => {
		const current = await getCurrentUser(request, reply);
		return { characters: await service.listCharacters(current.user.id) };
	});

	app.route({
		method: ["GET", "PUT"],
		url: "/api/characters/:characterId/share",
		async handler(request, reply) {
			reply.header("Cache-Control", "private, no-store");
			const params = z.object({ characterId: CharacterIdSchema }).safeParse(request.params);
			const change =
				request.method === "PUT"
					? UpdateCharacterShareRequestSchema.safeParse(request.body)
					: undefined;
			if (!params.success || (change && !change.success))
				return reply.code(400).send({ error: "Invalid sharing request." });
			const { user } = await getCurrentUser(request, reply);
			try {
				return await manageCharacterShare(user.id, params.data.characterId, change?.data);
			} catch (error) {
				if (error instanceof CharacterNotFoundError)
					return reply.code(404).send({ error: "Character not found." });
				throw error;
			}
		},
	});
	await registerCharacterAttributesRoutes(app, {
		characterAttributesService: attributesService,
		getCurrentUser,
	});
}
