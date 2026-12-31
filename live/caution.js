// Never turn a directory entry or an absence of alerts into a positive status
// claim. Drop the whole sentence rather than rewriting it.
const status =
  /\b(?:elevators?|lifts?)\b[^.!?\n]{0,145}\b(?:available|working|operational|in service|functional|open|running|usable|clear|fine|required exit|your exit)\b|\b(?:available|working|operational)\s+(?:the\s+)?(?:elevator|lift)\s*#?\d+|\b(?:your|the required) exit (?:is|requires)\b/i;
const direction =
  /\b(?:use|take|choose|accessible via|exit via)\s+(?:the\s+)?(?:elevator|lift)\s*#?\d+/i;
// Saying that nobody knows, or passing on an operator's own advice, is fine.
const noData =
  /\b(?:no|without)\s+(?:live|real-time|current)?\s*(?:elevator|lift)s?\s+(?:reports?|data|information|source|status)\b|\b(?:whether|if|confirm that|check that)\b[^.!?\n]{0,60}\b(?:elevators?|lifts?)\b/i;
const advised =
  /\b(?:MBTA|TfL|Transport for London|MassDOT|MTA|CTA|SEPTA|Wiener Linien|operator)\b[^.!?\n]{0,40}\b(?:says?|suggests?|advises?|recommends?|advice)\b/i;
export function cautiousText(text) {
  let removed = false;
  const clean = text
    .split(/(?<=[.!?]) +|(?=\n)/)
    .filter((part) => {
      if (
        (!status.test(part) || noData.test(part)) &&
        (!direction.test(part) || advised.test(part))
      )
        return true;
      removed = true;
      return false;
    })
    .join(" ")
    .replace(/ +\n/g, "\n")
    .trim();
  return removed
    ? clean +
        "\n\nA listed elevator may be out of service. Confirm your step-free exit with the operator."
    : clean;
}
