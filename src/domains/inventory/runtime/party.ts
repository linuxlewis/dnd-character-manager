import { getOrCreateCurrentUser } from "@providers/auth/session.js";
import type { ApiRouteContract } from "@providers/openapi/index.js";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { partyService } from "../service/index.js";
import { PartyCommandSchema, PartyListSchema, PartyResultSchema } from "../types/index.js";

const path = "/api/parties";
const modulePath = "../domains/inventory/types/index.js";
const imports = [
	{ kind: "type", module: modulePath, names: ["PartyCommand", "PartyList", "PartyResult"] },
	{ kind: "value", module: modulePath, names: ["PartyListSchema", "PartyResultSchema"] },
] as const;
const error = z.object({ error: z.string() });
const denied = { description: "Sign in required", schema: error };
export const partyRouteContracts = [
	{
		path,
		method: "get",
		operationId: "listParties",
		summary: "List my private rosters",
		tags: ["parties"],
		responses: { 200: { description: "Private rosters", schema: PartyListSchema }, 403: denied },
		client: {
			functionName: "listParties",
			imports,
			responseType: "PartyList",
			responseParser: "PartyListSchema",
		},
	},
	{
		path,
		method: "post",
		operationId: "changeParty",
		summary: "Manage membership and invitations",
		tags: ["parties"],
		requestBody: PartyCommandSchema,
		responses: {
			200: { description: "Party updated", schema: PartyResultSchema },
			400: { description: "Invalid command", schema: error },
			403: denied,
			409: { description: "Party action unavailable", schema: error },
		},
		client: {
			functionName: "changeParty",
			imports,
			requestBodyType: "PartyCommand",
			responseType: "PartyResult",
			responseParser: "PartyResultSchema",
		},
	},
] as const satisfies readonly ApiRouteContract[];

export function registerPartyRoutes(app: FastifyInstance) {
	app.route({
		method: ["GET", "POST"],
		url: path,
		async errorHandler(_error, _request, reply) {
			return reply.code(500).send({ error: "Party request failed." });
		},
		async handler(request, reply) {
			reply.header("Cache-Control", "private, no-store");
			const { user } = await getOrCreateCurrentUser(request, reply);
			const service = partyService(user);
			if (!service) return reply.code(403).send({ error: "Sign in required." });
			if (request.method === "GET" || request.method === "HEAD") return service.list();
			const input = PartyCommandSchema.safeParse(request.body);
			if (!input.success) return reply.code(400).send({ error: "Invalid party request." });
			const result = await service.change(input.data);
			if (!result) return reply.code(409).send({ error: "Party action unavailable." });
			return result;
		},
	});
}
