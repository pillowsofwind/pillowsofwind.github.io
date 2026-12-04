import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { serveTripPage, siteOrigin } from "../src/trip-pages.mjs";

const template = readFileSync(new URL("../../trip.html", import.meta.url), "utf8");
const id = "2026-11-fresh-upload-1";
const trip = {
  id, title: 'A new "$&" trip </script>', date: "2026-11-28",
  report: "The **report** is already in the first response.",
  photos: ["https://pub-ef165a3e20f24d10a0bafbb1aa236e40.r2.dev/2026/trip.jpg"],
};
let lookup;
const data = {
  trip: async (value) => { lookup = value; return value === id ? trip : null; },
  archivePage: async () => 8,
  archive: async (page) => ({ trips: [trip], pagination: { page: Math.min(page, 8), pages: 8 } }),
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
  assert.match(html, /property="og:image" content="https:\/\/photos\.rongwuxu\.com\/img\/2026\/trip\.jpg\?w=1280"/);
  assert.match(html, /name="twitter:card" content="summary_large_image"/);
  assert.ok(html.includes(`rel="canonical" href="${siteOrigin}/trips/${id}/"`));
  assert.match(html, /href="\/trips\/page\/8\/#trip-chunk-start"/);
  assert.match(html, /src="\/trips\/_assets\/nature-trips-v1.js"/);
  assert.match(html, /href="\/stylesheets\/styles.css"/);
  const map = html.match(/id="worker-trip-map-data">([^<]*)<\/script>/)[1];
  assert.equal(JSON.parse(map).title, trip.title);
});

test("archive and pagination render before JavaScript, including newly added pages", async () => {
  const html = await (await get("/trips/page/7/")).text();
  assert.match(html, /data-worker-trip-view="archive" data-static-trip-page="7"/);
  assert.ok(html.includes(`href="/trips/${id}/"`));
  assert.match(html, /href="\/trips\/page\/8\/#trip-chunk-start"/);
  assert.match(html, /href="\/trips\/page\/6\/#trip-chunk-start"/);
  assert.equal((await get("/trips/page/8/")).status, 200);
  assert.equal((await get("/trips/page/9/")).status, 404);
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
  assert.equal((await get("/trips/unknown/")).status, 404);
  assert.equal((await get("/trips/%ZZ/")).status, 404);
  assert.equal((await get("/trips/page/0/")).status, 404);
  assert.equal((await get(`/trips/${id}/`, { method: "POST" })).status, 405);
  assert.equal(await (await get(`/trips/${id}/`, { method: "HEAD" })).text(), "");
  assert.equal(await (await get("/trips/_assets/nature-trips-v1.js")).text(), "asset");
});
