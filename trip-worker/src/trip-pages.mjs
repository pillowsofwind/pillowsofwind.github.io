import initConfig from "../../javascripts/nature-config.js";
import initRenderer from "../../javascripts/nature-trips.js";
import { maxSearchLength } from "./trip-search.mjs";
import { activities, readActivities } from "./trip-activities.mjs";

export const siteOrigin = "https://rongwuxu.com";
const rendererScript = "/trips/_assets/nature-trips-v4.js";
const browser = {};
initConfig(browser);
initRenderer(browser);
const { NATURE_CONFIG: config, NatureTripStatic: renderer } = browser;
export const pageSize = config.tripPageSize;

function escape(value) {
  return String(value)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function replaceRegion(html, name, content) {
  const start = `<!-- ${name}:start -->`;
  const end = `<!-- ${name}:end -->`;
  const from = html.indexOf(start);
  const to = html.indexOf(end, from + start.length);
  if (from < 0 || to < 0) throw new Error(`Missing template region: ${name}`);
  return html.slice(0, from + start.length) + content + html.slice(to);
}

export function parseTripPath(url) {
  const { pathname, searchParams } = url;
  if (/^\/trips\/_assets\/nature-trips-v[1-4]\.js$/.test(pathname)) return { asset: true };
  let match;
  if (pathname === "/trip.html") {
    if (searchParams.has("trip")) {
      return detailPath(searchParams.get("trip"));
    }
    const query = (searchParams.get("q") || "").trim().slice(0, maxSearchLength).trimEnd();
    const selected = readActivities(searchParams.getAll("activity"));
    if (query || selected) {
      const page = archivePath(searchParams.get("page") || "1")?.page || 1;
      return { page, query, selected, canonical: "/trip.html" };
    }
    const chunk = searchParams.get("chunk");
    return archivePath(searchParams.get("page") ?? (chunk === null ? "1" : String(Number(chunk) + 1)));
  }
  if ((match = /^\/trips\/page\/(\d+)(?:\/(?:index\.html)?)?$/.exec(pathname))) {
    return archivePath(match[1]);
  }
  if ((match = /^\/trips\/([^/]+)(?:\/(?:index\.html)?)?$/.exec(pathname))) {
    try {
      return detailPath(decodeURIComponent(match[1]));
    } catch {
      return null;
    }
  }
  return null;
}

function detailPath(id) {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/i.test(id)) return null;
  return { id, canonical: `/trips/${encodeURIComponent(id)}/` };
}

function archivePath(raw) {
  const page = Number(raw);
  if (!/^\d+$/.test(raw) || !Number.isSafeInteger(page) || page < 1) return null;
  return { page, canonical: renderer.archivePageHref(page - 1).split("#")[0] };
}

function htmlResponse(request, html, status = 200) {
  return new Response(request.method === "HEAD" ? null : html, {
    status,
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
  });
}

function renderDocument(template, route, view) {
  const canonical = siteOrigin + route.canonical;
  const previewTags = [
    ["og:type", route.id ? "article" : "website"],
    ["og:title", view.title],
    ["og:description", view.description],
    ["og:url", canonical],
    ...(view.image ? [["og:image", view.image]] : []),
  ].map(([key, value]) => `<meta property="${key}" content="${escape(value)}">`).join("\n    ");
  const attributes = Object.entries(view.attributes)
    .map(([name, value]) => ` ${name}="${escape(value)}"`).join("");
  // Rewrite only the shared template's asset links, not user-authored HTML.
  let html = template
    .replace(/<html>/, `<html lang="en"${attributes}>`)
    .replace(/((?:href|src)=")\.\//g, "$1/")
    .replace('href="stylesheets/', 'href="/stylesheets/')
    .replace(/src="\/javascripts\/nature-trips\.js[^"]*"/, `src="${rendererScript}"`)
    .replace(/<title>[^<]*<\/title>/, () => `<title>${escape(view.title)}</title>`)
    .replace(/<meta name="description" content="[^"]*">/, () =>
      `<meta name="description" content="${escape(view.description)}">`)
    .replace(/<link rel="canonical" href="[^"]*">/, () =>
      `<link rel="canonical" href="${escape(canonical)}">\n    ${previewTags}\n    ` +
      `<meta name="twitter:card" content="${view.image ? "summary_large_image" : "summary"}">` +
      (route.query || route.selected ? '\n    <meta name="robots" content="noindex, follow">' : ""));
  if (route.page !== 1 || route.query || route.selected) {
    html = replaceRegion(html, "trip-archive-cover", route.id ? "" : "\n        <h1>Trip Archive</h1>\n        ");
  }
  html = replaceRegion(html, "trip-search", route.id ? "" : searchForm(route.query, route.selected));
  if (!route.id) html = replaceRegion(html, "trip-activities", activityForm(route.query, route.selected));
  html = replaceRegion(html, "trip-archive-summary", view.summary || "");
  html = replaceRegion(html, "static-trips", view.content);
  html = replaceRegion(html, "static-chunk-nav", view.nav || "");
  return html;
}

