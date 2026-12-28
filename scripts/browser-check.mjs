import assert from 'node:assert/strict';
import {runBrowserChecks} from './browser-harness.mjs';
await runBrowserChecks(async b=>{
 assert.ok(await b.evaluate('return document.fonts.ready.then(()=>["400","500","600"].every(w=>document.fonts.check(w+" 16px Barlow")&&[...document.fonts].some(f=>f.family.includes("Barlow")&&f.weight===w&&f.status==="loaded")))'));
 assert.ok(await b.evaluate('return document.querySelector("link[rel=icon]")?.getAttribute("href")?.endsWith(".png") === true'));
 assert.equal(await b.hidden('#plannerSection'),true);
 // Both arms have a "Participants" and a "Converters" field, so a screen reader needs the group name to tell them apart.
 assert.deepEqual(await b.evaluate('return ["aSize","aOrders","bSize","bOrders"].map(id=>document.getElementById(document.getElementById(id).closest("[role=group]")?.getAttribute("aria-labelledby"))?.textContent)'),['Control (A)','Control (A)','Variant (B)','Variant (B)']);
 // First visit: an example gives a labelled result, moves focus to its reading and leaves the form alone.
 await b.set('#comparisonAlpha','.1');await b.click('[data-example=uneven]');assert.equal(await b.count('#bodyRows tr'),1);assert.equal(await b.active(),'readingsTitle');assert.match(await b.read('#readings'),/Made-up example.*Check assignment first/);assert.equal(await b.hidden('#examples'),true);
 assert.deepEqual(await b.evaluate('return ["#aSize","#comparisonAlpha","#comparisonSplit"].map(s=>document.querySelector(s).value)'),['','.1',''],'an example must not change the form');await b.set('#comparisonAlpha','.05');
 assert.equal(await b.hidden('#exampleNote'),true);
 // A real result beside it, named like an example: exports and print keep only the real one.
 for(const [id,v] of Object.entries({testName:'Example: my own test',aSize:1000,aOrders:100,bSize:1000,bOrders:130}))await b.set('#'+id,v);
 await b.click('#addBtn');assert.equal(await b.count('#bodyRows tr'),2);assert.equal(await b.count('#bodyRows .example-tag'),1);assert.equal(await b.hidden('#exampleNote'),false);
 const mixed=JSON.parse(await b.download('#exportJson','statharrier-results.json'));assert.equal(mixed.examplesLeftOut,1);assert.deepEqual(mixed.results.map(r=>[r.name,r.source]),[['Example: my own test','user']]);
 for(const [button,file] of [['#exportReport','statharrier-report.md'],['#exportCsv','statharrier-results.csv']]){const text=await b.download(button,file);assert.match(text,/my own test/);assert.doesNotMatch(text,/search layout/);}
 await b.cdp('Emulation.setEmulatedMedia',{media:'print'});assert.deepEqual(await b.evaluate('return [...document.querySelectorAll("#bodyRows tr,#readings li")].map(e=>getComputedStyle(e).display==="none")'),[true,false,true,false]);await b.cdp('Emulation.setEmulatedMedia',{media:''});
 await b.evaluate('document.querySelector("#resultsWrap").scrollIntoView()');await b.screenshot('example-and-real');
 await b.click('#bodyRows tr:first-child button');assert.equal(await b.hidden('#exampleNote'),true);assert.equal(await b.count('.example-tag'),0);
 assert.equal(await b.hidden('#severalTests'),true,'an example is not a second test');
 await b.click('#bodyRows button');for(const id of ['testName','aSize','aOrders','bSize','bOrders'])await b.set('#'+id,'');assert.equal(await b.hidden('#examples'),false);
 await b.set('#aSize',5);assert.equal(await b.hidden('#examples'),true,'examples must not overwrite typed numbers');await b.set('#aSize','');
 // Real keyboard moves from the first view to the second and activates it.
 await b.focus('#tabQuick');await b.keyboard('\uE004');assert.equal(await b.active(),'tabPlanner');
 await b.keyboard('\uE007');assert.equal(await b.hidden('#plannerSection'),false);
 await b.click('#planBtn');assert.equal(await b.hidden('#planResult'),false);assert.equal(await b.read('#planAnswer'),'Plan for 7,682 participants: 3,841 in control and 3,841 in variant.');
 const plan=JSON.parse(await b.download('#exportPlan','statharrier-plan.json'));
 assert.equal(plan.schema,'harrier-stats-plan/3');assert.equal(plan.detectableByRunTime.length,6);assert.equal(await b.count('#detectableRows tr'),6);assert.equal(plan.finiteSample.status,'enumerated');assert.ok(Math.abs(plan.finiteSample.power-plan.achievedPower)<.01);assert.match(await b.read('#planCheck'),/not an exact test/);assert.ok(plan.achievedPower>=.8);assert.ok(plan.durationDays>0);
 await b.set('#target',10);await b.click('#planBtn');assert.notEqual(await b.read('#plannerError'),'');await b.set('#target',11);assert.equal(await b.read('#plannerError'),'');
 await b.set('#target',13);assert.equal(await b.hidden('#planResult'),true);await b.click('#planBtn');assert.equal(await b.hidden('#planResult'),false);
 await b.screenshot('planner-desktop');await b.cdp('Emulation.setEmulatedMedia',{media:'print'});
 assert.equal(await b.evaluate('return getComputedStyle(document.querySelector("#comparison")).display'),'none');
 assert.equal(await b.evaluate('return getComputedStyle(document.querySelector("#quickSection")).display'),'none');
 await b.print('planner');await b.cdp('Emulation.setEmulatedMedia',{media:''});
 await b.click('#tabQuick');
 for(const [id,v] of Object.entries({testName:'=SYNTHETIC <img src=x>',aSize:1000,aOrders:100,bSize:1000,bOrders:130,comparisonSplit:50}))await b.set('#'+id,v);
 await b.click('#addBtn');assert.equal(await b.count('#bodyRows tr'),1);assert.equal(await b.count('#bodyRows img'),0);
 assert.match(await b.read('#bodyRows'),/3\.00 pp/);assert.match(await b.read('#readings .technical'),/No allocation mismatch detected/);
 // The answer leads. The test's own wording is in the closed technical details, not in the table.
 assert.equal(await b.read('#readings h3'),'B converted better than A. The difference is statistically significant, if the test ran as planned.');assert.equal(await b.evaluate('return document.querySelector("#readings .technical").open'),false);assert.match(await b.read('#readings .technical'),/Reject equality/);assert.doesNotMatch(await b.read('#resultsTable'),/equality/);
 assert.equal(await b.evaluate('return Boolean(document.querySelector("#readings").compareDocumentPosition(document.querySelector("#resultsTable"))&Node.DOCUMENT_POSITION_FOLLOWING)'),true);
 const results=JSON.parse(await b.download('#exportJson','statharrier-results.json'));
 assert.equal(results.schema,'harrier-stats-results/6');assert.ok(results.results[0].interpretation.length>=3);assert.equal(results.results.length,1);assert.equal(results.results[0].name,'=SYNTHETIC <img src=x>');assert.equal(results.results[0].allocation.status,'no-mismatch-detected');
 assert.equal(await b.count('#readings li'),1);assert.equal(await b.count('#readings img'),0);assert.match(await b.read('#readings'),/not the probability that B is better/);
 const markdown=await b.download('#exportReport','statharrier-report.md');assert.match(markdown,/^# StatHarrier experiment report/);assert.ok(!markdown.includes('<img'));
 const csv=await b.download('#exportCsv','statharrier-results.csv');assert.ok(csv.includes('"\'=SYNTHETIC <img src=x>"'));
 await b.set('#aOrders',2000);await b.click('#addBtn');assert.equal(await b.count('#bodyRows tr'),1);assert.match(await b.read('#compareStatus'),/Control converters must be a whole number from 0 to 1,000/);assert.equal(await b.active(),'aOrders');assert.equal(await b.evaluate('return document.querySelector("#aOrders").getAttribute("aria-invalid")'),'true');
 // An old message leaves when the entry changes, and when the browser reports the next mistake itself.
 await b.set('#aOrders',150);assert.equal(await b.read('#compareStatus'),'');assert.equal(await b.evaluate('return document.querySelector("#aOrders").hasAttribute("aria-invalid")'),false);
 await b.set('#aOrders',2000);await b.click('#addBtn');assert.match(await b.read('#compareStatus'),/must be a whole number/);
 await b.evaluate('document.querySelector("#aOrders").value="1.5"');await b.click('#addBtn');assert.equal(await b.read('#compareStatus'),'');
 await b.set('#aOrders',0);await b.set('#bSize',700);await b.click('#addBtn');assert.equal(await b.count('#bodyRows tr'),2);assert.match(await b.read('#readings li:last-child .technical'),/Descriptive only.*Allocation mismatch/s);assert.match(await b.read('#readings li:last-child h3'),/^Check how people were assigned/);assert.match(await b.read('#compareStatus'),/investigate before interpreting/);
 assert.equal(await b.evaluate('return getComputedStyle(document.querySelector("#readings .hx-reading")).backgroundColor'),'rgb(251, 252, 252)');
 await b.screenshot('comparison-desktop');await b.evaluate('document.querySelector("#resultsWrap").scrollIntoView({block:"center"})');await b.screenshot('comparison-report');await b.viewport(390,844,true);await b.layout(390);await b.screenshot('comparison-mobile');
 assert.ok(await b.evaluate('const e=document.querySelector(".tablewrap");return e.scrollWidth<=e.clientWidth+1'),'results must fit a phone without sideways scrolling');
 await b.viewport(320,640,true);await b.layout(320);await b.viewport(390,844,true);
 // With the wider text spacing some readers set, a label that wraps must not run into the next row.
 await b.viewport(320,640,true);await b.evaluate('for(const e of document.querySelectorAll("body *"))for(const [k,v] of [["line-height","1.5"],["letter-spacing",".12em"],["word-spacing",".16em"]])e.style.setProperty(k,v,"important");');await b.layout(320);
 assert.deepEqual(await b.evaluate('return [...document.querySelectorAll("#resultsTable td[data-label]")].filter(td=>parseFloat(getComputedStyle(td,"::before").height)>td.clientHeight).map(td=>td.dataset.label)'),[],'labels that overlap the next row');
 await b.evaluate('for(const e of document.querySelectorAll("[style]"))e.removeAttribute("style")');await b.viewport(390,844,true);
 await b.click('#tabPlanner');await b.layout(390);await b.click('#tabQuick');
 await b.viewport(1280,900);await b.cdp('Emulation.setEmulatedMedia',{media:'print'});
 assert.equal(await b.evaluate('return getComputedStyle(document.querySelector("#plannerSection")).display'),'none');
 assert.equal(await b.evaluate('return getComputedStyle(document.querySelector("#comparison")).display'),'none');
 assert.equal(await b.evaluate('return getComputedStyle(document.querySelector(".tablewrap")).overflowX'),'visible');
 assert.notEqual(await b.evaluate('return getComputedStyle(document.querySelector("#quickSection")).display'),'none');
 await b.print('comparison');await b.cdp('Emulation.setEmulatedMedia',{media:''});
 // Link a plan, then read a result early.
 await b.click('#tabPlanner');await b.set('#target',12);await b.click('#planBtn');await b.click('#usePlan');
 assert.equal(await b.hidden('#quickSection'),false);assert.equal(await b.active(),'linkedPlan');assert.match(await b.read('#linkedPlanText'),/3,841 control and 3,841 variant/);
 for(const [id,v] of Object.entries({testName:'Early read',aSize:1000,aOrders:100,bSize:1000,bOrders:130}))await b.set('#'+id,v);
 await b.click('#addBtn');assert.match(await b.read('#compareStatus'),/early look/);assert.match(await b.read('#readings li:last-child'),/2,000 of 7,682 planned/);assert.match(await b.read('#readings li:last-child h3'),/^Too early to call/);assert.match(await b.read('#readings li:last-child .technical'),/Conditional: reject equality/);
 assert.equal(await b.hidden('#severalTests'),false);assert.match(await b.read('#severalTests'),/^These are 2 tests/);
 // One person more than planned is said first, also when the total counts as "reached".
 for(const [id,v] of Object.entries({testName:'One over',aSize:3841,aOrders:384,bSize:3842,bOrders:480}))await b.set('#'+id,v);
 await b.click('#addBtn');assert.match(await b.read('#compareStatus'),/^Result added\. This test went past its plan\./);assert.match(await b.read('#readings li:last-child h3'),/^This test went past its plan: 7,683 participants instead of 7,682\. B converted better than A\./);assert.match(await b.read('#readings li:last-child'),/First find out why the test went past its plan/);await b.click('#bodyRows tr:last-child button');
 for(const [id,v] of Object.entries({aSize:1000,aOrders:100,bSize:1000,bOrders:130}))await b.set('#'+id,v);
 // An allocation with many digits must not look edited after the page fills it in itself.
 await b.click('#clearPlan');await b.click('#tabPlanner');await b.set('#split',50.123456789);await b.click('#planBtn');await b.click('#usePlan');await b.click('#addBtn');assert.match(await b.read('#readings li:last-child'),/Early look/);assert.doesNotMatch(await b.read('#readings li:last-child'),/differ from the plan/);await b.click('#bodyRows tr:last-child button');
 assert.match(await b.read('.preview-note'),/No statistician has reviewed this tool yet/);
 await b.click('#clearPlan');assert.equal(await b.hidden('#linkedPlan'),true);assert.equal(await b.active(),'planFile');
 // A file the browser cannot read gets a useful message, not the browser's internal one.
 await b.evaluate('const read=File.prototype.text;File.prototype.text=()=>Promise.reject(new DOMException("internal","NotReadableError"));const data=new DataTransfer();data.items.add(new File(["{}"],"plan.json"));const input=document.querySelector("#planFile");input.files=data.files;input.dispatchEvent(new Event("change"));File.prototype.text=read;');
 assert.match(await b.read('#planFileStatus'),/could not read that file/);assert.equal(await b.hidden('#linkedPlan'),true);
await b.click('#bodyRows tr:last-child button');
 await b.click('#bodyRows button');assert.equal(await b.count('#bodyRows tr'),1);assert.equal(await b.evaluate('return document.activeElement.closest("#bodyRows")!==null'),true);
 assert.match(await b.evaluate('return document.activeElement.getAttribute("aria-label")'),/^Remove =SYNTHETIC/);await b.click('#bodyRows button');assert.equal(await b.active(),'testName');
 console.log('Stats: keyboard navigation, positive/negative counts, local downloads, mobile overflow, print PDF, planner invalidation.');
});
