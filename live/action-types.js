// What agents may ask for, on this page and from other sites.
const place = { type: "string", maxLength: 120 };
export const findPlace = {
  name: "find_place",
  description:
    "Find a venue, address, area or station anywhere. Returns ids, the area it is in, its local time and recorded wheelchair access.",
  effect: "read",
  inputSchema: {
    type: "object",
    properties: {
      name: { ...place, description: "Place and city" },
      near: { ...place, description: "Id of a place found earlier" },
    },
    required: ["name"],
    additionalProperties: false,
  },
};
export const planTrip = {
  name: "plan_trip",
  description:
    "Search wheelchair transit trips between two place ids. Every option carries access checks. Time is local, as YYYY-MM-DDTHH:MM. avoid names a station to skip. vehicles surface uses buses and trams only.",
  effect: "read",
  inputSchema: {
    type: "object",
    properties: {
      from: place,
      to: place,
      time: { type: "string", maxLength: 16 },
      by: { type: "string", enum: ["arrive", "depart"] },
      avoid: { type: "string", maxLength: 80 },
      vehicles: { type: "string", enum: ["any", "surface"] },
    },
    required: ["from", "to"],
    additionalProperties: false,
  },
};