function detailView(raw, page) {
  const trip = renderer.normalizeTrip(raw);
  const source = trip.coverPhoto || trip.photos?.[0];
  const cover = typeof source === "string" ? source : source?.url || source?.src;
  const image = cover && config.displayPhotoUrl(cover, 1280);
  const back = `<p class="trip-detail-back"><a href="${renderer.archivePageHref(page - 1)}">← Back to trips</a></p>`;
  const map = JSON.stringify({
    id: trip.id, title: trip.title, date: trip.date, year: trip.year,
    photos: trip.photos, photoLocations: trip.photoLocations,
  }).replace(/</g, "\\u003c");
  return {
    attributes: {
      "data-worker-trip-view": "detail", "data-trip-view": "detail", "data-trip-chunk": "0",
      "data-static-trip-id": trip.id, "data-trip-detail-ready": "",
    },
    title: `${trip.title} | Rongwu Xu`,
    description: (trip.report || "").replace(/\s+/g, " ").trim().slice(0, 160) ||
      `${trip.title} — outdoor trip report by Rongwu Xu.`,
    image: /^https:\/\//i.test(image || "") ? image : "",
    content: back + `<div class="trip-detail">${renderer.renderTrip(trip, { detail: true, eagerCount: 1 })}</div>` +
      back.replace('class="trip-detail-back"', 'class="trip-detail-back trip-detail-back-bottom"') +
      `<script type="application/json" id="worker-trip-map-data">${map}</script>`,
  };
}

function archiveView(trips, { page, pages, total }) {
  const index = page - 1;
  const sorted = renderer.sortTrips(trips.map(renderer.normalizeTrip));
  const chunks = new Array(pages);
  chunks[index] = { trips: sorted };
  return {
    attributes: {
      "data-worker-trip-view": "archive", "data-static-trip-page": page,
      "data-trip-view": "archive", "data-trip-chunk": "0", "data-worker-trip-pages": pages,
    },
    title: (index ? `Trip Archive — Page ${page}` : "Trip Archive") + " | Rongwu Xu",
    description: "Trip archive — outdoor adventures by Rongwu Xu.",
    summary: renderer.archiveTotals(total, pages),
    content: sorted.length
      ? `<div class="trip-chunk" data-chunk="0">${renderer.renderAll(sorted, Object.create(null), false).html}</div>`
      : '<p class="trips-load-error">No trips yet.</p>',
    nav: pages > 1
      ? `<div class="trip-chunk-bar-set" data-chunk-nav="0">${renderer.chunkBarHtml(chunks, index, undefined, true)}</div>`
      : "",
  };
}

function searchForm(query = "", selected) {
  return `<details class="trip-search" id="trip-search">
    <summary>
      <svg class="trip-search-icon" width="13" height="13" viewBox="0 0 24 24" fill="none"
        stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true" focusable="false">
        <circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>
      </svg>
      Search
    </summary>
    <form class="trip-search-panel" role="search" method="get" action="/trip.html#trip-search">
    ${activityValues(selected).map((activity) => `<input type="hidden" name="activity" value="${activity}">`).join("")}
    <div class="trip-search-controls">
      <input id="trip-search-query" type="search" name="q" maxlength="${maxSearchLength}" value="${escape(query)}"
        aria-label="Search trips" placeholder="Search by place, e.g., &quot;Mt Daniel&quot;">
      <button type="submit">Search</button>
    </div>
    ${query ? `<a class="trip-search-clear" href="${escape(resultsHref("", selected, 1))}">Clear</a>` : ""}
    </form>
  </details>`;
}

