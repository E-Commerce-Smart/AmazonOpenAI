// OWNER: Wadea (wadea) — models often wrap their JSON in ```json fences or add a sentence around it. This finds the JSON.

/** Returns the JSON object found in a model answer, or null when there is none. */
export function extractJson(text: string | undefined): unknown {
  if (!text) return null;
  const withoutFences = text.replace(/```(?:json)?/gi, '');
  const start = withoutFences.indexOf('{');
  const end = withoutFences.lastIndexOf('}');
  if (start === -1 || end <= start) return null;
  try {
    return JSON.parse(withoutFences.slice(start, end + 1));
  } catch {
    return null;
  }
}
