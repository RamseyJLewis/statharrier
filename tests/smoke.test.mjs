import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import * as core from '../stats-core.mjs';
import * as finiteSample from '../finite-sample.mjs';
import * as report from '../report.mjs';
import * as examples from '../examples.mjs';
import * as planLink from '../plan-link.mjs';
import * as scale from '../scale.mjs';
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
 const nodes=new Map(),leave=new Set();let focused=null;
 const node=id=>{if(!nodes.has(id))nodes.set(id,{value:'',style:{},handlers:{},textContent:'',innerHTML:'',hidden:false,classList:{toggle(){}},setAttribute(k,v){this.attributes[k]=v},getAttribute(k){return this.attributes[k]??null},removeAttribute(k){delete this.attributes[k]},attributes:{},focus(){focused=id},addEventListener(k,f){this.handlers[k]=f},querySelectorAll(){return[]},replaceChildren(){},append(){}});return nodes.get(id)};
 const doc={getElementById:node,createElement:()=>({append(){},click(){},textContent:''})},cx=vm.createContext({document:doc,...core,...finiteSample,...report,...planLink,...scale,...examples,window:{print(){}},Blob,URL:{createObjectURL:()=>'blob:x',revokeObjectURL(){}},setTimeout:()=>0,addEventListener:(k,f)=>k==='beforeunload'&&leave.add(f),removeEventListener:(k,f)=>leave.delete(f)});vm.runInContext(source,cx);
 const set=values=>{for(const [id,value] of Object.entries(values))node(id).value=String(value)};
 const submit=id=>node(id).handlers.submit({preventDefault(){}});
 return {node,set,submit,focused:()=>focused,asksBeforeLeaving:()=>{let asked=false;for(const f of leave)f({preventDefault(){asked=true}});return asked;},runExample:()=>vm.runInContext('runExample(EXAMPLES[0])',cx),results:()=>JSON.parse(vm.runInContext('JSON.stringify(results)',cx))};
}
test('leaving asks first only while a real result has not been exported',()=>{
 const h=harness(),add=()=>{h.set({aSize:1000,aOrders:100,bSize:1000,bOrders:130,comparisonAlpha:.05,comparisonAlternative:'two-sided'});h.submit('comparison');};
 assert.equal(h.asksBeforeLeaving(),false);h.set({aSize:5});h.node('comparison').handlers.input();assert.equal(h.asksBeforeLeaving(),false,'typed entries come back with the browser');
 h.runExample();assert.equal(h.results().length,1);assert.equal(h.asksBeforeLeaving(),false,'an example is not work');
 for(const id of ['exportJson','exportReport','exportCsv']){add();assert.equal(h.asksBeforeLeaving(),true,id);h.node(id).handlers.click();assert.equal(h.asksBeforeLeaving(),false,id);}
 add();assert.equal(h.asksBeforeLeaving(),true,'a result added after an export');
});
test('leaving asks first while a calculated plan has not been exported, or a plan is linked',async()=>{
 const inputs={baseline:10,target:12,split:50,traffic:1000,alpha:.05,power:80,planAlternative:'two-sided'};
 const h=harness(),asks=(expected,why)=>assert.equal(h.asksBeforeLeaving(),expected,why),calculate=(changes={})=>{h.set({...inputs,...changes});h.submit('planner');},press=id=>h.node(id).handlers.click();
 const open=async text=>{h.node('planFile').files=[{size:text.length,text:async()=>text}];await h.node('planFile').handlers.change();};
 const file=changes=>JSON.stringify({schema:'harrier-stats-plan/3',...core.planSample({aRate:.1,bRate:.12,variantShare:.5,dailyTraffic:1000,alpha:.05,power:.8,alternative:'two-sided',...changes})});
 press('exportPlan');press('usePlan');asks(false,'nothing calculated');
 calculate();asks(true,'calculated');press('exportPlan');asks(false,'exported');
 calculate({target:13});asks(true,'replaced after an export');h.node('planner').handlers.input();asks(false,'edited inputs come back with the browser');
 calculate({target:101});asks(false,'no plan from invalid inputs');
 // A linked plan checks later results. A file on disk doesn't bring that link back by itself.
 calculate();press('usePlan');asks(true,'linked');press('exportPlan');asks(true,'linked and exported');h.node('planner').handlers.input();asks(true,'still linked after an edit in the planner');
 press('clearPlan');asks(false,'removed');
 calculate();press('usePlan');press('clearPlan');asks(true,'removed, but the calculated plan was never exported');h.node('planner').handlers.input();asks(false,'and then edited');
 await open('{}');asks(false,'a file that is not a plan');await open(file());asks(true,'opened from a file');
 await open('{}');asks(true,'a bad file leaves the linked plan');await open(file({bRate:.13}));asks(true,'replaced by another file');press('clearPlan');asks(false,'opened plan removed');
 // Results and plans count separately.
 await open(file());h.set({aSize:1000,aOrders:100,bSize:1000,bOrders:130});h.submit('comparison');assert.equal(h.results().length,1);press('exportJson');asks(true,'results exported, plan still linked');press('clearPlan');asks(false,'both safe');
 h.runExample();asks(false,'an example is not work');
});
test('comparison form renders escaped names and retains prior result on invalid input',()=>{
 const h=harness();h.set({testName:'<img src=x onerror=alert(1)>',aSize:1000,aOrders:100,bSize:1000,bOrders:130,comparisonAlpha:.05,comparisonAlternative:'two-sided'});h.submit('comparison');
 assert.equal(h.results().length,1);assert.match(h.node('bodyRows').innerHTML,/&lt;img/);assert.doesNotMatch(h.node('bodyRows').innerHTML,/<img/);h.set({aSize:''});h.submit('comparison');assert.equal(h.results().length,1);assert.match(h.node('compareStatus').textContent,/required/);
});
test('planner form recalculates and invalidates stale results when edited',()=>{
 const h=harness();h.set({baseline:10,target:12,split:50,traffic:1000,alpha:.05,power:80,planAlternative:'two-sided'});h.submit('planner');assert.equal(h.node('planResult').hidden,false);
 h.node('planner').handlers.input();assert.equal(h.node('planResult').hidden,true);h.set({target:101});h.submit('planner');assert.equal(h.node('planResult').hidden,true);assert.match(h.node('plannerError').textContent,/rates/i);
});
test('interface retains brand, fixed horizon and explicit limitations',()=>{assert.match(html,/StatHarrier \| Harrier CX/);assert.match(html,/not a stopping rule/);assert.match(html,/Sparse observed or null-expected/);assert.match(html,/connect-src 'none'/);assert.match(html,/type="module" src=".\/app.mjs"/);});

