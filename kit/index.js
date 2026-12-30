// Time is local minutes on the same day. Null is never a positive result.
export function assess({ door = {}, ride = {}, desk = {}, needs = {} } = {}) {
  const checks = [];
  function add(label, ok) {
    checks.push({
      label,
      status: ok === true ? "pass" : ok === false ? "conflict" : "unknown",
    });
  }
  const time = (n) => Number.isInteger(n) && n >= 0 && n < 1440;
  const valid = (n) => Number.isFinite(n) && n > 0;
  add(
    "Entrance identity",
    typeof door.name === "string" && door.name.trim() ? true : null,
  );
  add("Passenger loading zone", door.loading);
  add(
    "Vehicle clearance",
    valid(ride.height) && valid(door.clearance)
      ? ride.height <= door.clearance
      : null,
  );
  add(
    "Arrival deadline",
    time(ride.arrival) && time(needs.by) ? ride.arrival <= needs.by : null,
  );
  if (needs.stepFree !== false)
    add("Step-free path", needs.stepFree === true ? door.stepFree : null);
  if (needs.assist !== false) {
    add("Assistance available", needs.assist === true ? desk.staff : null);
    add(
      "Staff hours",
      [ride.arrival, desk.start, desk.end].every(time) && desk.start <= desk.end
        ? ride.arrival >= desk.start && ride.arrival <= desk.end
        : null,
    );
  }
  return {
    status: checks.some((c) => c.status === "conflict")
      ? "incompatible"
      : checks.some((c) => c.status === "unknown")
        ? "unknown"
        : "compatible",
    checks,
  };
}
