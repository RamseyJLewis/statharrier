import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import * as core from '../stats-core.mjs';
import * as finiteSample from '../finite-sample.mjs';
import * as report from '../report.mjs';
const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
const source=fs.readFileSync(new URL('../app.mjs',import.meta.url),'utf8').replace(/^import .*;\n/gm,'');
const refs=JSON.parse(fs.readFileSync(new URL('./fixtures/scipy-reference.json',import.meta.url),'utf8'));
function close(a,b,rel=3e-6,abs=1e-12){assert.ok(Math.abs(a-b)<=Math.max(abs,Math.abs(b)*rel),a+' vs '+b)}
test('normal survival agrees with independent SciPy references, including extreme representable tails',()=>{
 for(const {x,sf} of refs.normal)close(core.normalSF(x),sf,3e-6,1e-300);
});
test('near-zero normal tails and nearly identical proportions remain valid probabilities',()=>{
 for(const x of [1e-15,1e-12,1e-9,1e-6,.001,.009]){assert.ok(core.normalSF(x)<=.5);assert.ok(core.normalSF(-x)>=.5);close(core.normalSF(x)+core.normalSF(-x),1,0,1e-15);}
 const r=core.compareProportions({aSize:1000000000,aOrders:100000001,bSize:999999000,bOrders:99999901});
 assert.ok(r.z!==0);assert.ok(r.p>=0&&r.p<=1);assert.ok(!r.sig);
});
test('pooled z, p values and Newcombe-Wilson bounds match SciPy references',()=>{
 for(const f of refs.comparisons){const r=core.compareProportions(f.input);if(f.p===null){assert.equal(r.p,null);assert.equal(r.sig,null);}else{close(r.z,f.z);close(r.p,f.p,3e-6,1e-300);}r.ci.forEach((v,i)=>close(v,f.ci[i],3e-6));}
});
test('zero baseline, invalid counts, bounds and sparse inference handled distinctly',()=>{
 const r=core.compareProportions({aSize:100,aOrders:0,bSize:100,bOrders:10});assert.equal(r.relativeLift,null);assert.equal(r.p,null);assert.equal(r.inference,'descriptive-only');assert.ok(r.ci[0]<r.ci[1]);
 for(const a of [NaN,0,100.5,1e10])assert.throws(()=>core.compareProportions({aSize:a,aOrders:1,bSize:10,bOrders:2}));
 assert.throws(()=>core.compareProportions({aSize:10,aOrders:11,bSize:10,bOrders:2}));
 const extreme=core.compareProportions({aSize:1e9,aOrders:1000000,bSize:1e9,bOrders:2000000});assert.equal(extreme.pUnderflow,true);assert.ok(extreme.sig);
});
test('integer power plans meet independently evaluated reference approximations and duration',()=>{
 for(const f of refs.plans){const r=core.planSample(f.input);assert.equal(r.aSize,f.aSize);assert.equal(r.bSize,f.bSize);assert.equal(r.durationDays,f.days);close(r.achievedPower,f.power);assert.ok(r.achievedPower>=f.input.power);}
});
test('power planning rejects invalid rate, alpha, allocation, traffic, direction and unreasonable size',()=>{
 const p={aRate:.1,bRate:.12,dailyTraffic:1000};
 for(const changes of [{bRate:.1},{bRate:1},{alpha:0},{power:1},{variantShare:.001},{dailyTraffic:1.2},{alternative:'less'},{bRate:.10000000001}])assert.throws(()=>core.planSample({...p,...changes}));
});
test('CSV quotes untrusted text and blocks formula injection',()=>{for(const text of ['=2+2','  +1','\t@SUM(1)','-1','\r=CMD'])assert.ok(core.csvCell(text).startsWith('"\''));assert.equal(core.csvCell('a"b'),'"a""b"');assert.equal(core.csvCell(-2),'"-2"');});
function harness(){
 const nodes=new Map();
 const node=id=>{if(!nodes.has(id))nodes.set(id,{value:'',style:{},handlers:{},textContent:'',innerHTML:'',hidden:false,classList:{toggle(){}},setAttribute(){},addEventListener(k,f){this.handlers[k]=f},querySelectorAll(){return[]},replaceChildren(){},append(){}});return nodes.get(id)};
 const doc={getElementById:node,createElement:()=>({append(){},textContent:''})},cx=vm.createContext({document:doc,...core,...finiteSample,...report,window:{print(){}}});vm.runInContext(source,cx);
 const set=values=>{for(const [id,value] of Object.entries(values))node(id).value=String(value)};
 const submit=id=>node(id).handlers.submit({preventDefault(){}});
 return {node,set,submit,results:()=>JSON.parse(vm.runInContext('JSON.stringify(results)',cx))};
}
test('comparison form renders escaped names and retains prior result on invalid input',()=>{
 const h=harness();h.set({testName:'<img src=x onerror=alert(1)>',aSize:1000,aOrders:100,bSize:1000,bOrders:130,comparisonAlpha:.05,comparisonAlternative:'two-sided'});h.submit('comparison');
 assert.equal(h.results().length,1);assert.match(h.node('bodyRows').innerHTML,/&lt;img/);assert.doesNotMatch(h.node('bodyRows').innerHTML,/<img/);h.set({aSize:''});h.submit('comparison');assert.equal(h.results().length,1);assert.match(h.node('compareStatus').textContent,/required/);
});
test('planner form recalculates and invalidates stale results when edited',()=>{
 const h=harness();h.set({baseline:10,target:12,split:50,traffic:1000,alpha:.05,power:80,planAlternative:'two-sided'});h.submit('planner');assert.equal(h.node('planResult').hidden,false);
 h.node('planner').handlers.input();assert.equal(h.node('planResult').hidden,true);h.set({target:101});h.submit('planner');assert.equal(h.node('planResult').hidden,true);assert.match(h.node('plannerError').textContent,/rates/i);
});
test('interface retains brand, fixed horizon and explicit limitations',()=>{assert.match(html,/StatHarrier \| Harrier CX/);assert.match(html,/not a stopping rule/);assert.match(html,/Sparse observed or null-expected/);assert.match(html,/--surface-0: #101820/);assert.match(html,/connect-src 'none'/);assert.match(html,/type="module" src=".\/app.mjs"/);});
