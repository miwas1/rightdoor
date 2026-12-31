// Never convert a directory entry or an absence of alerts into a positive
// status claim. Drop the entire sentence rather than rewriting the claim.
export function cautiousText(text) {
  const unsafe =
    /\b(?:elevators?|lifts?|\d{3})\b[^.!?\n]{0,145}\b(?:available|working|operational|in service|functional|open|running|usable|required exit|your exit)\b|\b(?:use|take|choose|accessible via|exit via|available|working|operational)\s+(?:the\s+)?(?:elevator|lift)\s*#?\d+|\b(?:your|the required) exit (?:is|requires)\b/i;
  let removed = false;
  const clean = text
    .split(/(?<=[.!?]) +|(?=\n)/)
    .filter((part) => {
      if (!unsafe.test(part)) return true;
      removed = true;
      return false;
    })
    .join(" ")
    .replace(/ +\n/g, "\n")
    .trim();
  return removed
    ? clean +
        "\n\nA listed elevator may be out of service. Confirm your step-free exit with the MBTA."
    : clean;
}
