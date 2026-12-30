export function affected(saved, states) {
  return saved.filter((x) => {
    const s = states[x.issuer];
    if (
      !s ||
      s.revision < x.revision ||
      s.records[x.token]?.status !== "confirmed"
    )
      return true;
    return x.resource !== "Garden" && s.revision !== x.revision;
  });
}
export function repairs(plans, keep) {
  return plans.filter((p) =>
    keep.every((k) =>
      p.items.some(
        (x) =>
          x.resource === k.resource &&
          x.issuer === k.issuer &&
          x.cents === k.cents &&
          x.start === k.start &&
          x.end === k.end,
      ),
    ),
  );
}
