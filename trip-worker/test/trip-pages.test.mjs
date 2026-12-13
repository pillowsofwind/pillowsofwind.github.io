import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { serveTripPage, siteOrigin } from "../src/trip-pages.mjs";

const template = readFileSync(new URL("../../trip.html", import.meta.url), "utf8");
const id = "2026-11-fresh-upload-1";
const trip = {
  id, title: 'A new "$&" trip </script>', date: "2026-11-28",
  places: ["Mount Townsend", "Rock & Ridge"],
  report: "The **report** is already in the first response.",
  photos: ["https://pub-ef165a3e20f24d10a0bafbb1aa236e40.r2.dev/2026/trip.jpg"],
};
let lookup;
const data = {
  trip: async (value) => { lookup = value; return value === id ? trip : null; },
  archivePage: async () => 8,
  archive: async (page) => ({ trips: [trip], pagination: { page: Math.min(page, 8), pages: 8, total: 60 } }),
  asset: async () => new Response("asset"),
};
const get = (path, init, store = data) =>
  serveTripPage(new Request(siteOrigin + path, init), template, store);

test("fresh D1 trip has full HTML, share metadata and its live archive back link", async () => {
  const res = await get(`/trips/${id}/`);
  assert.equal(lookup, id);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("cache-control"), "no-store");
  const html = await res.text();
  assert.match(html, /<title>A new &quot;\$&amp;&quot; trip &lt;\/script&gt; \| Rongwu Xu<\/title>/);
  assert.match(html, /The <strong>report<\/strong> is already in the first response\./);
  assert.match(html, /href="\/trip\.html\?q=Rock%20%26%20Ridge#trip-search">Rock &amp; Ridge/);
  assert.match(html, /property="og:image" content="https:\/\/photos\.rongwuxu\.com\/img\/2026\/trip\.jpg\?w=1280"/);
  assert.match(html, /name="twitter:card" content="summary_large_image"/);
  assert.ok(html.includes(`rel="canonical" href="${siteOrigin}/trips/${id}/"`));
  assert.match(html, /href="\/trips\/page\/8\/#trip-chunk-start"/);
  assert.match(html, /src="\/trips\/_assets\/nature-trips-v4.js"/);
  assert.match(html, /href="\/stylesheets\/styles\.css\?v=[^"]+"/);
  assert.match(html, /<a href="\/trip\.html" aria-current="location">Trip<\/a>/);
  const map = html.match(/id="worker-trip-map-data">([^<]*)<\/script>/)[1];
  assert.equal(JSON.parse(map).title, trip.title);
});

test("the archive title uses the photo as a background only on the unfiltered landing page", async () => {
  const cover = /<div class="trip-archive-cover"[^>]*trip-archive-cover\.webp[^>]*>\s*<h1>Trip Archive<\/h1>/;
  assert.match(await (await get("/trip.html")).text(), cover);
  for (const path of ["/trips/page/2/", "/trip.html?activity=hiking"]) {
    const html = await (await get(path)).text();
    assert.doesNotMatch(html, /trip-archive-cover\.webp/);
    assert.match(html, /<h1>Trip Archive<\/h1>/);
  }
  assert.doesNotMatch(await (await get(`/trips/${id}/`)).text(), /trip-archive-cover\.webp/);
});

test("archive and pagination render before JavaScript, including newly added pages", async () => {
  const html = await (await get("/trips/page/7/")).text();
  assert.match(html, /data-worker-trip-view="archive" data-static-trip-page="7"/);
  assert.match(html, /<a href="\/trip\.html" aria-current="location">Trip<\/a>/);
  assert.match(html, /<!-- static-chunk-nav:end -->\s*<\/nav>\s*<p id="trip-archive-summary"><!-- trip-archive-summary:start -->60 trips, 8 pages<!-- trip-archive-summary:end -->/);
  assert.match(html, /role="search".*action="\/trip.html#trip-search"/);
  assert.match(html, /id="trip-jump-oldest"[^>]*>Oldest<\/button>[\s\S]*?<details class="trip-search" id="trip-search">/);
  assert.ok(html.includes(`href="/trips/${id}/"`));
  assert.match(html, /<span class="trip-place-tag">Mount Townsend<\/span>/);
  assert.match(html, /href="\/trips\/page\/8\/#trip-chunk-start"/);
  assert.match(html, /href="\/trips\/page\/6\/#trip-chunk-start"/);
  assert.equal((await get("/trips/page/8/")).status, 200);
  assert.equal((await get("/trips/page/9/")).status, 404);
});

