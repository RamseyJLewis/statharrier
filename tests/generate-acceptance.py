"""Deterministic, offline independent numerical check (SciPy 1.17.0).
No application JS is imported. Regenerate explicitly; CI needs only the JSON.
"""
import itertools, json, math
from pathlib import Path
import numpy as np
import scipy
from scipy.stats import binom, binomtest, chi2, chi2_contingency, norm

cases = [
    (5, 50, 8, 72), (40, 50, 62, 72), (4, 1000, 12, 400),
    (5, 10000, 7, 20000), (0, 21, 20, 20), (20, 20, 40, 40),
    (120, 300, 160, 400), (7000, 10000, 7090, 10000),
    (100_000_000, 1_000_000_000, 100_000_001, 1_000_000_000),
    (5_000, 100_000, 6_000, 100_000), (91, 100, 400, 450),
    (100, 1000, 97, 1100),
]
comparisons = []
for (ak, an, bk, bn), alpha, alternative in itertools.product(cases, [.0001, .05, .2], ['two-sided', 'greater', 'less']):
    pa, pb = ak/an, bk/bn
    al, au = binomtest(ak, an).proportion_ci(confidence_level=1-alpha, method='wilson')
    bl, bu = binomtest(bk, bn).proportion_ci(confidence_level=1-alpha, method='wilson')
    low = max(-1, pb-pa-math.hypot(pb-bl, au-pa))
    high = min(1, pb-pa+math.hypot(bu-pb, pa-al))
    pooled = (ak+bk)/(an+bn)
    eligible = min(ak, an-ak, bk, bn-bk, an*pooled, an*(1-pooled), bn*pooled, bn*(1-pooled)) >= 5
    p = z = None
    if eligible:
        result = chi2_contingency([[ak, an-ak], [bk, bn-bk]], correction=False)
        # Recover signed z from the independently computed Pearson statistic.
        z = math.copysign(math.sqrt(result.statistic), pb-pa) if pa != pb else 0.0
        p = float(result.pvalue if alternative == 'two-sided' else norm.sf(z if alternative == 'greater' else -z))
    comparisons.append(dict(input=dict(aSize=an,aOrders=ak,bSize=bn,bOrders=bk,alpha=alpha,alternative=alternative),p=p,z=z,ci=[low,high]))
def approx(a,b,n,m,alpha,alternative):
    pooled=(a*n+b*m)/(n+m)
    cutoff=norm.isf(alpha/(2 if alternative=='two-sided' else 1))*math.sqrt(pooled*(1-pooled)*(1/n+1/m))
    sd=math.sqrt(a*(1-a)/n+b*(1-b)/m)
    right=norm.sf((cutoff-(b-a))/sd);left=norm.sf((cutoff+(b-a))/sd)
    return float(right+left if alternative=='two-sided' else right if alternative=='greater' else left)
powers=[]
for (a,b,n,m), alpha, alternative in itertools.product(
    [(.02,.03,1000,2000),(.4,.5,200,500),(.98,.99,5000,3000),(.2,.1,800,300),(.1,.1,600,600)],
    [.0001,.05,.2], ['two-sided','greater','less']):
    powers.append(dict(input=dict(aRate=a,bRate=b,aSize=n,bSize=m,alpha=alpha,alternative=alternative),value=approx(a,b,n,m,alpha,alternative)))
# Exact finite-sample probability for the CURRENT rejection policy, rather than a
# claim that the normal approximation yields exact power. Select modest example
# arm sizes where enumeration of independent binomial outcomes is practical.
discrete=[]
for minimum, (a,b,share,alpha,target,alternative) in itertools.product([5,20], [
    (.05,.15,.5,.05,.8,'two-sided'),(.2,.4,.25,.05,.8,'greater'),
    (.8,.6,.65,.05,.8,'less'),(.1,.3,.5,.05,.8,'two-sided'),
    (.85,.95,.5,.05,.8,'greater')]):
    ratio=share/(1-share); pooled=(a+ratio*b)/(1+ratio)
    za=norm.isf(alpha/(2 if alternative=='two-sided' else 1)); zp=norm.isf(1-target)
    n=math.ceil(max(1,((za*math.sqrt(pooled*(1-pooled)*(1+1/ratio))+zp*math.sqrt(a*(1-a)+b*(1-b)/ratio))/abs(b-a))**2,
        minimum/a,minimum/(1-a),minimum/(b*ratio),minimum/((1-b)*ratio),minimum/pooled,minimum/(1-pooled),minimum/(pooled*ratio),minimum/((1-pooled)*ratio)))
    while True:
        m=math.ceil(n*ratio); adjusted=(a*n+b*m)/(n+m)
        if min(n*a,n*(1-a),m*b,m*(1-b),n*adjusted,n*(1-adjusted),m*adjusted,m*(1-adjusted))>=minimum and approx(a,b,n,m,alpha,alternative)>=target: break
        n+=1
    x=np.arange(n+1)[:,None]; y=np.arange(m+1)[None,:]
    observed=(x+y)/(n+m)
    eligible=(x>=5)&(n-x>=5)&(y>=5)&(m-y>=5)&(n*observed>=5)&(n*(1-observed)>=5)&(m*observed>=5)&(m*(1-observed)>=5)
    with np.errstate(divide='ignore',invalid='ignore'):
        z=(y/m-x/n)/np.sqrt(observed*(1-observed)*(1/n+1/m))
    p=2*norm.sf(np.abs(z)) if alternative=='two-sided' else norm.sf(z if alternative=='greater' else -z)
    probability=binom.pmf(x,n,a)*binom.pmf(y,m,b)
    exact=float(probability[eligible & (p<alpha)].sum())
    sparse=float(probability[~eligible].sum())
    discrete.append(dict(planningMinimum=minimum,input=dict(aRate=a,bRate=b,variantShare=share,alpha=alpha,power=target,alternative=alternative,dailyTraffic=1000),
        aSize=n,bSize=m,approximatePower=approx(a,b,n,m,alpha,alternative),enumeratedRejectionProbability=exact,descriptiveOnlyProbability=sparse))
out=dict(generator='SciPy '+scipy.__version__,comparisons=comparisons,powers=powers,discreteExamples=discrete)
Path(__file__).with_name('fixtures').joinpath('numerical-acceptance.json').write_text(json.dumps(out,separators=(',',':'),allow_nan=False)+'\n')
