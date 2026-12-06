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

  function add(raw) {
    var place = raw.trim().replace(/^Mt\.?\s+/i, "Mount ").replace(/\s+TH$/, " Trailhead").replace(/\s+/g, " ");
    if (place.length > 1 && place.length <= 80) found.set(place.toLowerCase(), place);
  }

  function extract(text) {
    for (var match of text.matchAll(places)) add(match[0]);
  }

  extract(String(title || "").slice(0, 240));
  var opening = String(report || "").slice(0, 1600);
  var heading = /^\s*(?:\*\*([^*]+)\*\*|([^\r\n]+))/.exec(opening);
  var headingText = heading && (heading[1] || heading[2]);
  if (headingText && /\s[-–—]\s/.test(headingText)) {
    var region = headingText.split(/\s[-–—]\s/)[0].trim();
    if (/\b(?:Area|Mountains|Range|Cascades|Peninsula|Islands)$/.test(region)) add(region);
    // Keep scanning plain text so a first-line sentence can still yield places.
    if (heading[1]) opening = opening.slice(heading[0].length);
  }
  for (var sentence of opening.split(/(?<!\bmt)[.!?]\s+|\n\s*\n/i).slice(0, 5)) {
    extract(sentence.split(/\b(?:views?\s+of|originally planned|originally planning|could see)\b/i)[0]);
  }
  return [...found.values()].slice(0, 8);
});