test("the archive total handles singular and empty results", async () => {
  for (const [trips, expected] of [[[trip], "1 trip, 1 page"], [[], "0 trips, 1 page"]]) {
    const html = await (await get("/trip.html", {}, {
      ...data, archive: async () => ({ trips, pagination: { page: 1, pages: 1, total: trips.length } }),
    })).text();
    assert.ok(html.includes(`<!-- trip-archive-summary:start -->${expected}<!-- trip-archive-summary:end -->`));
  }
});

test("old URLs resolve to the same canonical pages; unknown and malformed routes return 404", async () => {
  for (const [legacy, canonical] of [
    [`/trip.html?trip=${id}`, `/trips/${id}/`],
    [`/trips/${id}/index.html`, `/trips/${id}/`],
    ["/trip.html?page=8", "/trips/page/8/"],
    ["/trip.html?chunk=7", "/trips/page/8/"],
    ["/trips/page/1/", "/trip.html"],
  ]) {
    const res = await get(legacy);
    assert.equal(res.status, 308);
    assert.equal(res.headers.get("location"), siteOrigin + canonical);
  }
  const missing = await get("/trips/unknown/");
  assert.equal(missing.status, 404);
  assert.match(await missing.text(), /href="\/stylesheets\/typography\.css\?v=[^"]+"/);
  assert.equal((await get("/trips/%ZZ/")).status, 404);
  assert.equal((await get("/trips/page/0/")).status, 404);
  assert.equal((await get(`/trips/${id}/`, { method: "POST" })).status, 405);
  assert.equal(await (await get(`/trips/${id}/`, { method: "HEAD" })).text(), "");
  assert.equal(await (await get("/trips/_assets/nature-trips-v1.js")).text(), "asset");
});

