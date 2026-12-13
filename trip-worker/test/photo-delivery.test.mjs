import assert from "node:assert/strict";
import { test } from "node:test";
import { originalPhotoRedirect } from "../src/photo-delivery.mjs";

const base = "https://bucket.r2.dev";
const key = "2026/June/Peggy's Pond #1.jpg";
const request = (headers) => new Request("https://photos.rongwuxu.com/img/photo.jpg?w=800", { headers });

test("opening a photo as a document redirects to its original without caching the redirect", () => {
  const response = originalPhotoRedirect(request({ "Sec-Fetch-Dest": "document", Accept: "image/avif" }), base, key);
  assert.equal(response.status, 302);
  assert.equal(response.headers.get("location"), `${base}/2026/June/Peggy's%20Pond%20%231.jpg`);
  assert.equal(response.headers.get("cache-control"), "no-store");
});

test("embedded photos and image clients still use the resize path", () => {
  assert.equal(originalPhotoRedirect(request({ "Sec-Fetch-Dest": "image", Accept: "text/html,image/*" }), base, key), null);
  assert.equal(originalPhotoRedirect(request({ Accept: "image/*,*/*" }), base, key), null);
  assert.equal(originalPhotoRedirect(request({ Accept: "text/html,application/xhtml+xml,image/*" }), base, key).status, 302);
});
