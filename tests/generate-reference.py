"""Generate reference fixtures independently with SciPy (not required for JS CI)."""
import json, math
from pathlib import Path
import scipy
from scipy.stats import norm, chi2_contingency, binomtest, chisquare
def compare(a,n,b,m,alpha=.05,alt='two-sided'):
 p,q=a/n,b/m
 al,au=binomtest(a,n).proportion_ci(confidence_level=1-alpha,method='wilson')
 bl,bu=binomtest(b,m).proportion_ci(confidence_level=1-alpha,method='wilson')
 ci=[max(-1,q-p-math.hypot(q-bl,au-p)),min(1,q-p+math.hypot(bu-q,p-al))]
 pooled=(a+b)/(n+m); eligible=min(a,n-a,b,m-b,n*pooled,n*(1-pooled),m*pooled,m*(1-pooled))>=5
 z = (q-p)/math.sqrt(pooled*(1-pooled)*(1/n+1/m)) if eligible else None
 # Pearson chi-square without Yates correction equals the squared pooled z statistic.
 pv = (chi2_contingency([[a,n-a],[b,m-b]],correction=False).pvalue if alt=='two-sided' else norm.sf(z if alt=='greater' else -z)) if eligible else None
 return dict(input=dict(aSize=n,aOrders=a,bSize=m,bOrders=b,alpha=alpha,alternative=alt),z=z,p=pv,ci=ci)
def plan(a,b,share,traffic,alpha,power,alt):
 ratio=share/(1-share); p=(a+ratio*b)/(1+ratio)
 critical=norm.isf(alpha/(2 if alt=='two-sided' else 1)); zpower=norm.isf(1-power)
 # This independently evaluates the conservative dominant-tail normal formula.
 minimum=20
 n=math.ceil(max(1,((critical*math.sqrt(p*(1-p)*(1+1/ratio))+zpower*math.sqrt(a*(1-a)+b*(1-b)/ratio))/abs(b-a))**2,minimum/a,minimum/(1-a),minimum/(b*ratio),minimum/((1-b)*ratio),minimum/p,minimum/(1-p),minimum/(p*ratio),minimum/((1-p)*ratio)))
 while True:
  m=math.ceil(n*ratio); pooled=(a*n+b*m)/(n+m)
  c=critical*math.sqrt(pooled*(1-pooled)*(1/n+1/m)); sd=math.sqrt(a*(1-a)/n+b*(1-b)/m); delta=b-a
  achieved=norm.sf((c-delta)/sd) if alt=='greater' else norm.sf((c+delta)/sd) if alt=='less' else norm.sf((c-delta)/sd)+norm.sf((c+delta)/sd)
  if achieved>=power and min(n*a,n*(1-a),m*b,m*(1-b),n*pooled,n*(1-pooled),m*pooled,m*(1-pooled))>=minimum:break
  n+=1
 return dict(input=dict(aRate=a,bRate=b,variantShare=share,dailyTraffic=traffic,alpha=alpha,power=power,alternative=alt),aSize=n,bSize=m,power=achieved,days=math.ceil(max(n/(traffic*(1-share)),m/(traffic*share))))
out=dict(generator='SciPy '+scipy.__version__,comparisons=[compare(*x) for x in [(100,1000,130,1000),(320,2500,170,1500),(5,1000,30,1000),(100,1000,100,1000),(0,20,20,20),(0,40,0,50),(40,40,50,50),(100000,1000000,120000,1000000),(800,6000,900,6000,.01,'greater'),(120,1000,90,1000,.05,'less'),(120,1000,90,1000,.05,'greater')]],normal=[dict(x=x,sf=norm.sf(x)) for x in [-8,-2,0,2,8,20,35]],plans=[plan(*x) for x in [(.1,.12,.5,1000,.05,.8,'two-sided'),(.03,.035,.3,1200,.01,.9,'greater'),(.25,.22,.65,500,.05,.8,'less'),(.45,.5,.5,100,.05,.9,'two-sided')]])
def allocation(a,b,share):
 actual=a+b; eb=actual*share; ea=actual-eb
 eligible=min(ea,eb)>=5
 result=chisquare([a,b],[ea,eb]) if eligible else None
 return dict(input=dict(aSize=a,bSize=b,variantShare=share),expectedA=ea,expectedB=eb,chiSquare=float(result.statistic) if eligible else None,p=float(result.pvalue) if eligible else None,status=('mismatch' if result.pvalue<.01 else 'no-mismatch-detected') if eligible else 'insufficient-expected-counts')
out['allocations']=[allocation(*x) for x in [(500,500,.5),(520,480,.5),(600,400,.5),(750,250,.25),(700,300,.25),(3,4,.5),(5,95,.95),(1,999999999,.5),(999999937,999999900,.5),(88,112,.6),(450,550,.5),(457,543,.5),(900,100,.1),(970,30,.1)]]
Path(__file__).with_name('fixtures').joinpath('scipy-reference.json').write_text(json.dumps(out,indent=2)+'\n')

