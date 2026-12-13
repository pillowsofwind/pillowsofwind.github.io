import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { readPlaces } from "../src/trip-places.mjs";
import suggestPlaces from "../../javascripts/trip-place-suggestions.js";

test("the editor proposes destinations from report leads but excludes views", () => {
  const places = suggestPlaces("Above the Clouds",
    "**Eastern Olympic Mountains - Constance-Buckhorn Group\n**\n\nSnow-scrambling day on Mt. Townsend via the Little Quilcene TH. Great views of Mount Baker.");
  assert.deepEqual(places, ["Eastern Olympic Mountains", "Mount Townsend", "Little Quilcene Trailhead"]);
  assert.deepEqual(suggestPlaces("Practice Day", ""), []);
  assert.deepEqual(suggestPlaces("Vesper Peak", "Started up Mt. Vesper. Originally planned Mount Baker."),
    ["Vesper Peak", "Mount Vesper"]);
});

test("the editor recognizes an unformatted region heading and still scans the report lead", () => {
  assert.deepEqual(suggestPlaces("Above the Clouds",
    "Eastern Olympic Mountains - Constance-Buckhorn Group\n\nWonderful snow-scrambling day on Mt. Townsend via the Little Quilcene TH."),
  ["Eastern Olympic Mountains", "Mount Townsend", "Little Quilcene Trailhead"]);
  assert.deepEqual(suggestPlaces("", "Started at Mount Si Trailhead - then hiked to Little Si."),
    ["Mount Si Trailhead"]);
});

test("the editor finds destinations near the end of a long report and skips distant views", () => {
  const report = "Clouds were low and the trail was wet. ".repeat(800) +
    "We saw Mount Baker in the distance, but reached Lake Ann shortly before dusk. " +
    "Glacier Peak was only visible in the distance. We descended via the Little Quilcene Trail.";
  assert.deepEqual(suggestPlaces("A Long Day", report), ["Lake Ann", "Little Quilcene Trail"]);
});

test("confirmed destinations near the end outrank earlier passing mentions", () => {
  const report = "Notes mentioned Cedar Lake. Alder Lake was on the map. Pine Lake was on the map. " +
    "Notes mentioned Ash Lake. Elm Lake was on the map. Notes mentioned Oak Lake. " +
    "Notes mentioned Maple Lake. Notes mentioned Birch Lake. We reached Lake Ann.";
  assert.equal(suggestPlaces("A Long Day", report)[0], "Lake Ann");
});

test("Places accept optional input, normalize whitespace and deduplicate", () => {
  assert.deepEqual(readPlaces(null), { places: [] });
  assert.deepEqual(readPlaces(" Mt. Townsend,, Little Quilcene   Trail\nmt. townsend "), {
    places: ["Mt. Townsend", "Little Quilcene Trail"],
  });
  assert.ok(readPlaces("a".repeat(81)).error);
  assert.ok(readPlaces(Array.from({ length: 13 }, (_, i) => `place ${i}`).join(",")).error);
});

test("the proposed backfill covers the archive and leaves unverified places and existing tags untouched", () => {
  const proposal = JSON.parse(readFileSync(new URL("../scripts/proposed-trip-places.json", import.meta.url)));
  const snapshot = JSON.parse(readFileSync(new URL("../../data/trips.json", import.meta.url)));
  for (const { id } of (snapshot.trips || snapshot)) assert.ok(Object.hasOwn(proposal, id), id);
  const script = fileURLToPath(new URL("../scripts/prepare-trip-places.mjs", import.meta.url));
  const sql = execFileSync(process.execPath, [script], { encoding: "utf8" });
  const rows = sql.trim().split("\n");
  assert.equal(rows.length, 56);
  assert.ok(rows.every((line) => line.endsWith("AND places_json = '[]';")));
  assert.match(sql, /Pandora''s Box/);
  assert.doesNotMatch(sql, /practicing-day/);
});
