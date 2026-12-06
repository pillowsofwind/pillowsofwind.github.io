import assert from "node:assert/strict";
import { test } from "node:test";
import { placeModel, suggestTripPlacesWithAI } from "../src/trip-places-ai.mjs";

test("AI suggestions send only trip text and normalize returned tags", async () => {
  const title = "Above the Clouds";
  const report = "Eastern Olympic Mountains - Constance-Buckhorn Group\n\nSnow scramble on Mt. Townsend.";
  const response = await suggestTripPlacesWithAI({ title, report, password: "not forwarded", photos: ["not forwarded"] }, {
    run(model, options) {
      assert.equal(model, placeModel);
      assert.match(options.messages[0].content, /Ignore views, abandoned plans/);
      assert.deepEqual(JSON.parse(options.messages[1].content), { title, report });
      return { choices: [{ message: { content: '{"places":["Mount  Townsend","mount townsend","Eastern Olympic Mountains"]}' } }] };
    },
  });
  assert.deepEqual(response, { status: 200, data: { places: ["Mount Townsend", "Eastern Olympic Mountains"] } });
});

test("AI suggestions handle empty, malformed, and unavailable responses", async () => {
  const trip = { title: "Practice Day", report: "" };
  assert.equal((await suggestTripPlacesWithAI({}, null)).status, 400);
  assert.equal((await suggestTripPlacesWithAI(trip, null)).status, 503);
  assert.deepEqual(await suggestTripPlacesWithAI(trip, {
    run: () => ({ response: '```json\n{"places":[]}\n```' }),
  }), { status: 200, data: { places: [] } });
  for (const response of ["not JSON", { places: [null] }, { places: ["Mount A, Mount B"] }, { places: ["a".repeat(81)] }]) {
    assert.equal((await suggestTripPlacesWithAI(trip, { run: () => ({ response }) })).status, 503);
  }
  assert.equal((await suggestTripPlacesWithAI(trip, { run: () => { throw new Error("quota"); } })).status, 503);
});
