import test from 'node:test'
import assert from 'node:assert/strict'
import {negotiate} from '../kit/negotiate.js'
import {terms} from '../workers/offers.js'
export function simulate(domain,down,policy,extra=false,budget=1000){
 return negotiate(['venue','desk','ride',...(extra?['shuttle']:[])],async(id,op,data)=>{
 assert.deepEqual(Object.keys(data).sort(),['correlationId','coverage','round'])
 return terms(id,{revision:0,down:id===down},domain,data.correlationId,data.round,data.coverage)
 },{budget,policy,by:new Date(Date.now()+86400000).toISOString().slice(0,10)+'T19:10:00Z'})
}
test('private ceiling and two rounds',async()=>{
const out=await simulate('arrival')
assert.equal(out.trace.length,2)
assert.equal(out.plans[0].items[1].resource,'Extension')
assert.ok(out.plans.some(p=>p.cost===800))
assert.equal((await simulate('arrival','desk')).plans.length,0)
assert.equal((await simulate('arrival','venue')).plans[0].point,'Garden')
assert.equal((await simulate('arrival','venue',undefined,false,200)).plans.length,0)
})
test('fourth registered partner offers an earlier $3 ride',async()=>{
const out=await simulate('arrival',null,undefined,true)
assert.ok(out.plans.some(p=>p.cost===300&&p.items[0].issuer==='shuttle'))
})
