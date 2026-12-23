import {compareProportions,planSample,resultsCsv} from './stats-core.mjs';
import {checkPlan} from './finite-sample.mjs';
const $=id=>document.getElementById(id);
const results=[];let plan=null;let nextId=1;
const pct=v=>v==null?'Undefined':(100*v).toFixed(2)+'%';
const pp=v=>(100*v).toFixed(2)+' pp';
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const read=id=>{const raw=$(id).value;if(raw.trim()==='')throw Error('Complete all required inputs.');return Number(raw);};
const formatP=r=>r.p==null?'Not estimated':r.pUnderflow?'Below numerical range':r.p<.0001?r.p.toExponential(2):r.p.toFixed(4);
const allocationText=a=>{
 const observed='B observed: '+pct(a.observedVariantShare);
 if(a.status==='not-checked')return 'Allocation not checked · '+observed;
 const split='B plan: '+pct(a.variantShare)+' · '+observed;
 if(a.status==='insufficient-expected-counts')return 'Allocation check unavailable (expected count below 5) · '+split;
 return (a.status==='mismatch'?'Allocation mismatch — review first':'No allocation mismatch detected')+' · '+split+' · SRM p: '+formatP(a)+' (α '+a.alpha+')';
};
const direction={ 'two-sided':'Two-sided',greater:'B > A',less:'B < A' };
function renderResults(){
 $('resultsWrap').hidden=!results.length;$('emptyHint').hidden=!!results.length;
 $('bodyRows').innerHTML=results.map(r=>'<tr><td class="name">'+esc(r.name)+'<div class="hint">'+r.aOrders.toLocaleString()+'/'+r.aSize.toLocaleString()+' vs '+r.bOrders.toLocaleString()+'/'+r.bSize.toLocaleString()+'</div></td><td>'+pct(r.aCR)+' / '+pct(r.bCR)+'</td><td>'+pp(r.lift)+'</td><td>'+pct(r.relativeLift)+'</td><td>'+Math.round((1-r.alpha)*10000)/100+'%: ['+pp(r.ci[0])+', '+pp(r.ci[1])+']</td><td>'+formatP(r)+'</td><td>'+(r.sig===null?'Descriptive only — sparse cells':r.sig?(r.allocation.status==='mismatch'?'Conditional: reject equality':'Reject equality'):(r.allocation.status==='mismatch'?'Conditional: do not reject equality':'Do not reject equality'))+'<div class="hint">'+esc(direction[r.alternative])+' · α '+r.alpha+(r.z==null?'':' · z '+r.z.toFixed(3))+'</div><div class="hint allocation-note '+(r.allocation.status==='mismatch'?'allocation-warning':'')+'">'+esc(allocationText(r.allocation))+'</div></td><td class="no-print"><button class="remove-btn" data-id="'+r.id+'">Remove</button></td></tr>').join('');
 $('bodyRows').querySelectorAll('button[data-id]').forEach(btn=>btn.addEventListener('click',()=>{const idx=results.findIndex(r=>r.id===Number(btn.dataset.id));if(idx>=0){results.splice(idx,1);renderResults();$('compareStatus').textContent='Result removed.';}}));
}
$('comparison').addEventListener('submit',e=>{e.preventDefault();try{
 const name=$('testName').value.trim().slice(0,120)||'Experiment '+nextId;
 const r=compareProportions({aSize:read('aSize'),aOrders:read('aOrders'),bSize:read('bSize'),bOrders:read('bOrders'),alpha:read('comparisonAlpha'),alternative:$('comparisonAlternative').value,variantShare:$('comparisonSplit').value.trim()===''?null:read('comparisonSplit')/100});
 if(results.length>=100)throw Error('Maximum 100 results per session.');
 results.push({id:nextId++,name,...r});renderResults();
 $('compareStatus').textContent=r.allocation.status==='mismatch'?'Allocation mismatch — investigate before interpreting this result. '+(r.reason||''):r.reason||'Result added. Review the interval, assumptions and test decision.';
 }catch(err){$('compareStatus').textContent=err.message;}});
