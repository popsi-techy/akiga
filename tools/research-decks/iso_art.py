"""Line-art isometric drawings in the ElevenLabs manner: hairline black strokes, dotted construction lines."""
import math
C, S = math.cos(math.pi / 6), 0.5
W, H = 240, 180

def P(x, y, z, s=22, ox=W / 2, oy=H / 2):
    return (ox + (x - y) * C * s, oy + (x + y) * S * s - z * s)

def line(a, b, dot=False):
    d = ' stroke-dasharray="1 3"' if dot else ''
    return f'<line x1="{a[0]:.1f}" y1="{a[1]:.1f}" x2="{b[0]:.1f}" y2="{b[1]:.1f}"{d} />'

def box(x, y, z, w, d, h, **k):
    p = lambda a, b, c: P(x + a, y + b, z + c, **k)
    v = {n: p(*c) for n, c in {
        'a': (0, 0, 0), 'b': (w, 0, 0), 'c': (w, d, 0), 'e': (0, d, 0),
        'A': (0, 0, h), 'B': (w, 0, h), 'Cc': (w, d, h), 'E': (0, d, h)}.items()}
    solid = [('A', 'B'), ('B', 'Cc'), ('Cc', 'E'), ('E', 'A'), ('b', 'c'), ('c', 'e'), ('b', 'B'), ('c', 'Cc'), ('e', 'E')]
    hidden = [('a', 'b'), ('a', 'e'), ('a', 'A')]
    return ''.join(line(v[i], v[j]) for i, j in solid) + ''.join(line(v[i], v[j], True) for i, j in hidden)

def svg(body):
    """Fit the viewBox to the drawing, so every piece fills its card the same way."""
    import re
    xs, ys = [], []
    for m in re.finditer(r'x1="([\d.-]+)" y1="([\d.-]+)" x2="([\d.-]+)" y2="([\d.-]+)"', body):
        a, b, c, d = map(float, m.groups()); xs += [a, c]; ys += [b, d]
    for m in re.finditer(r'cx="([\d.-]+)" cy="([\d.-]+)" (?:r="([\d.-]+)"|rx="([\d.-]+)" ry="([\d.-]+)")', body):
        cx, cy, r, rx, ry = m.groups(); cx, cy = float(cx), float(cy)
        rx = float(r or rx); ry = float(r or ry); xs += [cx - rx, cx + rx]; ys += [cy - ry, cy + ry]
    pad = 6
    x0, y0, w, h = min(xs) - pad, min(ys) - pad, max(xs) - min(xs) + 2 * pad, max(ys) - min(ys) + 2 * pad
    return (f'<svg class="art" viewBox="{x0:.1f} {y0:.1f} {w:.1f} {h:.1f}" aria-hidden="true" fill="none" '
            f'stroke="#0a0a0a" stroke-width="1" stroke-linecap="round" vector-effect="non-scaling-stroke">{body}</svg>')

def persona():
    # A wireframe sphere on its axis: one person, seen from every side.
    cx, cy, r = W / 2, H / 2 - 4, 54
    return svg(f'<circle cx="{cx}" cy="{cy}" r="{r}" />'
               f'<ellipse cx="{cx}" cy="{cy}" rx="{r}" ry="16" />'
               f'<ellipse cx="{cx}" cy="{cy}" rx="18" ry="{r}" stroke-dasharray="1 3" />'
               f'<ellipse cx="{cx}" cy="{cy - 30}" rx="{r * .82:.1f}" ry="12" stroke-dasharray="1 3" />'
               + line((cx, cy - r - 18), (cx, cy + r + 18), True)
               + line((cx - r - 30, cy + r + 6), (cx + r + 30, cy + r + 6), True))

def competitors():
    # Four vendors, four cubes of different heights.
    k = dict(s=22)
    cubes = [(0, 0, 1.6), (1.6, 0, 1.0), (0, 1.6, 1.2), (1.6, 1.6, 2.0)]
    return svg(''.join(box(x, y, 0, 1, 1, h, **k) for x, y, h in cubes)
               + line(P(-0.5, 2.6, 0, **k), P(3.1, 2.6, 0, **k), True) + line(P(2.6, -0.5, 0, **k), P(2.6, 3.1, 0, **k), True))

def audit():
    # A screen plate under an inspecting cone.
    k = dict(s=20, ox=W / 2, oy=H / 2 + 20)
    plate = box(0, 0, 0, 4, 3, .15, **k)
    grid = ''.join(line(P(i, 0, .15, **k), P(i, 3, .15, **k), True) for i in (1, 2, 3)) \
        + ''.join(line(P(0, j, .15, **k), P(4, j, .15, **k), True) for j in (1, 2))
    apex = P(2.6, 1.2, 4.2, **k)
    cx, cy = P(1.6, 1.8, .15, **k)
    cone = (f'<ellipse cx="{cx:.1f}" cy="{cy:.1f}" rx="26" ry="13" />'
            + line(apex, (cx - 26, cy)) + line(apex, (cx + 26, cy)) + line(apex, (cx, cy), True))
    return svg(plate + grid + cone)

def pugh():
    # A 3 × 3 matrix on the floor; the baseline cell stands up.
    k = dict(s=24, ox=W / 2, oy=H / 2 - 4)
    g = ''.join(line(P(i, 0, 0, **k), P(i, 3, 0, **k)) for i in range(4)) \
        + ''.join(line(P(0, j, 0, **k), P(3, j, 0, **k)) for j in range(4))
    diag = line(P(0, 0, 0, **k), P(3, 3, 0, **k), True) + line(P(3, 0, 0, **k), P(0, 3, 0, **k), True)
    return svg(g + diag + box(1, 1, 0, 1, 1, 1.6, **k))

ART = {'01': persona(), '02': competitors(), '03': audit(), '04': pugh()}

def ghost(x, y, z, w, d, h, **k):
    """A box drawn only in construction lines: something that does not exist yet."""
    p = lambda a, b, c: P(x + a, y + b, z + c, **k)
    v = [p(a, b, c) for a, b, c in [(0, 0, 0), (w, 0, 0), (w, d, 0), (0, d, 0), (0, 0, h), (w, 0, h), (w, d, h), (0, d, h)]]
    edges = [(0, 1), (1, 2), (2, 3), (3, 0), (4, 5), (5, 6), (6, 7), (7, 4), (0, 4), (1, 5), (2, 6), (3, 7)]
    return ''.join(line(v[i], v[j], True) for i, j in edges)

def ship():
    # Three refinements, three plates stacked into one structure.
    k = dict(s=24)
    plates = ''.join(box(0, 0, z, 3, 3, .2, **k) for z in (0, 1.1, 2.2))
    guides = ''.join(line(P(a, b, 0, **k), P(a, b, 2.4, **k), True) for a, b in [(0, 3), (3, 3), (3, 0)])
    return svg(guides + plates)

def revisit():
    # Three known kinds of identity, and one that fits none of them.
    k = dict(s=24)
    known = ''.join(box(x, 0, 0, 1, 1, 1, **k) for x in (0, 1.3, 2.6))
    return svg(known + ghost(1.3, 2.2, 0, 1, 1, 1, **k) + line(P(-0.4, 1.6, 0, **k), P(4, 1.6, 0, **k), True))

ART.update({'n1': ship(), 'n2': revisit()})
