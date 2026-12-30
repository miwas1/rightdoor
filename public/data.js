export const brands = {
  rightdoor: "RightDoor",
  venue: "Alder Hall",
  ride: "Fleetline",
  desk: "Welcome Desk",
};
export const defaults = {
  venue: { lift: true, west: true },
  ride: { height: 245, arrival: 1135 },
  desk: { staff: true },
};
export function snapshot(id) {
  if (id === "rightdoor")
    return {
      event: "Alder Hall · 7:30 PM",
      instructions:
        "Use Check my journey to compare Main, West and Garden. Simulated data only.",
    };
  const values =
    JSON.parse(localStorage.getItem("rd:" + id) || "null") ?? defaults[id];
  if (id === "venue")
    return {
      entrances: [
        {
          name: "Main",
          loading: false,
          clearance: 300,
          stepFree: true,
          distance: 14,
        },
        {
          name: "West",
          loading: true,
          clearance: 260,
          stepFree: values.lift,
          distance: 42,
        },
        {
          name: "Garden",
          loading: true,
          clearance: 295,
          stepFree: values.west,
          distance: 78,
        },
      ],
    };
  if (id === "ride")
    return {
      ...values,
      drop: "Main",
      unit: "cm, local minutes after midnight",
    };
  return { staff: values.staff, start: 1080, end: 1150 };
}
