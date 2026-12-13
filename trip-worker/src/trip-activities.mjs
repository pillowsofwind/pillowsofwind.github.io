const activities = ["casual", "hiking", "cycling", "camping", "backpacking", "scrambling", "climbing", "kayaking"];

export function readActivities(values) {
  const selected = activities.filter((activity) => values.includes(activity));
  if (selected.length === activities.length || (!selected.length && !values.includes(""))) return undefined;
  return selected;
}

export { activities };

export function activityCondition(selected) {
  if (!selected) return { sql: "", bindings: [] };
  if (!selected.length) return { sql: "0", bindings: [] };
  // Older trips may still use the original name for scrambling.
  const bindings = selected.includes("scrambling") ? [...selected, "mountaineering"] : selected;
  return {
    sql: `EXISTS (
      SELECT 1 FROM json_each(CASE WHEN json_valid(tags_json) THEN tags_json ELSE '[]' END)
      WHERE lower(trim(value)) IN (${bindings.map(() => "?").join(", ")})
    )`,
    bindings,
  };
}
