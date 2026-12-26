import postgres from "postgres";
import { z } from "zod";
import { runImport } from "./legacy-import.js";
import { snapshot } from "./legacy-source.js";

const [mode, path, approval] = z
	.union([
		z.tuple([z.literal("--source-only"), z.string()]),
		z.tuple([z.literal("--preview"), z.string()]),
		z.tuple([z.literal("--archive")]),
		z.tuple([z.literal("--apply"), z.string(), z.string().regex(/^[a-f0-9]{64}$/)]),
	])
	.parse(
		process.argv.slice(2).length === 1 && process.argv[2] !== "--archive"
			? ["--preview", process.argv[2]]
			: process.argv.slice(2),
	);
const source = path ? snapshot(path) : null;
function print(value: unknown) {
	process.stdout.write(`${JSON.stringify(value, null, 2)}\n`);
}
if (mode === "--source-only") print(source?.report);
else {
	const sql = postgres(z.string().min(1).parse(process.env.IMPORT_DATABASE_URL), { max: 1 });
	try {
		print(
			await runImport(
				sql,
				z.string().min(1).parse(process.env.IMPORT_SESSION_TOKEN),
				source,
				approval,
			),
		);
	} finally {
		await sql.end();
	}
}
