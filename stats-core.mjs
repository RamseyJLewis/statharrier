// Pure, dependency-free fixed-horizon binary conversion statistics.
export const METHOD = 'pooled-two-proportion-z-v1';
export const CI_METHOD = 'newcombe-wilson-v1';
export const PLAN_METHOD = 'pooled-null-unpooled-alternative-normal-power-v2';
// More conservative planning guard; inference still uses its distinct observed-cell cutoff of 5.
export const PLAN_MIN_EXPECTED_CELL = 20;
const MAX_N = 1_000_000_000;
const ALTERNATIVES = ['two-sided','greater','less'];
const finite = Number.isFinite;
function assertAlpha(a) { if (!finite(a) || a < 0.0001 || a > 0.2) throw Error('Alpha must be between 0.0001 and 0.20.'); }
function assertAlternative(a) { if (!ALTERNATIVES.includes(a)) throw Error('Choose a valid alternative.'); }
function counts(n,k) {
 if(!Number.isSafeInteger(n)||n<1||n>MAX_N||!Number.isSafeInteger(k)||k<0||k>n)
  throw Error('Enter whole-number sample sizes (1–1 billion) and conversions between zero and sample size.');
}
// Normal survival function, using a direct complementary-error approximation rather
// than subtracting from 1 in the positive tail. Absolute/relative tolerances tested against SciPy.
export function normalSF(x) {
 if(!finite(x)) { if(x===Infinity)return 0;if(x===-Infinity)return 1;throw Error('Invalid normal argument.'); }
 if(x===0)return 0.5;
 // The tail approximation has a tiny positive bias near zero; use the
 // integral of the normal density there so valid p-values cannot exceed one.
 if(Math.abs(x)<0.01){const x2=x*x;return 0.5-(x/Math.sqrt(2*Math.PI))*(1-x2/6+x2*x2/40);}
 const a=Math.abs(x)/Math.SQRT2, t=1/(1+0.5*a);
 const q=0.5*t*Math.exp(-a*a-1.26551223+t*(1.00002368+t*(0.37409196+t*(0.09678418+t*(-0.18628806+t*(0.27886807+t*(-1.13520398+t*(1.48851587+t*(-0.82215223+t*0.17087277)))))))));
 return x>0?q:1-q;
}
export function normalISF(p){
 if(!finite(p)||p<=0||p>=1)throw Error('Probability must lie strictly between zero and one.');
 if(p===0.5)return 0;
 let lo=-40,hi=40;
 for(let i=0;i<100;i++){const mid=(lo+hi)/2;if(normalSF(mid)>p)lo=mid;else hi=mid;}
 return (lo+hi)/2;
}
export function wilson(n,k,alpha=.05){
 counts(n,k);assertAlpha(alpha);
 const p=k/n,z=normalISF(alpha/2),z2=z*z,den=1+z2/n;
 const center=(p+z2/(2*n))/den;
 const radius=z*Math.sqrt(p*(1-p)/n+z2/(4*n*n))/den;
 return [Math.max(0,center-radius),Math.min(1,center+radius)];
}
// Pearson goodness-of-fit diagnostic for a single pre-specified fixed allocation.
// This tests assignment counts, not conversion counts. A passing diagnostic is
// not proof that randomization, tracking, eligibility or inference is valid.
export const ALLOCATION_METHOD='pearson-srm-1df-v1';
export const ALLOCATION_ALPHA=.01;
export function checkAllocation({aSize,bSize,variantShare=null}){
 counts(aSize,0);counts(bSize,0);
 const total=aSize+bSize,observedVariantShare=bSize/total;
 const base={method:ALLOCATION_METHOD,alpha:ALLOCATION_ALPHA,variantShare,observedVariantShare};
 if(variantShare===null)return {...base,expectedA:null,expectedB:null,chiSquare:null,p:null,pUnderflow:false,status:'not-checked'};
 if(!finite(variantShare)||variantShare<.05||variantShare>.95)throw Error('Planned variant allocation must be 5–95%.');
 const expectedB=total*variantShare,expectedA=total-expectedB;
 if(Math.min(expectedA,expectedB)<5)return {...base,expectedA,expectedB,chiSquare:null,p:null,pUnderflow:false,status:'insufficient-expected-counts'};
 const difference=bSize-expectedB;
 const chiSquare=difference*difference*(1/expectedA+1/expectedB);
 const p=2*normalSF(Math.sqrt(chiSquare));
 return {...base,expectedA,expectedB,chiSquare,p,pUnderflow:p===0,status:p<ALLOCATION_ALPHA?'mismatch':'no-mismatch-detected'};
}
// The two rules that decide every result. finite-sample.mjs enumerates these same
// functions, so its probabilities always describe what compareProportions() reports.
export function hasTestableCells(aSize,aOrders,bSize,bOrders){
 const pooled=(aOrders+bOrders)/(aSize+bSize);
 return Math.min(aOrders,aSize-aOrders,bOrders,bSize-bOrders,aSize*pooled,aSize*(1-pooled),bSize*pooled,bSize*(1-pooled))>=5;
}
export function pooledTest(aSize,aOrders,bSize,bOrders,alternative){
 const pooled=(aOrders+bOrders)/(aSize+bSize);
 const se=Math.sqrt(pooled*(1-pooled)*(1/aSize+1/bSize)),z=(bOrders/bSize-aOrders/aSize)/se;
 const p=alternative==='two-sided'?2*normalSF(Math.abs(z)):alternative==='greater'?normalSF(z):normalSF(-z);
 return {se,z,p};
}
export const isSignificant=(p,alpha)=>p<alpha;
export function compareProportions({aSize,aOrders,bSize,bOrders,alpha=.05,alternative='two-sided',variantShare=null}){
 counts(aSize,aOrders);counts(bSize,bOrders);assertAlpha(alpha);assertAlternative(alternative);
 const aCR=aOrders/aSize,bCR=bOrders/bSize,lift=bCR-aCR,relativeLift=aCR===0?null:lift/aCR;
 const [al,au]=wilson(aSize,aOrders,alpha),[bl,bu]=wilson(bSize,bOrders,alpha);
 const ci=[Math.max(-1,lift-Math.hypot(bCR-bl,au-aCR)),Math.min(1,lift+Math.hypot(bu-bCR,aCR-al))];
 const pooled=(aOrders+bOrders)/(aSize+bSize);
 const eligible=hasTestableCells(aSize,aOrders,bSize,bOrders);
 const allocation=checkAllocation({aSize,bSize,variantShare});
 const base={method:METHOD,ciMethod:CI_METHOD,aSize,aOrders,bSize,bOrders,alpha,alternative,aCR,bCR,lift,relativeLift,ci,pooled,allocation};
 if(!eligible)return {...base,se:null,z:null,p:null,pUnderflow:false,sig:null,inference:'descriptive-only',reason:'Sparse observed or null-expected cells; a suitable exact method is needed.'};
 const {se,z,p}=pooledTest(aSize,aOrders,bSize,bOrders,alternative);
 return {...base,se,z,p,pUnderflow:p===0,sig:isSignificant(p,alpha),inference:'normal-approximation',reason:null};
}
// Under the alternative, approximate the sampling distribution of the difference;
// use the pooled null variance threshold, and unpooled alternative variance.
export function approximatePower({aRate,bRate,aSize,bSize,alpha=.05,alternative='two-sided'}){
 assertAlpha(alpha);assertAlternative(alternative);
 if(!finite(aRate)||!finite(bRate)||aRate<=0||aRate>=1||bRate<=0||bRate>=1)throw Error('Rates must be strictly between 0 and 1.');
 counts(aSize,0);counts(bSize,0);
 const delta=bRate-aRate, pooled=(aRate*aSize+bRate*bSize)/(aSize+bSize);
 const critical=normalISF(alternative==='two-sided'?alpha/2:alpha)*Math.sqrt(pooled*(1-pooled)*(1/aSize+1/bSize));
 const sd=Math.sqrt(aRate*(1-aRate)/aSize+bRate*(1-bRate)/bSize);
 return Math.min(1,alternative==='greater'?normalSF((critical-delta)/sd):alternative==='less'?normalSF((critical+delta)/sd):normalSF((critical-delta)/sd)+normalSF((critical+delta)/sd));
}
export function planSample({aRate,bRate,variantShare=.5,alpha=.05,power=.8,alternative='two-sided',dailyTraffic}){
 assertAlpha(alpha);assertAlternative(alternative);
 if(!finite(aRate)||!finite(bRate)||aRate<=0||aRate>=1||bRate<=0||bRate>=1||aRate===bRate)throw Error('Enter two distinct rates strictly between 0 and 1.');
 if(!finite(variantShare)||variantShare<.05||variantShare>.95)throw Error('Variant allocation must be 5–95%.');
 if(!finite(power)||power<.5||power>.99)throw Error('Target power must be 50–99%.');
 if(!Number.isSafeInteger(dailyTraffic)||dailyTraffic<1||dailyTraffic>MAX_N)throw Error('Enter positive whole-number daily eligible traffic.');
 const delta=bRate-aRate;
 if((alternative==='greater'&&delta<=0)||(alternative==='less'&&delta>=0))throw Error('The effect direction must match the pre-specified alternative.');
 const ratio=variantShare/(1-variantShare), pooled=(aRate+ratio*bRate)/(1+ratio);
 const zAlpha=normalISF(alternative==='two-sided'?alpha/2:alpha),zPower=normalISF(1-power);
 const sd0=Math.sqrt(pooled*(1-pooled)*(1+1/ratio)),sd1=Math.sqrt(aRate*(1-aRate)+bRate*(1-bRate)/ratio);
 // Conservative dominant-tail planning formula, then enforce integer counts and minimum expected cells.
 const minCell=PLAN_MIN_EXPECTED_CELL;
 const powerFormulaASize=Math.max(1,((zAlpha*sd0+zPower*sd1)/Math.abs(delta))**2);
 const minimumCellASize=Math.max(minCell/aRate,minCell/(1-aRate),minCell/(bRate*ratio),minCell/((1-bRate)*ratio),minCell/pooled,minCell/(1-pooled),minCell/(pooled*ratio),minCell/((1-pooled)*ratio));
 // Tells the user which rule set the size; it does not change the size.
 const sizeDrivenBy=minimumCellASize>powerFormulaASize?'minimum-cells':'power';
 let aSize=Math.ceil(Math.max(powerFormulaASize,minimumCellASize));
 for(let i=0;i<1000;i++,aSize++){
  const bSize=Math.ceil(aSize*ratio);
  if(aSize>MAX_N||bSize>MAX_N||!Number.isSafeInteger(aSize)||!Number.isSafeInteger(bSize))throw Error('Required sample exceeds supported range; revise planning assumptions.');
  const adjustedPooled=(aRate*aSize+bRate*bSize)/(aSize+bSize);
  const minimumExpectedCells=Math.min(aSize*aRate,aSize*(1-aRate),bSize*bRate,bSize*(1-bRate),aSize*adjustedPooled,aSize*(1-adjustedPooled),bSize*adjustedPooled,bSize*(1-adjustedPooled));
  const enough=minimumExpectedCells>=minCell;
  const achievedPower=approximatePower({aRate,bRate,aSize,bSize,alpha,alternative});
  if(enough&&achievedPower>=power){
   const total=aSize+bSize;
   const durationDays=Math.ceil(Math.max(aSize/(dailyTraffic*(1-variantShare)),bSize/(dailyTraffic*variantShare)));
   return {method:PLAN_METHOD,aRate,bRate,variantShare,alpha,power,alternative,dailyTraffic,aSize,bSize,total,durationDays,achievedPower,minimumExpectedCells,sizeDrivenBy,absoluteEffect:delta,relativeEffect:delta/aRate};
  }
 }
 throw Error('No supported integer plan found; revise assumptions.');
}
// The reverse question: with the traffic available in a fixed number of days, what is
// the smallest change the same approximate power formula says the test would find?
export const DETECTABLE_METHOD='smallest-effect-at-approximate-power-v1';
export function smallestDetectableChange({aRate,variantShare=.5,alpha=.05,power=.8,alternative='two-sided',direction,dailyTraffic,days}){
 assertAlpha(alpha);assertAlternative(alternative);
 if(!finite(aRate)||aRate<=0||aRate>=1)throw Error('Baseline must be strictly between 0 and 1.');
 if(!finite(variantShare)||variantShare<.05||variantShare>.95)throw Error('Variant allocation must be 5–95%.');
 if(!finite(power)||power<.5||power>.99)throw Error('Target power must be 50–99%.');
 if(!['increase','decrease'].includes(direction))throw Error('Choose an increase or a decrease.');
 if((alternative==='greater'&&direction==='decrease')||(alternative==='less'&&direction==='increase'))throw Error('The effect direction must match the pre-specified alternative.');
 for(const value of [dailyTraffic,days])if(!Number.isSafeInteger(value)||value<1)throw Error('Traffic and days must be positive whole numbers.');
 const total=dailyTraffic*days,bSize=Math.round(total*variantShare),aSize=total-bSize;
 if(aSize>MAX_N||bSize>MAX_N)throw Error('Required sample exceeds supported range; revise planning assumptions.');
 const base={method:DETECTABLE_METHOD,days,aSize,bSize,total};
 const none=reason=>({...base,bRate:null,absoluteEffect:null,relativeEffect:null,reason});
 if(aSize<1||bSize<1)return none('too-few-participants');
 // Same guard as planSample: at least 20 modeled successes and failures in each arm,
 // under the target rates and under the pooled rate. Each rule is linear in bRate, so
 // together they allow one closed interval, which can be as narrow as a single rate.
 const min=PLAN_MIN_EXPECTED_CELL,slack=1e-12;
 if(Math.min(aSize*aRate,aSize*(1-aRate))<min*(1-1e-9))return none('too-few-participants');
 const pooledMin=min*total/Math.min(aSize,bSize),aSuccesses=aRate*aSize;
 const lowest=Math.max(min/bSize,(pooledMin-aSuccesses)/bSize);
 const highest=Math.min(1-min/bSize,(total-pooledMin-aSuccesses)/bSize);
 const up=direction==='increase';
 let near=up?Math.max(aRate,lowest):Math.min(aRate,highest),far=up?highest:lowest;
 const gap=up?near-far:far-near;
 if(gap>slack)return none('too-few-participants');
 if(gap>0)near=far; // The interval is a single rate, apart from rounding.
 const detects=bRate=>approximatePower({aRate,bRate,aSize,bSize,alpha,alternative})>=power;
 // For a one-sided test, reaching a target of 50% or more means
 //   |bRate-aRate| - zAlpha*seNull(bRate) - zPower*seAlternative(bRate) >= 0.
 // Both standard errors are concave in bRate, so the left side is convex, and it is
 // negative at aRate. It can cross zero only once moving away from the baseline, so the
 // far end decides whether anything works and bisection finds the smallest change.
 // A two-sided test adds only the small opposite tail; tests check it against a dense scan.
 if(!detects(far))return none('no-detectable-change');
 if(detects(near))far=near;
 else for(let i=0;i<100;i++){const mid=(near+far)/2;if(mid===near||mid===far)break;if(detects(mid))far=mid;else near=mid;}
 return {...base,bRate:far,absoluteEffect:far-aRate,relativeEffect:(far-aRate)/aRate,reason:null};
}
export function csvCell(value){
 const raw=value==null?'':String(value);
 // Spreadsheet formula injection guard for user-provided strings, including leading whitespace/control characters.
 const safe=typeof value==='string'&&/^[\s\u0000-\u001f]*[=+\-@]/u.test(raw)?"'"+raw:raw;
 return '"'+safe.replaceAll('"','""')+'"';
}
export function resultsCsv(results){
 const keys=['name','aSize','aOrders','bSize','bOrders','aCR','bCR','lift','relativeLift','ciLow','ciHigh','alpha','alternative','z','p','pUnderflow','sig','inference','method','ciMethod','plannedVariantShare','observedVariantShare','srmP','srmPUnderflow','srmStatus','srmAlpha','srmMethod','plannedTotal','planStatus','planChangedSettings','source'];
 return [keys.join(','),...results.map(r=>{
 const a=r.allocation??{};
 const row={...r,ciLow:r.ci[0],ciHigh:r.ci[1],plannedVariantShare:a.variantShare,observedVariantShare:a.observedVariantShare,srmP:a.p,srmPUnderflow:a.pUnderflow,srmStatus:a.status,srmAlpha:a.alpha,srmMethod:a.method,plannedTotal:r.planCheck?.plannedTotal,planStatus:r.planCheck?.status??'no-plan',planChangedSettings:r.planCheck?.changedSettings.join(' ')};
 return keys.map(k=>csvCell(row[k])).join(',');
 })].join('\r\n')+'\r\n';
}

