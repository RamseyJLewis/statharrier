"""Offline reference for finite-sample.mjs (SciPy). CI only reads the JSON.

No application code is imported. Every outcome pair is enumerated here, with no
truncated window, so this also checks the window used by the browser code.
"""
import itertools, json, math
from pathlib import Path
import numpy as np
import scipy
from scipy.stats import binom, norm


def policy(a, b, n, m, alpha, alternative):
    x = np.arange(n + 1)[:, None]
    y = np.arange(m + 1)[None, :]
    pooled = (x + y) / (n + m)
    tested = (x >= 5) & (n - x >= 5) & (y >= 5) & (m - y >= 5)
    tested &= (min(n, m) * pooled >= 5) & (min(n, m) * (1 - pooled) >= 5)
    with np.errstate(divide='ignore', invalid='ignore'):
        z = (y / m - x / n) / np.sqrt(pooled * (1 - pooled) * (1 / n + 1 / m))
    p = 2 * norm.sf(np.abs(z)) if alternative == 'two-sided' else norm.sf(z if alternative == 'greater' else -z)
    weight = binom.pmf(x, n, a) * binom.pmf(y, m, b)
    return dict(input=dict(aRate=a, bRate=b, aSize=n, bSize=m, alpha=alpha, alternative=alternative),
                rejection=float(weight[tested & (p < alpha)].sum()), descriptiveOnly=float(weight[~tested].sum()))


designs = [  # rates and arm sizes: ordinary, sparse, extreme, uneven, and equal-rate (false positive) cases
    (.05, .15, 141, 141), (.85, .95, 111, 111), (.85, .95, 400, 400), (.1, .12, 1200, 1200),
    (.5, .5, 100, 100), (.05, .05, 3000, 158), (.03, .03, 300, 5700), (.01, .01, 1000, 1000),
    (.002, .004, 900, 700), (.5, .5, 8, 9), (.99, .97, 600, 250), (.4, .6, 40, 25),
]
cases = [policy(*d, alpha, alt) for d, alpha, alt in itertools.product(designs, [.01, .05], ['two-sided', 'greater', 'less'])]
out = dict(generator='SciPy ' + scipy.__version__, cases=cases)
Path(__file__).with_name('fixtures').joinpath('finite-sample.json').write_text(json.dumps(out, separators=(',', ':'), allow_nan=False) + '\n')
