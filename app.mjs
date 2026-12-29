import {compareProportions,planSample,resultsCsv,smallestDetectableChange} from './stats-core.mjs';
import {checkPlan} from './finite-sample.mjs';
import {EXAMPLES,EXAMPLE_SETTINGS,exportRows} from './examples.mjs';
import {MAX_PLAN_FILE_BYTES,checkAgainstPlan,percentText,readPlanFile} from './plan-link.mjs';
import {DIRECTION,TOOL_VERSION,allocationText,confidence,decision,formatP,interpret,nextStep,pct,planAnswer,planTime,pp,ratePair,resultsDocument,resultsMarkdown,severalTests,verdict} from './report.mjs';
import {canDraw,scale} from './scale.mjs';
const $=id=>document.getElementById(id);
const results=[];let plan=null;let linkedPlan=null;let nextId=1;
// Work lives only on this page, so the browser asks before leaving loses a result or a calculated plan that was never exported,
// or a linked plan: without it, later results would go unchecked. Examples don't count. A browser may still skip the question.
const exported=new Set(),askFirst=e=>e.preventDefault();
function guardWork(){(linkedPlan||plan&&!exported.has(plan)||results.some(r=>r.source==='user'&&!exported.has(r.id))?addEventListener:removeEventListener)('beforeunload',askFirst);}
function exportResults(name,mime,write){const chosen=exportRows(results);save(name,write(chosen),mime);for(const r of chosen.rows)exported.add(r.id);guardWork();}
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const FIELD_NAMES={aSize:'Control participants',aOrders:'Control converters',bSize:'Variant participants',bOrders:'Variant converters',comparisonAlpha:'Alpha',comparisonSplit:'Planned variant allocation',baseline:'Baseline conversion',target:'Target conversion',split:'Variant allocation',traffic:'Participants per day',alpha:'Alpha',power:'Target power'};
// An error tied to one input, so the page can mark it and move focus there.
function failField(id,message){const error=Error(FIELD_NAMES[id]+' '+message);error.field=id;throw error;}
const read=id=>{const raw=$(id).value;if(raw.trim()==='')failField(id,'is required.');return Number(raw);};
function readArm(sizeId,ordersId){
 const size=read(sizeId),orders=read(ordersId);
 if(!Number.isSafeInteger(size)||size<1||size>1e9)failField(sizeId,'must be a whole number from 1 to 1 billion.');
 if(!Number.isSafeInteger(orders)||orders<0||orders>size)failField(ordersId,'must be a whole number from 0 to '+size.toLocaleString()+', the number of participants.');
 return [size,orders];
}
function showStatus(id,text,isError=false){$(id).textContent=text;$(id).classList.toggle('error',isError);}
let invalidField=null;
function clearInvalid(){if(!invalidField)return;const {id,describedBy}=invalidField;$(id).removeAttribute('aria-invalid');if(describedBy)$(id).setAttribute('aria-describedby',describedBy);else $(id).removeAttribute('aria-describedby');invalidField=null;}
// An error message describes the last attempt. Once the entries change, or the browser reports a mistake of its own, it is out of date.
let errorStatus=null;
function clearError(){clearInvalid();if(errorStatus)showStatus(errorStatus,'');errorStatus=null;}
for(const id of ['comparison','planner']){$(id).addEventListener('input',clearError);$(id).addEventListener('invalid',clearError,true);}
function showError(statusId,error){
 errorStatus=statusId;
 showStatus(statusId,error.message,true);
 if(!error.field)return;
 const input=$(error.field),describedBy=input.getAttribute('aria-describedby');
 invalidField={id:error.field,describedBy};
 input.setAttribute('aria-invalid','true');input.setAttribute('aria-describedby',[describedBy,statusId].filter(Boolean).join(' '));input.focus();
}
const POINTER='<svg class="hx-pointer" viewBox="0 0 24 22" aria-hidden="true"><path d="M1 3 20 11 1 19Z"/></svg>';
const EXAMPLE_TAG='<span class="example-tag">Made-up example</span> ';
// The test's own vocabulary. It supports the answer and is one click away.
function technical(r){
 return [['Test decision',decision(r)],['Alternative',DIRECTION[r.alternative]],['Alpha',r.alpha],['z',r.z==null?'Not estimated':r.z.toFixed(3)],['p-value',formatP(r)],['Assignment check',allocationText(r.allocation)]].map(([label,value])=>'<dt>'+label+'</dt><dd>'+esc(value)+'</dd>').join('');
}
function renderResults(){
 guardWork();
 // Once there is a real result, examples stay on screen but leave exports and print.
 const {rows,leftOut}=exportRows(results),caution=severalTests(rows),skip=r=>leftOut&&r.source==='example'?' no-print':'',tag=r=>r.source==='example'?EXAMPLE_TAG:'';
 $('exampleNote').hidden=!leftOut;$('severalTests').hidden=!caution;$('severalTests').textContent=caution;
 $('resultsWrap').hidden=!results.length;$('emptyHint').hidden=!!results.length;showExamples();
 $('bodyRows').innerHTML=results.map(r=>'<tr role="row" class="'+skip(r)+'"><td role="cell" class="name">'+tag(r)+esc(r.name)+'<div class="hx-note">'+r.aOrders.toLocaleString()+'/'+r.aSize.toLocaleString()+' vs '+r.bOrders.toLocaleString()+'/'+r.bSize.toLocaleString()+'</div></td><td role="cell" data-label="A / B rate">'+ratePair(r).join(' / ')+'</td><td role="cell" data-label="Absolute lift">'+pp(r.lift)+'</td><td role="cell" data-label="Relative lift">'+pct(r.relativeLift)+'</td><td role="cell" data-label="Two-sided CI">'+confidence(r.alpha)+': ['+pp(r.ci[0])+', '+pp(r.ci[1])+']</td><td role="cell" data-label="p-value">'+formatP(r)+'</td><td role="cell" class="no-print"><button class="hx-text-btn" type="button" data-id="'+r.id+'" aria-label="Remove '+esc(r.name)+'">Remove</button></td></tr>').join('');
 $('readings').innerHTML=results.map(r=>'<li class="hx-reading hx-sheet'+skip(r)+'"><header><span>'+esc(r.name)+'</span>'+tag(r)+'</header><div class="hx-answer">'+POINTER+'<h3>'+esc(verdict(r))+'</h3></div><div class="hx-part"><h4>Evidence</h4><div>'+(canDraw(r)?scale(r):'')+'<p>'+esc(interpret(r).join(' '))+'</p></div></div><div class="hx-part"><h4>Next step</h4><div><p>'+esc(nextStep(r))+'</p></div></div><details class="technical"><summary>Technical details</summary><dl class="hx-facts">'+technical(r)+'</dl></details></li>').join('');
 $('bodyRows').querySelectorAll('button[data-id]').forEach(btn=>btn.addEventListener('click',()=>{const idx=results.findIndex(r=>r.id===Number(btn.dataset.id));if(idx>=0){results.splice(idx,1);renderResults();showStatus('compareStatus','Result removed.');
 // The pressed button is gone, so keep keyboard users near where they were.
 const left=$('bodyRows').querySelectorAll('button[data-id]');(left[Math.min(idx,left.length-1)]??$('testName')).focus();}}));
}
// `source` is 'user' or 'example'. It is set here and frozen, so a name can never change it.
function addResult({name,source,...input}){
 const r=compareProportions(input);
 if(results.length>=100)throw Error('Maximum 100 results per session.');
 if(linkedPlan)r.planCheck=checkAgainstPlan(linkedPlan,r);
 results.push(Object.freeze({id:nextId++,name,source,...r}));renderResults();
 const mismatch=r.allocation.status==='mismatch',early=r.planCheck?.status==='early';
 showStatus('compareStatus',(source==='example'?'Made-up example added. ':'Result added. ')+(mismatch?'Allocation mismatch — investigate before interpreting this result. '+(r.reason||''):(early?'This is an early look: the planned total has not been reached. ':r.planCheck?.total>r.planCheck?.plannedTotal?'This test went past its plan. ':'')+(r.reason||'Review the interval, assumptions and test decision.')),mismatch||early);
}
$('comparison').addEventListener('submit',e=>{e.preventDefault();clearError();try{
 const name=$('testName').value.trim().slice(0,120)||'Experiment '+nextId;
 const [aSize,aOrders]=readArm('aSize','aOrders'),[bSize,bOrders]=readArm('bSize','bOrders');
 addResult({name,source:'user',aSize,aOrders,bSize,bOrders,alpha:read('comparisonAlpha'),alternative:$('comparisonAlternative').value,variantShare:$('comparisonSplit').value.trim()===''?null:read('comparisonSplit')/100});
 }catch(err){showError('compareStatus',err);}});