function activityForm(query = "", selected) {
  return `<form class="trip-activity-form" method="get" action="/trip.html#trip-activities" aria-labelledby="trip-activities-label" aria-describedby="trip-activities-hint">
    <p class="trip-activity-hint" id="trip-activities-hint">Choose which activities to show, then apply filters.</p>
    ${query ? `<input type="hidden" name="q" value="${escape(query)}">` : ""}
    <input type="hidden" name="activity" value="">
    <ul class="activity-key-list">
      ${activities.map((activity) => `<li><label>
        <input type="checkbox" name="activity" value="${activity}"${(!selected || selected.includes(activity)) ? " checked" : ""}>
        <span class="trip-tag ${activity}" aria-hidden="true"></span><strong>${activity}</strong>
      </label></li>`).join("")}
    </ul>
    <div class="trip-activity-actions">
      <button type="submit">Apply filters</button>
      ${selected ? `<a class="trip-search-clear" href="${escape(resultsHref(query, undefined, 1, "trip-activities"))}">Reset filters</a>` : ""}
    </div>
  </form>`;
}

function activityValues(selected) {
  return selected ? (selected.length ? selected : [""]) : [];
}

function resultsHref(query, selected, page, anchor = selected ? "trip-activities" : "trip-search") {
  const params = new URLSearchParams();
  if (query) params.set("q", query);
  for (const activity of activityValues(selected)) params.append("activity", activity);
  if (page > 1) params.set("page", String(page));
  return `/trip.html${params.size ? `?${params}` : ""}#${anchor}`;
}

function resultsView(query, selected, { trips, page, pages, total }) {
  const summary = total ? `${total} ${total === 1 ? "trip" : "trips"} found` : "No trips found";
  const pageLabel = selected ? "" : `<span class="trip-chunk-label">Page ${page} of ${pages}</span>`;
  const nav = (target, label, enabled) => enabled
    ? `<a class="trip-chunk-link" href="${escape(resultsHref(query, selected, target))}">${label}</a>`
    : `<span class="trip-chunk-link is-disabled">${label}</span>`;
  return {
    attributes: { "data-worker-trip-view": "search", "data-trip-view": "archive", "data-trip-chunk": "0" },
    title: query ? `Search trips — ${query} | Rongwu Xu` : "Trip Archive — Filtered by activity | Rongwu Xu",
    description: "Search the trip archive by destination or keyword.",
    summary: query ? "" : renderer.archiveTotals(total, pages),
    content: (query ? `<p class="trip-search-summary">${summary} for “${escape(query)}”.</p>` : "") +
      (trips.length ? `<div class="trip-chunk" data-chunk="0">${
        trips.map((trip, index) => renderer.renderTripCard(renderer.normalizeTrip(trip), {
          snippet: trip.snippet, eager: index === 0,
        })).join("")
      }</div>` : `<p>${selected ? "No trips match these filters." : "Try another peak, trail, lake, or region."}</p>`),
    nav: pages > 1
      ? `<div class="trip-chunk-bar-set"><div class="trip-chunk-bar">${nav(page - 1, "Previous", page > 1)}` +
        `${pageLabel}${nav(page + 1, "Next", page < pages)}</div></div>`
      : "",
  };
}

export async function serveTripPage(request, template, data) {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
  }
  const url = new URL(request.url);
  const route = parseTripPath(url);
  if (route?.asset) return data.asset(request);
  let view;
  let status = 404;
  try {
    if (route && url.pathname !== route.canonical) {
      return Response.redirect(siteOrigin + route.canonical, 308);
    }
    if (route?.id) {
      const trip = await data.trip(route.id);
      if (trip) view = detailView(trip, await data.archivePage(trip));
    } else if (route?.query || route?.selected) {
      const result = route.query
        ? await data.search(route.query, route.page, route.selected)
        : await data.archive(route.page, route.selected).then(({ trips, pagination }) => ({ trips, ...pagination }));
      if (result.page !== route.page) {
        return Response.redirect(siteOrigin + resultsHref(route.query, route.selected, result.page), 302);
      }
      view = resultsView(route.query, route.selected, result);
    } else if (route?.page) {
      const result = await data.archive(route.page);
      if (route.page === result.pagination.page) {
        view = archiveView(result.trips, result.pagination);
      }
    }
    if (view) return htmlResponse(request, renderDocument(template, route, view));
  } catch (err) {
    console.error("Trip page render failed", err);
    status = 503;
  }
  const message = status === 404 ? "This trip or archive page could not be found." : "Trips are temporarily unavailable. Please try again.";
  return htmlResponse(request,
    `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">` +
    `<link rel="stylesheet" href="/stylesheets/typography.css?v=site-type"><title>${status === 404 ? "Trip not found" : "Trips unavailable"}</title>` +
    `<p>${message}</p><p><a href="/trip.html">Back to trips</a></p></html>`, status);
}
