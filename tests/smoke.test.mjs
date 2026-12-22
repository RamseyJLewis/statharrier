import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
const source=html.match(/<script>([\s\S]*?)<\/script>/)[1];
function harness(){
 const nodes=new Map(),alerts=[];
 const node=id=>{if(!nodes.has(id))nodes.set(id,{value:'',style:{},handlers:{},textContent:'',innerHTML:'',hidden:false,classList:{add(){},remove(){}},setAttribute(){},addEventListener(k,f){this.handlers[k]=f},querySelectorAll(){return[]},focus(){}});return nodes.get(id)};
 const doc={getElementById:node};const cx=vm.createContext({document:doc,alert:x=>alerts.push(x),window:{print(){}}});vm.runInContext(source,cx);
 const set=values=>{for(const [id,value] of Object.entries(values))node(id).value=String(value)};
 return {cx,node,alerts,set,click:id=>node(id).handlers.click(),results:()=>vm.runInContext('JSON.stringify(results)',cx)};
}
test('valid whole counts render the name as escaped text',()=>{const h=harness();h.set({testName:'<img src=x onerror=alert(1)>',aSize:1000,aOrders:100,bSize:1000,bOrders:130});h.click('addBtn');let r=JSON.parse(h.results());assert.equal(r.length,1);assert.equal(r[0].aCR,.1);assert.equal(r[0].bCR,.13);assert.match(h.node('bodyRows').innerHTML,/&lt;img/);assert.doesNotMatch(h.node('bodyRows').innerHTML,/<img/);});
test('impossible, fractional, negative, sparse and zero-variance counts refuse',()=>{for(const [aSize,aOrders,bSize,bOrders] of [[100,101,100,10],[100.5,10,100,10],[100,-1,100,10],[100,0,100,10],[100,0,100,0]]){const h=harness();h.set({aSize,aOrders,bSize,bOrders});h.click('addBtn');assert.equal(JSON.parse(h.results()).length,0);assert.equal(h.alerts.length,1);}});
test('planner validates domain and clears stale results',()=>{const h=harness();h.set({fySize:120000,fyOrders:12000,split:50,alpha:.05,hypCR:.12,maxMonths:12});vm.runInContext('recalcPlanner()',h.cx);assert.match(h.node('plannerRows').innerHTML,/<tr/);assert.equal(h.node('plannerError').hidden,true);h.set({hypCR:1.1});vm.runInContext('recalcPlanner()',h.cx);assert.equal(h.node('plannerRows').innerHTML,'');assert.equal(h.node('plannerError').hidden,false);});
test('branding and exploratory planning disclosure remain present',()=>{assert.match(html,/StatsHarrier \| Harrier CX/);assert.match(html,/not a power calculation or a stopping rule/);assert.match(html,/--surface-0: #060d1f/);});