// Examples are offered while there are no results, no linked plan and no name or counts typed. They never change the form.
const ENTRY_FIELDS=['testName','aSize','aOrders','bSize','bOrders'];
function showExamples(){$('examples').hidden=results.length>0||linkedPlan!==null||ENTRY_FIELDS.some(id=>$(id).value!=='');}
function runExample({name,aSize,aOrders,bSize,bOrders}){
 clearError();addResult({name,source:'example',aSize,aOrders,bSize,bOrders,...EXAMPLE_SETTINGS});
 $('readingsTitle').focus();
}
$('exampleButtons').innerHTML=EXAMPLES.map(e=>'<button class="hx-btn" type="button" data-example="'+e.id+'">'+esc(e.label)+'</button>').join('');
$('exampleButtons').querySelectorAll('button').forEach(button=>button.addEventListener('click',()=>runExample(EXAMPLES.find(e=>e.id===button.dataset.example))));
$('comparison').addEventListener('input',showExamples);
// Results added while a plan is linked are checked against it.
function linkPlan(next){
 linkedPlan=next;guardWork();$('linkedPlan').hidden=!next;$('planFileField').hidden=!!next;showExamples();
 if(!next)return;
 $('comparisonAlpha').value=String(next.alpha);$('comparisonAlternative').value=next.alternative;$('comparisonSplit').value=percentText(next.variantShare);
 $('linkedPlanText').textContent='Checking new results against your plan: '+next.aSize.toLocaleString()+' control and '+next.bSize.toLocaleString()+' variant participants, '+pct(next.aRate)+' → '+pct(next.bRate)+', α '+next.alpha+', '+DIRECTION[next.alternative]+'. Alpha, alternative and allocation are filled in for you.';
}
$('usePlan').addEventListener('click',()=>{if(!plan)return;linkPlan(plan);show(false);$('linkedPlan').focus();});
$('clearPlan').addEventListener('click',()=>{linkPlan(null);showStatus('planFileStatus','Plan removed. Results already added keep their plan check.');$('planFile').focus();});
$('planFile').addEventListener('change',async()=>{const file=$('planFile').files[0];if(!file)return;try{
 if(file.size>MAX_PLAN_FILE_BYTES)throw Error('That file is too large to be a StatHarrier plan.');
 const text=await file.text().catch(()=>{throw Error('The browser could not read that file. Check that it is still there and that the browser is allowed to open it, then choose it again.');});
 linkPlan(readPlanFile(text));showStatus('planFileStatus','');$('linkedPlan').focus();
 }catch(err){showStatus('planFileStatus',err.message,true);}finally{$('planFile').value='';}});
