#!/usr/bin/env python3
"""Writes the small demo library used for store and README screenshots.

Usage: scripts/demo/make_demo_library.py <folder>    (a new folder; an existing one is refused)
"""
import pathlib, re, shutil, sys

root = pathlib.Path(sys.argv[1])
template_dir = pathlib.Path(__file__).resolve().parents[2] / "Resources/LibraryTemplate"
root.mkdir(parents=True)
for item in ("_assets", "_template.html", "Welcome to LahLah Wiki"):
    source = template_dir / item
    (shutil.copytree if source.is_dir() else shutil.copy)(source, root / item)
head = (template_dir / "_template.html").read_text().split("</head>")[0]


def page(path, title, summary, body, tags="", eyebrow=None):
    parts = path.split("/")
    crumbs = "".join(f'<a href="{"../" * (len(parts) - 2 - i)}index.html">{re.sub(r"^[0-9]+ ", "", p)}</a><span>›</span>' for i, p in enumerate(parts[:-1]))
    if parts[-1] == "index.html":
        crumbs = "".join(crumbs.split("<a ")[:-1] and ["<a " + c for c in crumbs.split("<a ")[1:-1]])
    h = head.replace("Page Title", title.replace("'", "&#39;")).replace("One-sentence summary of this page.", summary).replace('name="tags" content=""', f'name="tags" content="{tags}"')
    file = root / path
    file.parent.mkdir(parents=True, exist_ok=True)
    eyebrow = eyebrow or (re.sub(r"^[0-9]+ ", "", parts[-2]) if len(parts) > 2 else "Topic")
    file.write_text(f'{h}</head>\n<body>\n<main>\n<nav class="crumbs">{crumbs}<span>{title}</span></nav>\n<div class="eyebrow">{eyebrow}</div>\n<h1>{title}</h1>\n<p class="lede">{summary}</p>\n{body}\n</main>\n</body>\n</html>\n')


def cards(*items):
    return '<div class="grid">' + "".join(f'<a class="card" href="{h}"><h3>{t}</h3><p>{p}</p></a>' for h, t, p in items) + "</div>"


page("Linear Algebra/index.html", "Linear Algebra", "Maps that respect addition and scaling, and the directions they keep.",
     cards(("01%20Eigenvalues/eigenvectors.html", "Directions a map keeps", "Turn a vector until the map only stretches it."),
           ("01%20Eigenvalues/spectral-theorem.html", "The spectral theorem", "Why symmetric maps always have enough of those directions."),
           ("02%20Structure/rank-nullity.html", "Rank and nullity", "What a map loses and what it keeps must add up.")), "math, algebra")
