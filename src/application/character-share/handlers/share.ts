import { getOrCreateCurrentUser } from "@providers/auth/session.js";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import {
	CharacterNotFoundError,
	manageCharacterShare,
} from "../../../domains/characters/service/index.js";
import {
	CharacterIdSchema,
	ShareTokenSchema,
	UpdateCharacterShareRequestSchema,
} from "../../../domains/characters/types/index.js";
import { getSharedCharacter } from "../query.js";
import { renderSharedCharacter } from "./page.js";

export async function registerShareRoutes(
	app: FastifyInstance,
	getUser: (
		request: FastifyRequest,
		reply: FastifyReply,
	) => ReturnType<typeof getOrCreateCurrentUser> = getOrCreateCurrentUser,
) {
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
			const { user } = await getUser(request, reply);
			try {
				return await manageCharacterShare(user.id, params.data.characterId, change?.data);
			} catch (error) {
				if (error instanceof CharacterNotFoundError)
					return reply.code(404).send({ error: "Character not found." });
				throw error;
			}
		},
	});
	for (const html of [true, false]) {
		app.get(
			html ? "/s/*" : "/api/shared/*",
			{
				errorHandler: (_error, _request, reply) => {
					const message = "Character unavailable";
					return reply.code(500).send(html ? message : { error: message });
				},
			},
			async (request, reply) => {
				reply
					.header("Cache-Control", "no-store")
					.header("X-Robots-Tag", "noindex, nofollow")
					.header("Referrer-Policy", "no-referrer");
				const params = z.object({ "*": ShareTokenSchema }).safeParse(request.params);
				const character = params.success ? await getSharedCharacter(params.data["*"]) : null;
				if (!character) return reply.code(404).send(html ? "Not found" : { error: "Not found" });
				if (!html) return character;
				return reply.type("text/html; charset=utf-8").send(renderSharedCharacter(character));
			},
		);
	}
}