const RUN_TIMES=[7,14,21,28,42,56];
function detectableByRunTime(p){
 const direction=p.absoluteEffect>0?'increase':'decrease';
 return RUN_TIMES.filter(days=>days*p.dailyTraffic<=1e9).map(days=>smallestDetectableChange({...p,direction,days}));
}
function renderDetectable(rows){
 $('detectable').hidden=!rows.length;
 $('detectableRows').innerHTML=rows.map(r=>'<tr><th scope="row">'+r.days/7+(r.days===7?' week':' weeks')+'<div class="hx-note">'+r.total.toLocaleString()+' participants</div></th><td>'+(r.bRate===null?'Too little data for this test':pct(r.bRate))+'</td><td>'+(r.bRate===null?'—':pp(r.absoluteEffect)+'<div class="hx-note">'+pct(r.relativeEffect)+' relative</div>')+'</td></tr>').join('');
}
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
function invalidatePlan(){const had=plan!==null;plan=null;guardWork();$('planResult').hidden=true;$('planHint').hidden=false;if(had)showStatus('plannerError','Inputs changed; calculate again.');}
$('planner').addEventListener('input',invalidatePlan);
$('planner').addEventListener('change',invalidatePlan);
$('planner').addEventListener('submit',e=>{e.preventDefault();clearError();invalidatePlan();try{
 plan=planSample({aRate:read('baseline')/100,bRate:read('target')/100,variantShare:read('split')/100,dailyTraffic:read('traffic'),alpha:read('alpha'),power:read('power')/100,alternative:$('planAlternative').value});guardWork();
 plan.finiteSample=checkPlan(plan);plan.detectableByRunTime=detectableByRunTime(plan);
 $('planAnswer').textContent=planAnswer(plan);$('planTime').textContent=planTime(plan);
 $('planTotals').innerHTML=[['Approximate power',pct(plan.achievedPower)],['Enumerated power',plan.finiteSample.power===null?'Not computed':pct(plan.finiteSample.power)],['Enumerated false-positive rate',plan.finiteSample.falsePositiveRate===null?'Not computed':pct(plan.finiteSample.falsePositiveRate)],['Relative MDE',pct(plan.relativeEffect)]].map(([label,value])=>'<div><dt>'+label+'</dt><dd>'+esc(value)+'</dd></div>').join('');
 $('planExplanation').textContent=pct(plan.aRate)+' → '+pct(plan.bRate)+' ('+pp(plan.absoluteEffect)+'); '+pct(plan.variantShare)+' to variant, '+plan.dailyTraffic.toLocaleString()+' eligible/day, α '+plan.alpha+', target power '+pct(plan.power)+', '+DIRECTION[plan.alternative]+'. Approximate fixed-horizon design (minimum modeled cell '+plan.minimumExpectedCells.toFixed(1)+'); actual power may differ. This is not a stopping rule.';
 $('planCheck').textContent=describePlanCheck(plan);renderDetectable(plan.detectableByRunTime);
 showStatus('plannerError','');$('planResult').hidden=false;$('planHint').hidden=true;
 }catch(err){showError('plannerError',err);}});
