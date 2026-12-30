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
