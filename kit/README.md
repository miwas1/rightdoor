# RightDoor Handoff Kit

A zero-dependency ES module for comparing one arrival against one venue entrance. Copy index.js, or install the local package with npm install ./kit. Import assess from the module and call it once per candidate.

```js
import { assess } from 'rightdoor-handoff-kit'
const result=assess({
 door:{name:'West',loading:true,stepFree:true,clearance:260},
 ride:{height:245,arrival:1135},
 desk:{staff:true,start:1080,end:1150},
 needs:{by:1140,stepFree:true,assist:true}
})
console.log(result.status,result.checks)
```

Validate external objects against schema.json first. Times are integer minutes on one local day. Dimensions are centimetres including any safety margin the operator requires. Null indicates unavailable evidence. A known conflict takes precedence over unknown. A compatible result covers only the listed constraints. Verify freshness, route connectivity, time zone, provenance, consent and writes in the host application. Never rely on this demo for travel.

Apache-2.0. See LICENSE.

## Version 1 exchanges

Run npm pack in kit and install the tarball locally. Import validate, inspect, solve, negotiate, commit and affected from rightdoor-handoff-kit. See fixtures.json, contract.schema.json and example.js. Run node example.js inside kit to check the sample provider. The legacy single-file assess function remains available in index.js.

For an independent deployment, copy workers and the Worker build from the repository. Bind ROLE and DB, apply workers/001.sql and expose the role's manifest and action bridge. Use HTTPS and allow only the coordinator origins. Register the approved issuer and host in kit/providers.js and the coordinator manifest and frame policy. Only the registered shuttle can be enabled in the public wizard. The operator must review new destinations first. Use the same JSON API as workers/exchange.js. The room is a private, expiring capability. Never forward it to an inference provider. The SDK's inspect checks the RightDoor profile, not full organizer compliance.
