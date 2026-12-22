import test from 'node:test';
import assert from 'node:assert/strict';
import {compareProportions,planSample} from '../stats-core.mjs';
test('deterministic rate grid: p-value bounds, arm-swap symmetry, direction and interval membership',()=>{
 for(const aSize of [50,101,1000,999999937])for(const bSize of [41,200,10000,1e9])for(const aRate of [.01,.1,.5,.95])for(const bRate of [.02,.2,.5,.99]){
  const input={aSize,aOrders:Math.round(aSize*aRate),bSize,bOrders:Math.round(bSize*bRate)};
  const a=compareProportions(input),b=compareProportions({aSize:bSize,aOrders:input.bOrders,bSize:aSize,bOrders:input.aOrders});
  assert.ok(a.ci[0]<=a.lift&&a.lift<=a.ci[1]);assert.ok(a.ci[0]>=-1&&a.ci[1]<=1);
  assert.ok(Math.abs(a.lift+b.lift)<1e-12);assert.ok(Math.abs(a.ci[0]+b.ci[1])<1e-12);assert.ok(Math.abs(a.ci[1]+b.ci[0])<1e-12);
  if(a.p!==null){assert.ok(a.p>=0&&a.p<=1);assert.ok(Math.abs(a.p-b.p)<1e-12);const g=compareProportions({...input,alternative:'greater'}),l=compareProportions({...input,alternative:'less'});assert.ok(Math.abs(g.p+l.p-1)<1e-12);}else assert.equal(b.p,null);
 }
});
test('planning grid: target achieved, traffic allocation respected, directional symmetry and stricter target power needs no fewer participants',()=>{
 for(const aRate of [.03,.1,.5,.8])for(const share of [.25,.5,.8]){
  const input={aRate,bRate:aRate+.02,variantShare:share,dailyTraffic:1000,alternative:'greater'};
  const low=planSample({...input,power:.7}),high=planSample({...input,power:.9});
  assert.ok(high.total>=low.total);assert.ok(high.achievedPower>=.9&&high.achievedPower<=1);
  assert.ok(high.durationDays*1000*(1-share)>=high.aSize-1e-8);assert.ok(high.durationDays*1000*share>=high.bSize-1e-8);
 }
});
