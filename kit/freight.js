export function freight(truck, dock, crew) {
  return {
    "Trailer clearance":
      Number.isFinite(truck.height) &&
      truck.height > 0 &&
      Number.isFinite(dock.clearance) &&
      truck.height <= dock.clearance,
    "Loading bay": dock.loading,
    "Forklift available": crew.equipment,
  };
}
