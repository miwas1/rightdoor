import { alerts } from "./feed.js";
import base from "../dist/worker.mjs";
import { exchange } from "./exchange.js";
import { roles, coordinators, urlFor } from "../kit/providers.js";
export default {
  async fetch(req, env) {
    const url = new URL(req.url),
      id = env.ROLE;
    if (url.pathname === "/station.json") return alerts();
    if (id && roles.includes(id)) {
      if (url.pathname === "/exchange") return exchange(req, env.DB, id);
      if (url.pathname === "/")
        return Response.redirect(url.origin + "/operator.html", 302);
    }
    const response = await base.fetch(req);
    if (url.pathname === "/network.html")
      response.headers.append("Cache-Control", "no-store");
    if (url.pathname === "/network.html")
      response.headers.set(
        "Content-Security-Policy",
        response.headers.get("Content-Security-Policy") +
          "; frame-src 'self' " +
          roles.map(urlFor).join(" "),
      );
    if (
      url.pathname.endsWith("/agent-manifest.json") &&
      !url.pathname.includes("/bridge/")
    ) {
      const doc = await response.json();
      if (doc.brand === "RightDoor")
        doc.allowed_peers.push(...roles.map(urlFor));
      if (id)
        doc.handoff = {
          issuer: id,
          version: 1,
          role: id === "shuttle" ? "ride" : id,
        };
      return Response.json(doc, { headers: response.headers });
    }
    if (id && url.pathname.includes("/bridge/")) {
      response.headers.set(
        "Content-Security-Policy",
        "default-src 'self'; frame-ancestors 'self' " + coordinators.join(" "),
      );
    }
    return response;
  },
};
