import { changeParty, listParties, PartyConflict } from "../repo/index.js";
import type { PartyCommand } from "../types/index.js";

export function partyService(user: { id: string; isAnonymous: boolean }) {
	if (user.isAnonymous) return null;
	return {
		list: () => listParties(user.id),
		async change(command: PartyCommand) {
			try {
				return await changeParty(user.id, command);
			} catch (error) {
				if (error instanceof PartyConflict) return null;
				throw error;
			}
		},
	};
}
