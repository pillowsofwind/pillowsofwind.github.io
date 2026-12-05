import assert from "node:assert/strict";
import { test } from "node:test";
import { rankTripMatches } from "../src/trip-search.mjs";

const trips = [
  { id: "views", date: "2026-12-01", title: "Trail Day", report: "Epic views of Mt. Townsend from the ridge." },
  { id: "lead", date: "2026-11-28", title: "Above the Clouds",
    report: "**Eastern Olympic Mountains - Constance-Buckhorn Group\r\n**\r\n\r\nWonderful snow-scrambling day on Mt. Townsend via the Little Quilcene TH." },
  { id: "title", date: "2026-05-01", title: "Mount Townsend in Spring" },
  { id: "body", date: "2026-07-02", title: "Weekend Out",
    report: "Early start.\n\nWe had lunch.\n\nWe descended Mount Townsend at noon." },
  { id: "partial", title: "Mount Townsendville" },
  { id: "link", title: "One hike", report: "[Lac de l’Étoile](https://example.invalid/hiddenkey)" },
];

test("titles and trip leads outrank passing references and match Mt/Mount consistently", () => {
  for (const query of ["Mt Townsend", "Mount Townsend", "mt. townsend"]) {
    const matches = rankTripMatches(trips, query);
    assert.deepEqual(matches.map((match) => match.id), ["title", "lead", "body", "views"]);
    assert.match(matches[1].snippet, /Mt\. Townsend via the Little Quilcene/);
  }
});

test("search matches accent variants and link text but does not index Markdown URLs", () => {
  assert.equal(rankTripMatches(trips, "etoile")[0].id, "link");
  assert.deepEqual(rankTripMatches(trips, "hiddenkey"), []);
  assert.deepEqual(rankTripMatches(trips, "."), []);
  assert.deepEqual(rankTripMatches(trips, "Mount Baker"), []);
});

test("long matching text is trimmed around the matching words", () => {
  const report = `${"A long intro with other things. ".repeat(20)} ${"further details ".repeat(20)} Mount Daniel`;
  const [match] = rankTripMatches([{ id: "daniel", title: "Outdoors", report }], "Mt Daniel");
  assert.ok(match.snippet.length < 190);
  assert.match(match.snippet, /Mount Daniel/);
});

test("explicit Places outrank a title and can match without a report", () => {
  const tagged = { id: "tagged", title: "Above the Clouds", places: ["Mount Townsend"] };
  assert.deepEqual(rankTripMatches([trips[2], tagged], "Mt. Townsend").map(({ id }) => id),
    ["tagged", "title"]);
});
