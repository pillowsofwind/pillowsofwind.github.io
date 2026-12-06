import assert from "node:assert/strict";
import { test } from "node:test";
import { fetchPeakMapData, serveMobilePeakMap } from "../src/peak-map.mjs";

test("peak map bounds include the latest markers and shapes across pages", async () => {
  const marker = (coordinates) => ({ geometry: { type: "Point", coordinates } });
  let easternMarker = -119;
  const fetchPage = async (url) => {
    const firstPage = url.pathname.endsWith("/since/0");
    if (!firstPage) assert.match(url.pathname, /\/since\/2$/);
    const features = firstPage
      ? [marker([-123, 48]), { geometry: { type: "LineString", coordinates: [[-124, 46], [-122, 47]] } }]
      : [marker([easternMarker, 49]), { bbox: [-122, 45, -121, 47] }];
    return Response.json({ result: { state: { features }, nextPage: firstPage ? 2 : null } });
  };
  assert.deepEqual((await fetchPeakMapData(fetchPage)).bounds, [-124, 45, -119, 49]);
  easternMarker = -117;
  const updated = await fetchPeakMapData(fetchPage);
  assert.deepEqual(updated.bounds, [-124, 45, -117, 49]);
  assert.deepEqual(updated.markers[1].slice(0, 2), [49, -117]);
});

test("empty, unavailable, and repeated bounds pages do not yield a partial view", async () => {
  assert.equal((await fetchPeakMapData(async () =>
    Response.json({ result: { state: { features: [] } } }))).bounds, null);
  await assert.rejects(fetchPeakMapData(async () => new Response(null, { status: 503 })));
  await assert.rejects(fetchPeakMapData(async () =>
    Response.json({ result: { state: { features: [] }, nextPage: 0 } })), /pagination/);
});

test("the mobile viewer owns the zoom, preserves marker colors, and links to CalTopo", async () => {
  const response = await serveMobilePeakMap(async () => Response.json({ result: { state: { features: [
    { geometry: { type: "Point", coordinates: [-122, 48] },
      properties: { title: "</script>Peak", "marker-color": "#ff0000" } },
    { geometry: { type: "Point", coordinates: [-122, 47] },
      properties: { title: "Cashmere Mountain", "marker-color": "FF0000" } },
  ] } } }));
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /paddingTopLeft: \[34, 58\], paddingBottomRight: \[34, 36\]/);
  assert.match(html, /"\\u003c\/script>Peak","#ff0000"/);
  assert.match(html, /"Cashmere Mountain","#ff0000"/);
  assert.doesNotMatch(html, /<\/script>Peak/);
  assert.match(html, /tile\.opentopomap\.org/);
  assert.match(html, /marker\.bindPopup\(label\)/);
  assert.match(html, /marker\.bindTooltip/);
  assert.match(html, /https:\/\/caltopo.com\/m\/ET2KGAF/);
  const fallback = await serveMobilePeakMap(async () => new Response(null, { status: 503 }));
  assert.equal(fallback.headers.get("Location"), "https://caltopo.com/m/ET2KGAF");
});
