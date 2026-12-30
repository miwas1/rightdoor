export const urlFor=id=>'https://rightdoor-'+id+'.grimp.workers.dev'
export const coordinators=['https://rightdoor.grimp.workers.dev',urlFor('stage')]
export const roles=['ride','venue','desk','shuttle']
export async function contact(id,room,domain,op,data={}){
 if(!roles.includes(id))throw Error('Unregistered origin')
 const res=await fetch(urlFor(id)+'/exchange',{method:'POST',redirect:'error',credentials:'omit',signal:AbortSignal.timeout(10000),headers:{'Content-Type':'application/json','X-Room':room},body:JSON.stringify({domain,op,...data})})
 if(!res.ok)throw Error('Provider unavailable '+id+' '+res.status+' '+op)
 const raw=await res.text();if(!raw.startsWith("{"))throw Error(id+" "+op+" "+raw.slice(0,120));return JSON.parse(raw)
}
