import { claude, model } from "./claude.js";
import files from "../dist/live-assets.json" with { type: "json" };
import {
  peer,
  coordinator,
  peerDocs,
  specialist,
  rules,
  routing,
  peerAgent,
} from "./network.js";
import { journey, facilities } from "./transit.js";
const description =
  "Check MBTA subway connections, timetables, train predictions, accessible boarding and current station disruptions in Greater Boston.";
const sample_queries = [
  "Which direct trains are predicted from Park Street to South Station?",
  "Are there current elevator alerts at Park Street?",
  "Which accessible transfers can I take from Harvard to Airport?",
];
const router = "https://api.anthropic.com/v1";
const name = "rightdoor",
  front_man = "rightdoor_guide";
const docs = {
  "agent-manifest.json": {
    brand: "RightDoor",
    networks: [
      {
        name,
        front_man,
        description,
        sample_queries,
        hocon: "./rightdoor.network.json",
      },
    ],
    llm_router: {
      base_url: "/model",
      byok_router: router,
      publisher_funded: true,
      mock: false,
    },
    allowed_peers: [peer],
    peer_policy: { mode: "closed" },
    actions: {
      version: 1,
      module: "./site-actions.js",
      bridge: "./bridge/action-bridge.html",
      agentTools: ["read_journey"],
    },
    deployment: {
      mode: "static",
      direct_byok: true,
      self_contained_runtime: true,
    },
  },
  "bridge/agent-manifest.json": {
    networks: [{ name }],
    actions: { version: 1, module: "../bridge-actions.js" },
  },
  "links.json": { version: 1, networks: { rightdoor: {} } },
  "rightdoor.network.json": {
    metadata: { description, sample_queries },
    llm_config: { model_name: model },
    max_steps: 6,
    tools: [
      {
        name: front_man,
        function: {
          description,
          parameters: {
            type: "object",
            properties: { request: { type: "string" } },
            required: ["request"],
          },
        },
        instructions:
          "You are the RightDoor Boston transit guide. Delegate accessibility questions to access_advisor. Use stepfree only when explicitly requested. If declined, respect the decision. For other trips call website_read_journey. Use exact station names and leave unnamed fields unset. Summarize only current results. Times are Eastern. " +
          rules +
          routing,
        tools: [specialist.name, peer + "/stepfree"],
      },
      specialist,
    ],
  },
};
export default {
  async fetch(req, env) {
    const u = new URL(req.url),
      key = u.pathname.slice(1) || "index.html";
    const remote = u.origin === peer;
    if (!remote && key === "model/chat/completions")
      return claude(req, env, [
        ...docs["rightdoor.network.json"].tools,
        peerAgent,
      ]);
    if (!["GET", "HEAD"].includes(req.method))
      return new Response(null, { status: 405 });
    if (key === "api/journey" || (remote && key === "api/facilities")) {
      const result = await (remote ? facilities(u) : journey(u));
      result.headers.set("Access-Control-Allow-Origin", "*");
      return result;
    }
    if (
      ["network.html", "operator.html", "ride/", "venue/", "desk/"].includes(
        key,
      )
    )
      return Response.redirect(u.origin + "/", 302);
    const headers = {
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
      "Content-Security-Policy":
        "default-src 'self'; font-src 'self' data:; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self' https:; img-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",
    };
    if (remote) {
      if (Object.hasOwn(peerDocs, key))
        return Response.json(peerDocs[key], { headers });
      if (key === "index.html" || key === "stepfree")
        return Response.redirect(peer + "/agent-manifest.json", 302);
      if (
        !key.startsWith("runtime/") &&
        ![
          "bridge/action-bridge.html",
          "facility-actions.js",
          "stations.js",
        ].includes(key)
      )
        return new Response("Not found", { status: 404 });
      headers["Content-Security-Policy"] =
        "default-src 'self'; frame-ancestors " + coordinator;
    } else {
      headers["Content-Security-Policy"] += "; frame-src 'self' " + peer;
      if (key === "facility-actions.js")
        return new Response("Not found", { status: 404 });
      // Other agentic sites load only this page, in a hidden frame. It offers one
      // public read and holds no visitor data, so any site may frame it.
      if (key === "bridge/action-bridge.html")
        headers["Content-Security-Policy"] =
          "default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors *";
    }
    if (key === "agent-manifest.json") {
      const doc = docs[key];
      return Response.json(
        {
          ...doc,
          llm_router: { ...doc.llm_router, base_url: u.origin + "/model" },
        },
        { headers },
      );
    }
    if (Object.hasOwn(docs, key)) return Response.json(docs[key], { headers });
    if (!Object.hasOwn(files, key))
      return new Response("Not found", { status: 404 });
    const type =
      {
        html: "text/html",
        js: "text/javascript",
        mjs: "text/javascript",
        svg: "image/svg+xml",
        css: "text/css",
        json: "application/json",
      }[key.split(".").pop()] || "text/plain";
    headers["Content-Type"] = type + "; charset=utf-8";
    const asset = files[key];
    const body = Array.isArray(asset)
      ? new Response(
          Uint8Array.from(atob(asset[0]), (c) => c.charCodeAt(0)),
        ).body.pipeThrough(new DecompressionStream("gzip"))
      : asset;
    return new Response(req.method === "HEAD" ? null : body, { headers });
  },
};