function save(name,content,mime){const url=URL.createObjectURL(new Blob([content],{type:mime})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
const now=()=>new Date().toISOString();
$('exportJson').addEventListener('click',()=>exportResults('statharrier-results.json','application/json',chosen=>JSON.stringify(resultsDocument(chosen,now()),null,2)));
$('exportReport').addEventListener('click',()=>exportResults('statharrier-report.md','text/markdown;charset=utf-8',({rows})=>resultsMarkdown(rows,now())));
$('exportCsv').addEventListener('click',()=>exportResults('statharrier-results.csv','text/csv;charset=utf-8',({rows})=>resultsCsv(rows)));
$('exportPlan').addEventListener('click',()=>{if(!plan)return;save('statharrier-plan.json',JSON.stringify({schema:'harrier-stats-plan/3',tool:'StatHarrier',toolVersion:TOOL_VERSION,exportedAt:now(),...plan},null,2),'application/json');exported.add(plan);guardWork();});
function show(planner){$('plannerSection').hidden=!planner;$('quickSection').hidden=planner;for(const [id,active] of [['tabQuick',!planner],['tabPlanner',planner]]){$(id).setAttribute('aria-pressed',String(active));}}
$('tabQuick').addEventListener('click',()=>show(false));$('tabPlanner').addEventListener('click',()=>show(true));$('printBtn').addEventListener('click',()=>window.print());