page("Linear Algebra/01 Eigenvalues/index.html", "Eigenvalues", "Where a map acts like a number.", cards(("eigenvectors.html", "Directions a map keeps", ""), ("spectral-theorem.html", "The spectral theorem", "")), "math")
page("Linear Algebra/01 Eigenvalues/eigenvectors.html", "Directions a map keeps", "Most vectors turn when a map acts on them. A few are only stretched, and they explain the map.", r"""
<style>
.lab { background: var(--surface); border: 1px solid var(--line); border-radius: var(--radius); padding: 14px; margin: 0 0 22px; }
.lab svg { display: block; width: 100%; max-width: 420px; margin: 0 auto; }
.lab input { width: 100%; accent-color: var(--accent); }
.lab output { display: block; text-align: center; font-weight: 600; min-height: 1.7em; }
</style>
<div class="lab">
<svg viewBox="-3.4 -3.1 6.8 6.2" role="img" aria-label="A vector on the unit circle and its image under the matrix">
  <g stroke="var(--line)" stroke-width=".02"><path d="M-3.4 0H3.4M0 -3.1V3.1"/></g>
  <circle r="1" fill="none" stroke="var(--muted)" stroke-width=".025" stroke-dasharray=".08 .07"/>
  <ellipse rx="3" ry="1" transform="rotate(-45)" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width=".03" fill-opacity=".55"/>
  <g stroke="var(--ok)" stroke-width=".03" stroke-dasharray=".12 .09"><path d="M-2.4 2.4L2.4 -2.4M-1.4 -1.4L1.4 1.4"/></g>
  <line id="av" stroke="var(--accent)" stroke-width=".09" stroke-linecap="round"/><circle id="avd" r=".12" fill="var(--accent)"/>
  <line id="v" stroke="var(--ink)" stroke-width=".09" stroke-linecap="round"/><circle id="vd" r=".12" fill="var(--ink)"/>
</svg>
<input id="angle" type="range" min="0" max="180" value="45" aria-label="Angle of the vector">
<output id="says"></output>
</div>
<p>Take \(A=\begin{pmatrix}2&1\\1&2\end{pmatrix}\). It sends the unit circle to an ellipse. Drag to turn \(v\): on the green lines, \(Av\) stays on the same line.</p>
\[ Av=\lambda v \iff \det(A-\lambda I)=0 \iff \lambda\in\{1,\,3\} \]
<div class="callout tip"><strong>What it buys you</strong>In the basis of kept directions the map is diagonal, so \(A^n\) costs no more than \(3^n\) and \(1^n\).</div>
<h2>Open question</h2>
<p>A rotation keeps no real direction. Where did they go? See [[The spectral theorem|symmetric maps]] and [[Spin one half]].</p>
<script>
const $ = id => document.getElementById(id);
function draw() {
  const t = $("angle").value * Math.PI / 180, x = Math.cos(t), y = Math.sin(t), X = 2 * x + y, Y = x + 2 * y;
  for (const [l, d, a, b] of [["v", "vd", x, y], ["av", "avd", X, Y]]) { $(l).setAttribute("x2", a); $(l).setAttribute("y2", -b); $(d).setAttribute("cx", a); $(d).setAttribute("cy", -b); }
  const turn = Math.abs(Math.atan2(x * Y - y * X, x * X + y * Y)) * 180 / Math.PI;
  $("says").textContent = turn < 1 ? "Kept direction: stretched by " + Math.hypot(X, Y).toFixed(0) : "Turned by " + turn.toFixed(0) + "°";
}
$("angle").oninput = draw; draw();
</script>""", "math, algebra, eigenvalues")
page("Linear Algebra/01 Eigenvalues/spectral-theorem.html", "The spectral theorem", "A symmetric map is a sum of projections, each scaled by its own number.", r"""
<h2>The statement</h2>
<p>If \(A=A^{\mathsf T}\), there is an orthonormal basis \(q_1,\dots,q_n\) with</p>
\[ A=\sum_{i=1}^{n}\lambda_i\,q_i q_i^{\mathsf T},\qquad \lambda_i\in\mathbb{R}. \]
<div class="callout"><strong>Why it must hold</strong>If \(A\) keeps \(q\), it also keeps everything perpendicular to \(q\): \(\langle Ax,q\rangle=\langle x,Aq\rangle=\lambda\langle x,q\rangle=0\). So you can peel off one direction at a time.</div>
<h2>Where it returns</h2>
<ul><li>[[Directions a map keeps]] shows the two-dimensional case.</li><li>Every measurable quantity in [[Spin one half|quantum mechanics]] is a map of this kind.</li></ul>""", "math, algebra, eigenvalues")
page("Linear Algebra/02 Structure/index.html", "Structure", "Kernels, images and what survives.", cards(("rank-nullity.html", "Rank and nullity", "")), "math")
page("Linear Algebra/02 Structure/rank-nullity.html", "Rank and nullity", "What a map loses and what it keeps must add up.", r"\[ \dim V=\dim\ker T+\dim\operatorname{im}T \]<p>Compare [[Directions a map keeps]].</p>", "math, algebra")
page("Quantum Mechanics/index.html", "Quantum Mechanics", "States are directions, measurements are symmetric maps.", cards(("01%20Spin/spin-half.html", "Spin one half", "The smallest quantum system, and a linear algebra problem.")), "physics")
page("Quantum Mechanics/01 Spin/index.html", "Spin", "Two outcomes, many directions.", cards(("spin-half.html", "Spin one half", "")), "physics")
page("Quantum Mechanics/01 Spin/spin-half.html", "Spin one half", "The smallest quantum system is a linear algebra problem.", r"\[ \sigma_x=\begin{pmatrix}0&1\\1&0\end{pmatrix} \]<p>Its kept directions are the outcomes: see [[The spectral theorem]].</p>", "physics, eigenvalues")
print("demo library:", root)