test('an invalid field is marked, described and focused, then cleared on the next valid submit',()=>{
 const h=harness();h.set({aSize:100,aOrders:101,bSize:100,bOrders:10,comparisonAlpha:.05,comparisonAlternative:'two-sided'});h.submit('comparison');
 assert.equal(h.results().length,0);assert.match(h.node('compareStatus').textContent,/Control converters must be a whole number from 0 to 100/);
 assert.equal(h.focused(),'aOrders');assert.equal(h.node('aOrders').attributes['aria-invalid'],'true');assert.equal(h.node('aOrders').attributes['aria-describedby'],'compareStatus');
 h.set({aOrders:20});h.submit('comparison');assert.equal(h.results().length,1);assert.deepEqual(h.node('aOrders').attributes,{});
});
test('existing help text stays linked when a field error is added and removed',()=>{
 const h=harness();h.node('bSize').setAttribute('aria-describedby','help');h.set({aSize:100,aOrders:10,bSize:'',bOrders:10,comparisonAlpha:.05,comparisonAlternative:'two-sided'});h.submit('comparison');
 assert.equal(h.node('bSize').attributes['aria-describedby'],'help compareStatus');h.set({bSize:100});h.submit('comparison');assert.equal(h.node('bSize').attributes['aria-describedby'],'help');
});
test('the planner does not announce a change before there is a plan to change',()=>{
 const h=harness();h.node('planner').handlers.input();assert.equal(h.node('plannerError').textContent,'');
});
