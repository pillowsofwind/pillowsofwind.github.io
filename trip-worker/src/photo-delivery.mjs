export function originalPhotoRedirect(request, publicBase, key) {
  const destination = request.headers.get("Sec-Fetch-Dest");
  const accept = request.headers.get("Accept") || "";
  // Older browsers may not send Fetch Metadata, but still ask for HTML on navigation.
  if (destination !== "document" && (destination || !/\btext\/html\b/i.test(accept))) {
    return null;
  }
  const path = key.split("/").map(encodeURIComponent).join("/");
  return new Response(null, {
    status: 302,
    headers: {
      Location: `${publicBase}/${path}`,
      "Cache-Control": "no-store",
      Vary: "Accept, Sec-Fetch-Dest",
    },
  });
}
