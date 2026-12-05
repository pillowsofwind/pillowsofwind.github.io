export function readPlaces(value) {
  const unique = new Map();
  for (const raw of String(value ?? "").split(/[,\r\n]+/)) {
    const place = raw.trim().replace(/\s+/g, " ").normalize("NFC");
    if (!place) continue;
    if (place.length > 80) return { error: "Use 80 characters or fewer for each place." };
    const key = place.toLowerCase();
    if (!unique.has(key)) unique.set(key, place);
  }
  if (unique.size > 12) return { error: "Add no more than 12 places per trip." };
  return { places: [...unique.values()] };
}
