import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { ShareTokenSchema } from "../../../domains/characters/types/index.js";
import { getSharedCharacter } from "../workflows/shared-character.js";
import { renderSharedCharacter } from "./shared-page.js";
export function registerSharedCharacterRoutes(app: FastifyInstance) {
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
