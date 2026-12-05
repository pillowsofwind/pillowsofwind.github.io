// Generates SQL for review. This command does not connect to Cloudflare.
import { readFileSync } from "node:fs";
import { readPlaces } from "../src/trip-places.mjs";

const proposal = JSON.parse(readFileSync(new URL("./proposed-trip-places.json", import.meta.url), "utf8"));
const literal = (value) => "'" + value.replace(/'/g, "''") + "'";
const statements = [];
for (const [id, names] of Object.entries(proposal)) {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id) ||
      !Array.isArray(names) ||
      names.some((name) => typeof name !== "string" || /[,\r\n]/.test(name))) {
    throw new Error(`Invalid proposal for ${id}`);
  }
  const { places, error } = readPlaces(names.join(","));
  if (error) throw new Error(`${id}: ${error}`);
  if (!places.length) continue;
  statements.push(
    `UPDATE trips SET places_json = ${literal(JSON.stringify(places))} ` +
    `WHERE id = ${literal(id)} AND places_json = '[]';`
  );
}
console.log(statements.join("\n"));
