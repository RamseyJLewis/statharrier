import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {compareProportions,approximatePower,planSample,PLAN_METHOD,PLAN_MIN_EXPECTED_CELL} from '../stats-core.mjs';
const refs=JSON.parse(readFileSync(new URL('./fixtures/numerical-acceptance.json',import.meta.url),'utf8'));
const close=(got,want,{relative=3e-6,absolute=1e-10}={})=>assert.ok(Math.abs(got-want)<=Math.max(absolute,Math.abs(want)*relative),`${got} vs ${want}`);
test('108 independent SciPy comparisons across sparse, extreme, unequal and directional cases',()=>{
  assert.equal(refs.comparisons.length,108);
  for(const example of refs.comparisons){
    const got=compareProportions(example.input);
    if(example.p===null){assert.equal(got.p,null);assert.equal(got.z,null);assert.equal(got.sig,null);}
    else {close(got.z,example.z,{absolute:1e-7});close(got.p,example.p,{absolute:1e-300});}
    got.ci.forEach((v,i)=>close(v,example.ci[i],{absolute:1e-9}));
  }
});
test('45 independent numerical power approximations cover null and opposite-direction alternatives',()=>{
  assert.equal(refs.powers.length,45);
  for(const example of refs.powers)close(approximatePower(example.input),example.value,{absolute:1e-300});
});
test('planning revision uses 20 expected cells and independently computed integer reference plans',()=>{
  assert.equal(PLAN_MIN_EXPECTED_CELL,20);
  assert.match(PLAN_METHOD,/-v2$/);
  const old=refs.discreteExamples.filter(x=>x.planningMinimum===5);
  const current=refs.discreteExamples.filter(x=>x.planningMinimum===20);
  assert.equal(current.length,5);
  for(const [i,example] of current.entries()){
    const plan=planSample(example.input);
    assert.equal(plan.aSize,example.aSize);assert.equal(plan.bSize,example.bSize);
    assert.ok(plan.minimumExpectedCells>=20);
    close(plan.achievedPower,example.approximatePower);
    // Offline finite-sample numerical reference, NOT a proof for other inputs.
    assert.ok(example.descriptiveOnlyProbability<old[i].descriptiveOnlyProbability);
    assert.ok(example.enumeratedRejectionProbability>=example.input.power);
  }
  assert.ok(old.some(x=>x.enumeratedRejectionProbability<.5));
});
