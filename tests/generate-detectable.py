"""Offline reference for smallestDetectableChange (SciPy). CI only reads the JSON.

Independent of the application: the allowed range comes from exact fractions, then a dense
scan finds the first rate that reaches the target, and root finding refines it. The scan
does not assume that power rises steadily away from the baseline.
"""
import itertools, json, math, random
from fractions import Fraction
from pathlib import Path
import numpy as np
import scipy
from scipy.optimize import brentq
from scipy.stats import norm

GUARD = 20


def power(a, b, n, m, alpha, alternative):
    pooled = (a * n + b * m) / (n + m)
    cutoff = norm.isf(alpha / 2 if alternative == 'two-sided' else alpha) * np.sqrt(pooled * (1 - pooled) * (1 / n + 1 / m))
    sd = np.sqrt(a * (1 - a) / n + b * (1 - b) / m)
    upper, lower = norm.sf((cutoff - (b - a)) / sd), norm.sf((cutoff + (b - a)) / sd)
    return {'two-sided': upper + lower, 'greater': upper, 'less': lower}[alternative]


def smallest(a, share, alpha, target, traffic, days, direction, alternative):
    total = traffic * days
    m = math.floor(total * share + .5); n = total - m
    exact = Fraction(a).limit_denominator(10**9)
    if n < 1 or m < 1 or min(exact * n, (1 - exact) * n) < GUARD: return None
    need = Fraction(GUARD * total, min(n, m))  # pooled successes, and failures, over both arms
    low = max(Fraction(GUARD, m), (need - exact * n) / m)
    high = min(1 - Fraction(GUARD, m), (total - need - exact * n) / m)
    if direction == 'increase': near, far = max(exact, low), high
    else: near, far = min(exact, high), low
    if (near > far) if direction == 'increase' else (near < far): return None
    grid = np.linspace(float(near), float(far), 20001)
    works = np.flatnonzero(power(a, grid, n, m, alpha, alternative) >= target)
    if not len(works): return None
    first = works[0]
    if first == 0: return float(grid[0])
    return brentq(lambda b: float(power(a, b, n, m, alpha, alternative)) - target, grid[first - 1], grid[first], xtol=1e-15, rtol=1e-14)


designs = [(a, share, *levels, traffic, days, *way) for a, share, levels, traffic, days, way in itertools.product(
    [.03, .1, .5, .9], [.2, .5], [(.05, .8), (.01, .9)], [1000, 25000], [7, 28],
    [('increase', 'two-sided'), ('increase', 'greater'), ('decrease', 'two-sided'), ('decrease', 'less')])]
# Single-rate and very narrow ranges, with the baseline on each side (the first is from review, the second allows one rate).
for a in [0.23809623809523808, 5 / 21, .239, .24, .25]:
    designs += [(a, .1, .05, .8, 100, 7, 'increase', alt) for alt in ('greater', 'two-sided')]
    designs += [(1 - a, .1, .05, .8, 100, 7, 'decrease', alt) for alt in ('less', 'two-sided')]
# Small, uneven and extreme designs, where the guard and the target compete.
rng = random.Random(20261223)
while len(designs) < 700:
    direction = rng.choice(['increase', 'decrease'])
    designs.append((round(rng.choice([rng.uniform(.005, .995), rng.uniform(.01, .1), rng.uniform(.9, .99)]), 4), rng.choice([.05, .1, .3, .5, .8, .95]),
                    rng.choice([.0001, .01, .05, .2]), rng.choice([.5, .8, .99]), rng.choice([10, 40, 100, 700]), rng.choice([7, 14, 56]),
                    direction, rng.choice(['two-sided', 'greater' if direction == 'increase' else 'less'])))
names = ['aRate', 'variantShare', 'alpha', 'power', 'dailyTraffic', 'days', 'direction', 'alternative']
cases = [dict(input=dict(zip(names, d)), bRate=smallest(*d)) for d in designs]
out = dict(generator='SciPy ' + scipy.__version__, cases=cases)
Path(__file__).with_name('fixtures').joinpath('detectable.json').write_text(json.dumps(out, separators=(',', ':'), allow_nan=False) + '\n')
print(len(cases), 'cases,', sum(c['bRate'] is None for c in cases), 'without an answer')
