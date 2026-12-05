export const maxSearchLength = 100;

function plainText(text) {
  return String(text || "").replace(/\[([^\]]+)\]\(https?:\/\/[^)]+\)/g, "$1")
    .replace(/[*_`]/g, "").replace(/\s+/g, " ").trim();
}

function tokens(text) {
  return (text.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase()
    .match(/[\p{L}\p{N}]+/gu) || []).map((word) =>
    word === "mt" || word === "mtn" || word === "mountain" ? "mount" : word);
}

function snippet(text, terms) {
  if (text.length <= 190) return text;
  const words = [...text.matchAll(/[\p{L}\p{M}\p{N}]+/gu)];
  const match = words.find((word) => terms.includes(tokens(word[0])[0]));
  const start = Math.max(0, (match?.index || 0) - 45);
  const end = start + 185;
  return (start ? "…" : "") + text.slice(start, end).trim() + (end < text.length ? "…" : "");
}

export function rankTripMatches(trips, query) {
  const wanted = tokens(query.slice(0, maxSearchLength));
  if (!wanted.length) return [];
  const terms = [...new Set(wanted)];
  const phrase = ` ${wanted.join(" ")} `;
  const ranked = [];
  for (const trip of trips) {
    const title = plainText(trip.title);
    const paragraphs = String(trip.report || "").split(/\r?\n\s*\r?\n/).map(plainText).filter(Boolean);
    let best = 0;
    let excerptScore = 0;
    let excerpt = "";
    function consider(text, weight, isReport = true) {
      const indexed = ` ${tokens(text).join(" ")} `;
      if (!terms.every((term) => indexed.includes(` ${term} `))) return;
      const score = weight + (indexed.includes(phrase) ? 4 : 0);
      best = Math.max(best, score);
      if (isReport && score > excerptScore) {
        excerptScore = score;
        excerpt = text;
      }
    }
    if (Array.isArray(trip.places)) {
      for (const place of trip.places) consider(plainText(place), 40, false);
      consider(plainText(trip.places.join(" ")), 27, false);
    }
    consider(title, 30, false);
    for (const [index, paragraph] of paragraphs.entries()) {
      const lead = index < 2; // Reports often open with a region heading.
      for (const sentence of paragraph.split(/(?<!\bmt)[.!?]\s+/i)) {
        const passing = /\bviews?\s+of\b/i.test(sentence) &&
          terms.every((term) => tokens(sentence.replace(/^.*?\bviews?\s+of\b/i, "")).includes(term));
        consider(sentence, passing ? 6 : lead ? 20 : 10);
      }
      consider(paragraph, lead ? 5 : 4);
    }
    if (best) ranked.push({ id: trip.id, date: trip.date, score: best, snippet: snippet(excerpt, terms) });
  }
  return ranked.sort((a, b) => b.score - a.score ||
    String(b.date || "").localeCompare(String(a.date || "")) || a.id.localeCompare(b.id));
}
