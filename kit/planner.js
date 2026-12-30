import {validate} from './contracts.js'
export function access(ride,venue,desk){
return {'Step-free path':venue.stepFree,'Passenger loading':venue.loading,'Escort':desk.staff,'Vehicle clearance':Number.isFinite(ride.height)&&ride.height>0&&Number.isFinite(venue.clearance)&&ride.height<=venue.clearance}
}
export function solve(offers,{now=Date.now(),by,budget,policy=access,limit=500,preference='cost'}){
 const plans=[], rejected=[]
 const group=role=>offers.filter(x=>x.role===role).sort((a,b)=>a.messageId.localeCompare(b.messageId))
 const rides=group('ride'),venues=group('venue'),desks=group('desk')
 let examined=0,truncated=false
 outer:for(const r of rides)for(const v of venues)for(const d of desks){
 if(examined++>=limit){truncated=true;break outer}
 const items=[r,v,d]
 if(!items.every(x=>validate(x,now)&&['offer','counteroffer'].includes(x.type))){rejected.push({reason:'Invalid or expired terms'});continue}
 const cost=items.reduce((s,x)=>s+x.cents,0)
 const start=Math.max(...items.map(x=>Date.parse(x.start)))
 const checks={...policy(r.facts,v.facts,d.facts), 'Same request':items.every(x=>x.correlationId===r.correlationId),'Shared stop':items.every(x=>x.point==='any'||x.point===v.point),'Shared hours':items.every(x=>Date.parse(x.end)>=start),'On time':start<=Date.parse(by),'Within budget':Number.isSafeInteger(budget)&&cost<=budget,'Available':items.every(x=>x.facts.available===true)}
 const reason=Object.keys(checks).filter(k=>checks[k]!==true).join(', ')
 const entry={items,cost,start,checks,reason,point:v.point,id:items.map(x=>x.messageId).join('/')}
 if(reason)rejected.push(entry);else plans.push(entry)
 }
 return {plans,rejected,truncated}
}
