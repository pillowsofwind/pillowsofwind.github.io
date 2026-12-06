const mapId = "ET2KGAF";

export async function fetchPeakMapData(fetchPage = fetch) {
  const bounds = [Infinity, Infinity, -Infinity, -Infinity];
  const markers = [];
  function extend(coordinates) {
    if (!Array.isArray(coordinates)) return;
    const [lng, lat] = coordinates;
    if (Number.isFinite(lng) && Number.isFinite(lat)) {
      if (Math.abs(lng) > 180 || Math.abs(lat) > 90) return;
      bounds[0] = Math.min(bounds[0], lng);
      bounds[1] = Math.min(bounds[1], lat);
      bounds[2] = Math.max(bounds[2], lng);
      bounds[3] = Math.max(bounds[3], lat);
    } else {
      coordinates.forEach(extend);
    }
  }
  function extendGeometry(geometry) {
    if (geometry?.type === "GeometryCollection") geometry.geometries.forEach(extendGeometry);
    else extend(geometry?.coordinates);
  }

  const seen = new Set();
  const signal = AbortSignal.timeout(2500);
  for (let page = "0"; page != null;) {
    if (seen.has(page) || seen.size >= 20) throw new Error("Invalid CalTopo pagination");
    seen.add(page);
    const url = new URL(`https://caltopo.com/api/v1/map/${mapId}/since/${encodeURIComponent(page)}`);
    url.searchParams.set("json", "{paginate: true}");
    const response = await fetchPage(url, { signal });
    if (!response.ok) throw new Error("CalTopo is unavailable");
    const { result } = await response.json();
    for (const feature of result.state.features) {
      if (feature.geometry) extendGeometry(feature.geometry);
      else if (feature.bbox?.length === 4) extend([feature.bbox.slice(0, 2), feature.bbox.slice(2)]);
      if (feature.geometry?.type === "Point") {
        const [lng, lat] = feature.geometry.coordinates;
        if (!Number.isFinite(lng) || !Number.isFinite(lat) || Math.abs(lng) > 180 || Math.abs(lat) > 90) continue;
        const props = feature.properties || {};
        const color = typeof props["marker-color"] === "string"
          ? props["marker-color"].trim().replace(/^#/, "").toLowerCase()
          : "";
        markers.push([lat, lng, typeof props.title === "string" ? props.title : "",
          /^[0-9a-f]{6}$/.test(color) ? `#${color}` : "#2675a9"]);
      }
    }
    page = result.nextPage == null ? null : String(result.nextPage);
  }
  return { bounds: bounds.every(Number.isFinite) ? bounds : null, markers };
}

export async function serveMobilePeakMap(fetchPage = fetch) {
  const caltopo = `https://caltopo.com/m/${mapId}`;
  let data;
  try {
    data = await fetchPeakMapData(fetchPage);
  } catch {
    return Response.redirect(caltopo, 302);
  }
  if (!data.markers.length) return Response.redirect(caltopo, 302);
  const json = JSON.stringify(data).replace(/</g, "\\u003c");
  return new Response(`<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Cascade peak map</title>
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css">
<style>
  body { margin: 0; font: 14px system-ui, sans-serif; }
  #map { position: absolute; inset: 0; background: #f0f2ed; }
  .source { position: absolute; z-index: 1000; right: 8px; top: 8px; color: #1d6488;
    background: #fff; padding: 6px 9px; border: 1px solid #bbb; border-radius: 4px; }
</style>
<div id="map" aria-label="Map of Cascade peaks"></div>
<a class="source" href="${caltopo}" target="_blank" rel="noopener">Open in CalTopo</a>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<script>
  const data = ${json};
  if (window.L) {
    const map = L.map("map", { zoomSnap: 0.25, scrollWheelZoom: false });
    L.tileLayer("https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png", {
      maxNativeZoom: 15,
      maxZoom: 19,
      attribution: 'Data &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>, <a href="https://www2.jpl.nasa.gov/srtm/">SRTM</a> | Style &copy; <a href="https://opentopomap.org">OpenTopoMap</a> (<a href="https://creativecommons.org/licenses/by-sa/3.0/">CC BY-SA</a>)'
    }).on("tileerror", function (event) {
      if (event.tile.dataset.fallback) return;
      const { x, y, z } = event.coords;
      event.tile.dataset.fallback = "true";
      event.tile.src = "https://tile.openstreetmap.org/" + z + "/" + x + "/" + y + ".png";
    }).addTo(map);
    for (const [lat, lng, name, color] of data.markers) {
      const marker = L.circleMarker([lat, lng], {
        radius: 5, color: "#fff", weight: 1, fillColor: color, fillOpacity: 1
      }).addTo(map);
      if (name) {
        const label = document.createElement("span");
        label.textContent = name;
        marker.bindPopup(label);
        if (window.matchMedia("(any-hover: hover)").matches) {
          marker.bindTooltip(label.cloneNode(true), { direction: "top" });
        }
      }
    }
    const [west, south, east, north] = data.bounds;
    map.fitBounds([[south, west], [north, east]], {
      paddingTopLeft: [34, 58], paddingBottomRight: [34, 36], maxZoom: 12
    });
  }
</script>
</html>`, {
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=60" },
  });
}
