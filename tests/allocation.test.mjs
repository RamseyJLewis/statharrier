import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {checkAllocation,compareProportions,resultsCsv} from '../stats-core.mjs';
const refs=JSON.parse(readFileSync(new URL('./fixtures/scipy-reference.json',import.meta.url),'utf8'));
const close=(a,b,rel=3e-6,abs=1e-12)=>assert.ok(Math.abs(a-b)<=Math.max(abs,Math.abs(b)*rel),a+' vs '+b);
test('Pearson allocation diagnostics match independent SciPy chisquare fixtures',()=>{
 for(const f of refs.allocations){
  const r=checkAllocation(f.input);assert.equal(r.status,f.status);close(r.expectedA,f.expectedA);close(r.expectedB,f.expectedB);
  if(f.p===null){assert.equal(r.p,null);assert.equal(r.chiSquare,null);}else{close(r.chiSquare,f.chiSquare);close(r.p,f.p,3e-6,1e-300);assert.equal(r.pUnderflow,r.p===0);}
 }
});
test('allocation is optional, rejects unsupported shares and is independent of conversion inference',()=>{
 const input={aSize:600,aOrders:60,bSize:400,bOrders:60};
 const off=compareProportions(input),on=compareProportions({...input,variantShare:.5});
 assert.equal(off.allocation.status,'not-checked');assert.equal(off.allocation.p,null);assert.equal(on.allocation.status,'mismatch');
 assert.equal(on.p,off.p);assert.equal(on.sig,off.sig);assert.deepEqual(on.ci,off.ci);
 for(const share of [0,.01,.96,NaN,'0.5'])assert.throws(()=>checkAllocation({aSize:600,bSize:400,variantShare:share}));
 const csv=resultsCsv([{...on,name:'synthetic'}]);assert.match(csv,/plannedVariantShare,observedVariantShare,srmP,srmPUnderflow,srmStatus,srmAlpha,srmMethod/);assert.match(csv,/"mismatch","0.01","pearson-srm-1df-v1"/);
});
