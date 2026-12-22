# Pairs the outlines of two typefaces letter by letter, so a letter can change from one into the other without buckling.
# python3 tools/serif-sans.py fonts/reckless-m-outlines.json fonts/saans-outlines.json fonts/reckless-saans.json
# Each contour is walked in both faces at once; the pairing favours points that sit in the same place and face the same way,
# so a serif folds into the stem it grows from. Output: { letter: [[xa, ya, xb, yb, ...] for each contour] }, in 1/1000 em.
import json, math, sys
import numpy as np
A, B = (json.load(open(p)) for p in sys.argv[1:3])
STEP = 22

def ring(flat, k):
    p = np.array(flat, float).reshape(-1, 2) * k
    keep = [i for i in range(len(p)) if np.hypot(*(p[i] - p[i - 1])) > .5]
    return p[keep]
def area(p): x, y = p[:, 0], p[:, 1]; return .5 * float(np.sum(x * np.roll(y, -1) - np.roll(x, -1) * y))
def dense(p):                                    # every original point stays; long straight runs get points of their own
    out = []
    for i in range(len(p)):
        a, b = p[i], p[(i + 1) % len(p)]; n = max(1, round(np.hypot(*(b - a)) / STEP))
        out += [a + (b - a) * j / n for j in range(n)]
    return np.array(out)
def normal(p):
    t = np.roll(p, -1, 0) - np.roll(p, 1, 0); return t / (np.hypot(t[:, 0], t[:, 1])[:, None] + 1e-9)
def pair(a, b):
    a, b = dense(a), dense(b)
    def norm(p): lo, hi = p.min(0), p.max(0); return (p - lo) / np.maximum(hi - lo, 1)
    na, nb, ta, tb = norm(a), norm(b), normal(a), normal(b)
    cost = np.hypot(*(na[:, None] - nb[None]).transpose(2, 0, 1)) * 2.2 + (1 - (ta[:, None] * tb[None]).sum(2)) * .32
    n, m = len(a), len(b); best = None
    for s in np.argsort(cost[0])[:7]:            # try the few most likely partners for the first point, keep the cheapest walk
        c = np.roll(cost, -s, 1); D = np.full((n + 1, m + 1), 1e18); D[0, 0] = 0; T = np.zeros((n + 1, m + 1), int)
        for i in range(1, n + 1):
            for j in range(1, m + 1):
                o = (D[i-1, j-1], D[i-1, j] + .03, D[i, j-1] + .03); k = min((0, 1, 2), key=o.__getitem__); D[i, j] = o[k] + c[i-1, j-1]; T[i, j] = k
        if best is None or D[n, m] < best[0]: best = (D[n, m], s, T.copy())
    _, s, T = best; i, j, w = n, m, []
    while i > 0 and j > 0:
        w.append((i - 1, (j - 1 + s) % m)); k = T[i, j]
        if k == 0: i -= 1; j -= 1
        elif k == 1: i -= 1
        else: j -= 1
    w.reverse(); return [round(v) for i, j in w for v in (*a[i], *b[j])]

out = {}
for ch in A['g']:
    if ch not in B['g']: continue
    ra = [ring(r, 1000 / A['upm']) for r in A['g'][ch][1]]; rb = [ring(r, 1000 / B['upm']) for r in B['g'][ch][1]]
    ra = [r for r in ra if len(r) > 2]; rb = [r for r in rb if len(r) > 2]; res = []
    for sign in (1, -1):                         # outer shapes with outer shapes, holes with holes, nearest first
        sa = [r for r in ra if area(r) * sign > 0]; sb = [r for r in rb if area(r) * sign > 0]
        while sa and sb:
            i, j = min(((i, j) for i in range(len(sa)) for j in range(len(sb))), key=lambda q: np.hypot(*(sa[q[0]].mean(0) - sb[q[1]].mean(0))))
            res.append(pair(sa.pop(i), sb.pop(j)))
        for r in sa: c = r.mean(0); res.append([round(v) for p in r for v in (*p, *c)])     # a shape only one face has closes to a point
        for r in sb: c = r.mean(0); res.append([round(v) for p in r for v in (*c, *p)])
    out[ch] = res
json.dump(out, open(sys.argv[3], 'w'), separators=(',', ':'))
print(len(out), 'letters', {c: len(out[c]) for c in 'acegopty'})
