"""Exact two-sided p-values for sparse examples in docs/STATISTICIAN-REVIEW.md. Offline, SciPy 1.17.0.
Usage: python tests/generate-sparse-exact.py > tests/fixtures/sparse-exact.json"""
import json
import scipy
from scipy.stats import barnard_exact, boschloo_exact, fisher_exact

CASES = [(2, 400, 9, 400), (0, 100, 10, 100), (4, 1000, 14, 1000), (3, 200, 10, 200), (1, 500, 6, 500)]
rows = []
for a, n, b, m in CASES:
    table = [[b, a], [m - b, n - a]]
    rows.append({"aOrders": a, "aSize": n, "bOrders": b, "bSize": m,
                 "fisher": round(float(fisher_exact(table)[1]), 4),
                 "boschloo": round(float(boschloo_exact(table).pvalue), 4),
                 "barnard": round(float(barnard_exact(table).pvalue), 4)})
print(json.dumps({"generator": "SciPy " + scipy.__version__, "cases": rows}, indent=1))
