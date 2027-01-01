import { renderToStaticMarkup } from "react-dom/server";
import {
	CHARACTER_ABILITIES,
	formatSignedModifier,
} from "../../../domains/characters/types/index.js";
import type { SharedCharacter } from "../types/index.js";

const styles = `
*{box-sizing:border-box}
body{margin:0;background:#141517;color:#f1f3f5;font:16px/1.5 Inter,system-ui,sans-serif;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
main{max-width:960px;margin:auto;padding:clamp(16px,4vw,40px)}
header,.row,.mast{display:flex;align-items:center;justify-content:space-between;gap:12px}
.mast{color:#adb5bd;font-size:13px;border-bottom:1px solid #373a40;padding-bottom:12px}
.mast b{color:#fda4af;letter-spacing:1px;text-transform:uppercase;font-size:12px}
header{padding:22px 0}
h1,h2,p{margin:0}
h1{font-size:clamp(25px,5vw,36px);line-height:1.2;margin-bottom:4px}
h2{font-size:17px;margin-bottom:8px}
p,small{color:#c1c2c5}
.hp{flex:none;text-align:right}
.hp strong{font-size:21px}
.hp p{font-size:13px}
.scores{border:0;margin:0;padding:0;display:grid;grid-template-columns:repeat(6,1fr);gap:8px}
.score{text-align:center;background:#25262b;border-radius:5px;padding:10px 0}
.score strong{font-size:23px;margin-right:6px}
.score small{display:block;font-weight:600}
em{color:#fda4af;font-style:normal;font-weight:600}
.grid{display:grid;grid-template-columns:1fr 2fr;gap:0 28px}
section{margin-top:24px;border-top:2px solid #495057;padding-top:10px;min-width:0}
.row{padding:5px 0;border-bottom:1px solid #2c2e33;font-size:15px;break-inside:avoid}
.row b{white-space:nowrap}
.columns{columns:2;column-gap:28px}
.coins{color:#ffe082;font-weight:600;word-spacing:3px;margin:8px 0}
@media(min-width:721px){.saves .columns{columns:1}}
@media(max-width:720px){.scores{grid-template-columns:repeat(3,1fr)}.grid{display:block}.columns{column-gap:16px}.row{font-size:14px;gap:4px}.score{padding:6px 0}header{padding:16px 0}.hp strong{font-size:18px}section{margin-top:18px}}
@media(max-width:370px){.columns{columns:1}}
`;

function Rolls({ entries }: { entries: SharedCharacter["skills"] }) {
	return (
		<div className="columns">
			{entries.map(({ label, total }) => (
				<div className="row" key={label}>
					<span>{label.replace(/ save$/, "")}</span>
					<b>{formatSignedModifier(total)}</b>
				</div>
			))}
		</div>
	);
}

export function renderSharedCharacter(character: SharedCharacter) {
	const {
		name,
		className,
		level,
		health,
		scores,
		modifiers,
		saves,
		skills,
		spells,
		features,
		inventory,
	} = character;
	const title = `${name} · Level ${level} ${className}`;
	const description = `D&D 5e character sheet · ${health.currentHp}/${health.effectiveMaxHp} HP · Ability scores, saves, skills, spells and features`;
	return (
		"<!doctype html>" +
		renderToStaticMarkup(
			<html lang="en">
				<head>
					<meta charSet="utf-8" />
					<meta name="viewport" content="width=device-width, initial-scale=1" />
					<title>{title}</title>
					<meta property="og:title" content={title} />
					<meta property="og:description" content={description} />
					<meta property="og:type" content="website" />
					<style>{styles}</style>
				</head>
				<body>
					<main>
						<div className="mast">
							<b>D&amp;D 5e</b>
							<span>Read-only character sheet</span>
						</div>
						<header>
							<div>
								<h1>{name}</h1>
								<p>
									Level {level} {className}
								</p>
							</div>
							<div className="hp">
								<strong>
									{health.currentHp} / {health.effectiveMaxHp} HP
								</strong>
								{health.temporaryHp > 0 && <p>Includes {health.temporaryHp} temporary</p>}
							</div>
						</header>
						<section className="scores" aria-label="Ability scores">
							{CHARACTER_ABILITIES.map(({ key, label }) => (
								<div className="score" key={key}>
									<small>{label}</small>
									<strong>{scores[key]}</strong>
									<em>{formatSignedModifier(modifiers[key])}</em>
								</div>
							))}
						</section>
						<div className="grid">
							<div>
								<section>
									<h2>Saving throws</h2>
									<div className="saves">
										<Rolls entries={saves} />
									</div>
								</section>
								<section>
									<h2>Spells</h2>
									{spells.length ? (
										spells.map(({ name, level }) => (
											<div className="row" key={name}>
												{name}
												<b>{level ? `Lv ${level}` : "Cantrip"}</b>
											</div>
										))
									) : (
										<p>None</p>
									)}
								</section>
								<section>
									<h2>Features</h2>
									{features.length ? (
										features.map((name) => (
											<div className="row" key={name}>
												{name}
											</div>
										))
									) : (
										<p>None</p>
									)}
								</section>
							</div>
							<div>
								<section>
									<h2>Skills</h2>
									<Rolls entries={skills} />
								</section>
								{inventory && (
									<section>
										<h2>Inventory</h2>
										<p className="coins">
											{Object.entries(inventory.coins)
												.map(([coin, count]) => `${count} ${coin.toUpperCase()}`)
												.join(" · ")}
										</p>
										<div className="columns">
											{inventory.items.map(({ name, quantity }) => (
												<div className="row" key={name}>
													{name}
													<b>× {quantity}</b>
												</div>
											))}
										</div>
									</section>
								)}
							</div>
						</div>
					</main>
				</body>
			</html>,
		)
	);
}
