(function (suggest) {
  if (typeof module === "object" && module.exports) module.exports = suggest;
  else window.suggestTripPlaces = suggest;
})(function (title, report) {
  var found = new Map();
  // Keep this heuristic conservative: extract names, not guesses from GPS or photos.
  var name = "\\p{Lu}[\\p{L}\\p{M}'’.-]*";
  var prefix = "(?:Mt\\.?|Mount|Lake|Fort)\\s+" + name;
  var suffix = "(?:" + name + "\\s+){1,4}(?:State Park|National Park|Trailhead|Mountain|Wilderness|Peak|Ridge|Falls|Lake|Pass|Trail|Park|Beach|Glacier|Valley|Island|Canal|TH)";
  var places = new RegExp("(?<![\\p{L}\\p{N}])(?:" + suffix + "|" + prefix + ")(?![\\p{L}\\p{N}])", "gu");

  function add(raw, priority) {
    var place = raw.trim().replace(/\.+$/, "").replace(/^Mt\.?\s+/i, "Mount ").replace(/\s+TH$/, " Trailhead").replace(/\s+/g, " ");
    if (place.length <= 1 || place.length > 80) return;
    var key = place.toLowerCase();
    var existing = found.get(key);
    if (!existing || priority > existing.priority) found.set(key, { place: place, priority: priority });
  }

  function extract(text, priority) {
    for (var match of text.matchAll(places)) add(match[0], priority);
  }

  extract(String(title || "").slice(0, 240), 3);
  var text = String(report || "");
  var heading = /^\s*(?:\*\*([^*]+)\*\*|([^\r\n]+))/.exec(text);
  var headingText = heading && (heading[1] || heading[2]);
  if (headingText && /\s[-–—]\s/.test(headingText)) {
    var region = headingText.split(/\s[-–—]\s/)[0].trim();
    if (/\b(?:Area|Mountains|Range|Cascades|Peninsula|Islands)$/.test(region)) add(region, 3);
    // Keep scanning plain text so a first-line sentence can still yield places.
    if (heading[1]) text = text.slice(heading[0].length);
  }
  for (var clause of text.split(/(?<!\bmt)[.!?]\s+|\r?\n|;\s*|,\s*(?:but|then)\s+/i)) {
    if (/\b(?:was|were)\s+(?:only\s+)?visible\b/i.test(clause)) continue;
    var visited = clause.split(/\b(?:views?\s+of|originally planned|originally planning|saw|could see|instead of)\b/i)[0];
    var priority = /\b(?:reached|summited|climbed|visited|via|hiked to|descended to|camped at)\b/i.test(visited) ? 2 : 1;
    extract(visited, priority);
  }
  return [...found.values()].sort(function (a, b) { return b.priority - a.priority; })
    .slice(0, 8).map(function (candidate) { return candidate.place; });
});