test("search serves ranked, escaped results with server-side pagination", async () => {
  const store = {
    ...data,
    search: async (query, page) => {
      assert.equal(query, 'Mt. Townsend & <peak>');
      return {
        trips: [trip, { ...trip, id: "older", title: "Older trip", date: "2025-11-28" }]
          .reverse().map((item) => ({ ...item, snippet: "Mt. Townsend <via the trail>" })),
        page: Math.min(page, 2), pages: 2, total: 10,
      };
    },
  };
  const query = "/trip.html?q=Mt.+Townsend+%26+%3Cpeak%3E";
  const html = await (await get(query, {}, store)).text();
  assert.match(html, /data-worker-trip-view="search"/);
  assert.match(html, /name="robots" content="noindex, follow"/);
  assert.match(html, /10 trips found for “Mt\. Townsend &amp; &lt;peak&gt;”/);
  assert.match(html, /Page 1 of 2/);
  assert.match(html, /<!-- trip-archive-summary:start --><!-- trip-archive-summary:end -->/);
  assert.match(html, /trip-search-snippet">Mt\. Townsend &lt;via the trail&gt;/);
  assert.match(html, /href="\/trip\.html\?q=Mt\.\+Townsend\+%26\+%3Cpeak%3E&amp;page=2#trip-search"/);
  assert.ok(html.indexOf('href="/trips/older/"') < html.indexOf(`href="/trips/${id}/"`));
  const redirect = await get(query + "&page=99", {}, store);
  assert.equal(redirect.headers.get("location"), siteOrigin + query + "&page=2#trip-search");
  assert.equal(redirect.status, 302);
});

test("search without matches keeps the form and offers another query", async () => {
  const res = await get("/trip.html?q=unknown", {}, {
    ...data, search: async () => ({ trips: [], page: 1, pages: 1, total: 0 }),
  });
  assert.equal(res.status, 200);
  assert.match(await res.text(), /No trips found for “unknown”/);
});

test("the archive defaults to all activities but allows explicitly unchecking all", async () => {
  const all = await (await get("/trip.html")).text();
  const checked = [...all.matchAll(/type="checkbox" name="activity" value="([^"]+)" checked/g)].map((match) => match[1]);
  assert.equal(checked.length, 8);
  const allParams = new URLSearchParams(checked.map((activity) => ["activity", activity]));
  const restored = await (await get(`/trip.html?${allParams}`)).text();
  assert.match(restored, /data-worker-trip-view="archive"/);
  const none = await (await get("/trip.html?activity=", {}, {
    ...data,
    archive: async (page, selected) => {
      assert.equal(page, 1);
      assert.deepEqual(selected, []);
      return { trips: [], pagination: { page, pages: 1, total: 0 } };
    },
  })).text();
  assert.doesNotMatch(none, /type="checkbox" name="activity" value="[^"]+" checked/);
  assert.match(none, /href="\/trip\.html#trip-activities">Reset filters/);
  assert.match(none, /No trips match these filters/);
});

test("activity checkboxes are in the legend and stay selected across pages", async () => {
  const store = {
    ...data,
    archive: async (page, selected) => {
      assert.deepEqual(selected, ["hiking", "kayaking"]);
      return { trips: [trip], pagination: { page: Math.min(page, 2), pages: 2, total: 9 } };
    },
  };
  const url = "/trip.html?activity=kayaking&activity=hiking&activity=hiking&activity=unknown";
  const html = await (await get(url, {}, store)).text();
  assert.match(html, /id="trip-activities">[\s\S]*?Activity types[\s\S]*?type="checkbox" name="activity" value="hiking" checked/);
  assert.match(html, /type="checkbox" name="activity" value="kayaking" checked/);
  assert.match(html, /type="checkbox" name="activity" value="climbing">/);
  assert.match(html, /9 trips, 2 pages/);
  assert.doesNotMatch(html, /Page 1 of 2/);
  assert.match(html, /href="\/trip\.html\?activity=hiking&amp;activity=kayaking&amp;page=2#trip-activities"/);
  const redirect = await get(url + "&page=99", {}, store);
  assert.equal(redirect.headers.get("location"), siteOrigin + "/trip.html?activity=hiking&activity=kayaking&page=2#trip-activities");
});

test("activity and keyword filters preserve each other's inputs on empty results", async () => {
  const html = await (await get("/trip.html?q=Lake+Ann&activity=hiking", {}, {
    ...data,
    search: async (query, page, selected) => {
      assert.equal(query, "Lake Ann");
      assert.equal(page, 1);
      assert.deepEqual(selected, ["hiking"]);
      return { trips: [], page: 1, pages: 1, total: 0 };
    },
  })).text();
  assert.match(html, /type="hidden" name="activity" value="hiking"/);
  assert.match(html, /type="hidden" name="q" value="Lake Ann"/);
  assert.match(html, /href="\/trip\.html\?q=Lake\+Ann#trip-activities">Reset filters/);
  assert.match(html, /href="\/trip\.html\?activity=hiking#trip-activities">Clear<\/a>/);
  assert.match(html, /No trips match these filters/);
});

test("resetting activity filters leaves fragment scrolling to the browser", async () => {
  const script = readFileSync(new URL("../../javascripts/nature-trips.js", import.meta.url), "utf8");
  for (const [hash, expectedFrames] of [["#trip-activities", 0], ["#trip-chunk-start", 1], ["#trip-2026-11", 1]]) {
    const window = {};
    const target = { querySelectorAll: () => [] };
    const attributes = { "data-worker-trip-view": "archive", "data-static-trip-page": "1", "data-worker-trip-pages": "2" };
    const document = {
      documentElement: { getAttribute: (name) => attributes[name] },
      querySelector: () => target,
      querySelectorAll: () => [],
      getElementById: (id) => id === hash.slice(1) ? {} : null,
    };
    let frames = 0;
    runInNewContext(script, { window, document, location: { hash }, requestAnimationFrame: () => { frames++; } });
    await window.renderNatureTrips("#trips-list");
    assert.equal(frames, expectedFrames, hash);
  }
});