function describePlanCheck(p){
 const c=p.finiteSample,parts=[];
 if(c.status==='enumerated'){
  parts.push('The enumerated figures count every likely outcome of two independent binomial samples of these sizes and apply this tool\'s own test. They are a numerical sum under that model, not an exact test and not a statement about your real experiment.');
  parts.push('With no real difference (both arms at '+pct(p.aRate)+'), the test would still reject equality '+pct(c.falsePositiveRate)+' of the time, against a nominal α of '+pct(p.alpha)+'.');
  if(c.power<p.power)parts.push('Enumerated power is below your '+pct(p.power)+' target. Consider a slightly larger sample.');
  if(c.descriptiveOnly>=.0001)parts.push('There is a '+pct(c.descriptiveOnly)+' chance the results are too sparse to test.');
 }else parts.push('This plan is too large to enumerate in the browser, so only the normal approximation is shown.');
 if(p.sizeDrivenBy==='minimum-cells')parts.push('The sample size here is set by the 20-observation minimum per outcome, not by the power target, so it may be larger than you need.');
 return parts.join(' ');
}
function invalidatePlan(){plan=null;$('planResult').hidden=true;$('plannerError').textContent='Inputs changed; calculate again.';}
$('planner').addEventListener('input',invalidatePlan);
$('planner').addEventListener('change',invalidatePlan);
$('planner').addEventListener('submit',e=>{e.preventDefault();invalidatePlan();try{
 plan=planSample({aRate:read('baseline')/100,bRate:read('target')/100,variantShare:read('split')/100,dailyTraffic:read('traffic'),alpha:read('alpha'),power:read('power')/100,alternative:$('planAlternative').value});
 plan.finiteSample=checkPlan(plan);
 $('planMetrics').replaceChildren();
 for(const [label,value] of [['Total participants',plan.total.toLocaleString()],['Control',plan.aSize.toLocaleString()],['Variant',plan.bSize.toLocaleString()],['Estimated days',plan.durationDays.toLocaleString()],['Approximate power',pct(plan.achievedPower)],['Enumerated power',plan.finiteSample.power===null?'Not computed':pct(plan.finiteSample.power)],['Enumerated false-positive rate',plan.finiteSample.falsePositiveRate===null?'Not computed':pct(plan.finiteSample.falsePositiveRate)],['Relative MDE',pct(plan.relativeEffect)]]){
  const dl=document.createElement('dl'),dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=label;dd.textContent=value;dl.append(dt,dd);$('planMetrics').append(dl);
 }
 $('planExplanation').textContent=pct(plan.aRate)+' → '+pct(plan.bRate)+' ('+pp(plan.absoluteEffect)+'); '+pct(plan.variantShare)+' to variant, '+plan.dailyTraffic.toLocaleString()+' eligible/day, α '+plan.alpha+', target power '+pct(plan.power)+', '+direction[plan.alternative]+'. Approximate fixed-horizon design (minimum modeled cell '+plan.minimumExpectedCells.toFixed(1)+'); actual power may differ. This is not a stopping rule.';
 $('planCheck').textContent=describePlanCheck(plan);
 $('plannerError').textContent='';$('planResult').hidden=false;
 }catch(err){$('plannerError').textContent=err.message;}});
function save(name,content,mime){const url=URL.createObjectURL(new Blob([content],{type:mime})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
$('exportJson').addEventListener('click',()=>save('statharrier-results.json',JSON.stringify({schema:'harrier-stats-results/3',assumption:'fixed-horizon-independent-binary',results},null,2),'application/json'));
$('exportCsv').addEventListener('click',()=>save('statharrier-results.csv',resultsCsv(results),'text/csv;charset=utf-8'));
$('exportPlan').addEventListener('click',()=>{if(plan)save('statharrier-plan.json',JSON.stringify({schema:'harrier-stats-plan/2',...plan},null,2),'application/json');});
function show(planner){$('plannerSection').hidden=!planner;$('quickSection').hidden=planner;for(const [id,active] of [['tabQuick',!planner],['tabPlanner',planner]]){$(id).setAttribute('aria-pressed',String(active));$(id).classList.toggle('active',active);}}
$('tabQuick').addEventListener('click',()=>show(false));$('tabPlanner').addEventListener('click',()=>show(true));$('printBtn').addEventListener('click',()=>window.print());
