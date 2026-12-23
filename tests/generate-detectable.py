"""Offline reference for smallestDetectableChange (SciPy root finding). CI only reads the JSON."""
import itertools, json, math
from pathlib import Path
import scipy
from scipy.optimize import brentq
from scipy.stats import norm


def power(a, b, n, m, alpha, alternative):
    pooled = (a * n + b * m) / (n + m)
    cutoff = norm.isf(alpha / 2 if alternative == 'two-sided' else alpha) * math.sqrt(pooled * (1 - pooled) * (1 / n + 1 / m))
    sd = math.sqrt(a * (1 - a) / n + b * (1 - b) / m)
    upper, lower = norm.sf((cutoff - (b - a)) / sd), norm.sf((cutoff + (b - a)) / sd)
    return {'two-sided': upper + lower, 'greater': upper, 'less': lower}[alternative]


cases = []
for a, share, (alpha, target), traffic, days, (direction, alternative) in itertools.product(
        [.03, .1, .5, .9], [.2, .5], [(.05, .8), (.01, .9)], [1000, 25000], [7, 28],
        [('increase', 'two-sided'), ('increase', 'greater'), ('decrease', 'two-sided'), ('decrease', 'less')]):
    total = traffic * days
    m = round(total * share); n = total - m
    edge = 1 - 20 / m if direction == 'increase' else 20 / m  # variant keeps 20 modeled outcomes of each kind
    gap = lambda b: power(a, b, n, m, alpha, alternative) - target
    start = a + (1e-9 if direction == 'increase' else -1e-9)
    root = brentq(gap, start, edge, xtol=1e-15, rtol=1e-14) if (edge > a) == (direction == 'increase') and gap(edge) >= 0 else None
    cases.append(dict(input=dict(aRate=a, variantShare=share, alpha=alpha, power=target, alternative=alternative, direction=direction, dailyTraffic=traffic, days=days), bRate=root))
out = dict(generator='SciPy ' + scipy.__version__, cases=cases)
Path(__file__).with_name('fixtures').joinpath('detectable.json').write_text(json.dumps(out, separators=(',', ':'), allow_nan=False) + '\n')
print(len(cases), sum(c['bRate'] is None for c in cases))
