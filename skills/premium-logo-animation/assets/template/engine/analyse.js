// Measures any logo (SVG or PNG): shape, container, colours, stroke width, and a route through its longest stroke.
// Output: build/<film>/logo.json, field.bin (distance fields), plate.png (the exact final frame), logo-check.png.
const S = 68, N = 2048;                                   // the fields cover 68 x 68 logo units in 2048 x 2048 cells
const lum = (c) => .2126 * (c[0] / 255) ** 2.2 + .7152 * (c[1] / 255) ** 2.2 + .0722 * (c[2] / 255) ** 2.2;
const hex = (c) => "#" + c.slice(0, 3).map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const far = (d, k, c) => Math.hypot(d[k] - c[0], d[k + 1] - c[1], d[k + 2] - c[2]);
const canvas = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return [c, c.getContext("2d", { willReadFrequently: true })]; };
const median = (a) => a.sort((p, q) => p - q)[a.length >> 1];

async function load(url) {
  let src = url, warn = [];
  if (/\.svg$/i.test(url)) {
    const doc = new DOMParser().parseFromString(await (await fetch(url)).text(), "image/svg+xml"), e = doc.documentElement;
    if (e.querySelector("text")) warn.push("The SVG contains live text. Convert it to outlines, or the letters may be drawn in the wrong font.");
    const vb = (e.getAttribute("viewBox") || `0 0 ${parseFloat(e.getAttribute("width")) || 100} ${parseFloat(e.getAttribute("height")) || 100}`).trim().split(/[\s,]+/).map(Number);
    // artwork that reaches past the edge of the file is cut off, which is easy to miss until the film is finished
    try { const live = document.importNode(e, true); live.style.cssText = "position:absolute;left:-9999px;width:1000px;height:1000px"; document.body.append(live); const g = live.getBBox(), m = .01 * Math.max(vb[2], vb[3]); live.remove(); if (g.width && (g.x < vb[0] - m || g.y < vb[1] - m || g.x + g.width > vb[0] + vb[2] + m || g.y + g.height > vb[1] + vb[3] + m) && !e.querySelector("clipPath,mask")) warn.push("Part of the artwork lies outside the SVG's viewBox and is cut off. Compare logo-check.png with the real logo, and ask for a corrected file if something is missing."); } catch { }
    const k = 4096 / Math.max(vb[2], vb[3]);                // give it a large size so it is drawn sharply
    e.setAttribute("viewBox", vb.join(" ")); e.setAttribute("width", vb[2] * k); e.setAttribute("height", vb[3] * k);
    src = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(doc)], { type: "image/svg+xml" }));
  }
  const im = new Image(); im.src = src; await im.decode();
  if (Math.max(im.naturalWidth, im.naturalHeight) < 700) warn.push(`The image is only ${im.naturalWidth} x ${im.naturalHeight}. Use an SVG, or a PNG of 2000 px or more, or close-ups will look soft.`);
  return { im, warn };
}

// exact distance transform (Felzenszwalb), with soft edges respected
function edt(f, n) {
  const v = new Int32Array(n), z = new Float64Array(n + 1), g = new Float64Array(n), out = f;
  const line = (o, st) => {
    let k = 0; v[0] = 0; z[0] = -1e20; z[1] = 1e20; for (let q = 0; q < n; q++) g[q] = out[o + q * st];
    for (let q = 1; q < n; q++) { let s; do { const r = v[k]; s = (g[q] - g[r] + q * q - r * r) / (q - r) / 2; } while (s <= z[k] && --k > -1); k++; v[k] = q; z[k] = s; z[k + 1] = 1e20; }
    for (let q = 0, j = 0; q < n; q++) { while (z[j + 1] < q) j++; const r = v[j]; out[o + q * st] = g[r] + (q - r) ** 2; }
  };
  for (let x = 0; x < n; x++) line(x, n); for (let y = 0; y < n; y++) line(y * n, 1); return out;
}
/** Signed distance in cells: negative inside. a = coverage 0..1 */
function signed(a, n) {
  const o = new Float64Array(n * n), i = new Float64Array(n * n);
  for (let k = 0; k < a.length; k++) { const c = a[k]; o[k] = c >= .999 ? 0 : c <= .001 ? 1e14 : Math.max(0, .5 - c) ** 2; i[k] = c >= .999 ? 1e14 : c <= .001 ? 0 : Math.max(0, c - .5) ** 2; }
  edt(o, n); edt(i, n); const d = new Float32Array(n * n); for (let k = 0; k < d.length; k++) d[k] = Math.sqrt(o[k]) - Math.sqrt(i[k]);
  // distances from pixels ripple slightly along slanted edges, which shows as stripes in polished metal; a blur of two cells (0.07 units) removes it
  const w = [-4, -3, -2, -1, 0, 1, 2, 3, 4].map((x) => Math.exp(-x * x / 8)), sum = w.reduce((p, q) => p + q), t = new Float32Array(n * n), at = (x) => x < 0 ? 0 : x > n - 1 ? n - 1 : x;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let v = 0; for (let j = 0; j < 9; j++) v += w[j] * d[y * n + at(x + j - 4)]; t[y * n + x] = v / sum; }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let v = 0; for (let j = 0; j < 9; j++) v += w[j] * t[at(y + j - 4) * n + x]; d[y * n + x] = v / sum; }
  return d;
}

class Heap { a = []; push(k, v) { const a = this.a; a.push([v, k]); let i = a.length - 1; while (i) { const p = (i - 1) >> 1; if (a[p][0] <= a[i][0]) break;[a[p], a[i]] = [a[i], a[p]]; i = p; } } pop() { const a = this.a, t = a[0], e = a.pop(); if (a.length) { a[0] = e; let i = 0; for (; ;) { let c = 2 * i + 1; if (c >= a.length) break; if (c + 1 < a.length && a[c + 1][0] < a[c][0]) c++; if (a[i][0] <= a[c][0]) break;[a[c], a[i]] = [a[i], a[c]]; i = c; } } return t; } }

async function analyse(cfg, W, H) {
  const { im, warn } = await load("/" + cfg.logo), iw = im.naturalWidth, ih = im.naturalHeight;
  // 1. first look, small: where is the artwork, and does it sit in a container?
  const n = 1024, k0 = n * .96 / Math.max(iw, ih), [c0, x0] = canvas(n, n); x0.drawImage(im, (n - iw * k0) / 2, (n - ih * k0) / 2, iw * k0, ih * k0);
  const d = x0.getImageData(0, 0, n, n).data, cov = new Float32Array(n * n); let area = 0; for (let i = 0; i < cov.length; i++) { cov[i] = d[i * 4 + 3] / 255; area += cov[i] > .5; }
  if (!area) throw new Error("The logo file is empty");
  const sd = signed(cov, n), ring = [[], [], []]; for (let i = 0; i < sd.length; i++) if (sd[i] < -3 && sd[i] > -14) for (let c = 0; c < 3; c++) ring[c].push(d[i * 4 + c]);
  const base = ring.map(median); let same = 0, seen = 0, other = 0; 
  for (let i = 0; i < sd.length; i++) { if (sd[i] < -3 && sd[i] > -14) { seen++; same += far(d, i * 4, base) < 60; } if (cov[i] > .9) { const f = far(d, i * 4, base); if (f > 70) other++; } }
  let box = [1e9, 1e9, -1e9, -1e9]; for (let i = 0; i < cov.length; i++) if (cov[i] > .5) { const x = i % n, y = (i / n) | 0; box = [Math.min(box[0], x), Math.min(box[1], y), Math.max(box[2], x + 1), Math.max(box[3], y + 1)]; }
  const fillRatio = area / ((box[2] - box[0]) * (box[3] - box[1])), flat = same / seen > .9 && other / area > .02, want = cfg.container || "auto";
  // a plain white or black sheet with square corners that covers the whole file is paper, not part of the logo
  const sheet = flat && fillRatio > .985 && box[2] - box[0] > iw * k0 * .985 && box[3] - box[1] > ih * k0 * .985, plain = Math.max(...base) - Math.min(...base) < 24 && (lum(base) > .75 || lum(base) < .02);
  if (want === "auto" && sheet) warn.push(plain ? `The file has a plain ${hex(base)} sheet behind the logo. It was treated as background, not as part of the logo. If it is part of the logo, set "container": "container".` : `The logo sits on a ${hex(base)} rectangle that fills the file. It was treated as part of the logo. If it is only a background, set "container": "background".`);
  const back = want === "background" || (want === "auto" && sheet && plain), boxed = back || want === "container" || cfg.mark || (want === "auto" && flat && fillRatio > .6);
  if (!boxed && want === "auto" && fillRatio > .9) warn.push("The whole image reads as one solid shape. If the logo sits on a gradient or photo tile, set \"mark\" in film.config.json to the mark's colour.");
  const pick = cfg.mark && rgb(cfg.mark);
  /** How much of each pixel belongs to the mark, 0..1. Compared with the strongest colour nearby, so soft edges of every colour come out right. */
  const coverage = (d, w, h) => { const n = w * h, o = new Float32Array(n); if (!boxed) { for (let i = 0; i < n; i++) o[i] = d[i * 4 + 3] / 255; return o; }
    const f = new Float32Array(n), a = new Float32Array(n), b = new Float32Array(n), R = 3; for (let i = 0; i < n; i++) f[i] = d[i * 4 + 3] < 230 ? 0 : far(d, i * 4, pick || base);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let m = 0; for (let k = Math.max(0, x - R); k <= Math.min(w - 1, x + R); k++) m = Math.max(m, f[y * w + k]); a[y * w + x] = m; }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let m = 0; for (let k = Math.max(0, y - R); k <= Math.min(h - 1, y + R); k++) m = Math.max(m, a[k * w + x]); b[y * w + x] = m; }
    for (let i = 0; i < n; i++) { if (d[i * 4 + 3] < 230) continue; const v = b[i] < 42 ? 0 : f[i] / b[i], c = pick ? 1 - v : v; o[i] = c > .97 ? 1 : c < .03 ? 0 : c; } return o; };
  // 2. scale: a container fills 64 units; a bare mark fills 46, so there is always room around it
  if (back || !boxed) { box = [1e9, 1e9, -1e9, -1e9]; const mc = coverage(d, n, n); for (let i = 0; i < cov.length; i++) if (mc[i] > .5) { const x = i % n, y = (i / n) | 0; box = [Math.min(box[0], x), Math.min(box[1], y), Math.max(box[2], x + 1), Math.max(box[3], y + 1)]; } }
  const hasBox = boxed && !back, bw = (box[2] - box[0]) / k0, bh = (box[3] - box[1]) / k0, u = (hasBox ? 64 : 46) / Math.max(bw, bh);   // u = logo units per image pixel
  const cx = ((box[0] + box[2]) / 2 - (n - iw * k0) / 2) / k0, cy = ((box[1] + box[3]) / 2 - (n - ih * k0) / 2) / k0;
  // 3. the full-size fields
  const p = N / S, [c1, x1] = canvas(N, N); x1.imageSmoothingQuality = "high"; x1.translate(N / 2, N / 2); x1.scale(u * p, u * p); x1.translate(-cx, -cy); x1.drawImage(im, 0, 0);
  const e = x1.getImageData(0, 0, N, N).data, am = new Float32Array(N * N), as = new Float32Array(N * N), full = coverage(e, N, N), cols = new Map();
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const s = (y * N + x) * 4, t = (N - 1 - y) * N + x; am[t] = full[s >> 2]; as[t] = hasBox ? e[s + 3] / 255 : am[t]; if (am[t] > .97) { const q = (e[s] >> 4) * 256 + (e[s + 1] >> 4) * 16 + (e[s + 2] >> 4), v = cols.get(q) || [0, 0, 0, 0]; v[0] += e[s]; v[1] += e[s + 1]; v[2] += e[s + 2]; v[3]++; cols.set(q, v); } }
  const M = signed(am, N), Q = hasBox ? signed(as, N) : M, c = S / N; for (let i = 0; i < M.length; i++) M[i] *= c; if (hasBox) for (let i = 0; i < Q.length; i++) Q[i] *= c;
  const mk = (x, y) => M[Math.max(0, Math.min(N - 1, Math.round((y / S + .5) * N - .5))) * N + Math.max(0, Math.min(N - 1, Math.round((x / S + .5) * N - .5)))];
  // 4. measurements
  let hx = 0, hy = 0, mr = 0, deep = [0, 0, 0], total = 0; const med = [];
  for (let y = 4; y < N - 4; y += 3) for (let x = 4; x < N - 4; x += 3) { const v = M[y * N + x]; if (v > 0) continue; const X = (x + .5) * c - S / 2, Y = (y + .5) * c - S / 2; total++; hx = Math.max(hx, Math.abs(X)); hy = Math.max(hy, Math.abs(Y)); mr = Math.max(mr, Math.hypot(X, Y)); const s = v + .02 * Math.hypot(X, Y); if (s < deep[2]) deep = [X, Y, s]; if (v < -.12 && v <= M[y * N + x - 4] && v <= M[y * N + x + 4] && v <= M[(y - 4) * N + x] && v <= M[(y + 4) * N + x]) med.push(-v); }
  const stroke = med.length ? med.sort((a, b) => a - b)[Math.floor(med.length * .3)] : 1;
  // is the container a plain rounded box (which includes circles)? then use the exact formula
  let tile = { hw: 32, hh: 32, r: 14, exact: true };
  if (hasBox) { const hw = bw * u / 2, hh = bh * u / 2; let best = [1e9, 0]; for (let r = 0; r <= Math.min(hw, hh) + .01; r += .25) { let w = 0; for (let i = 0; i < 400; i++) { const a = i / 400 * 2 * Math.PI, X = Math.cos(a) * hw * .93, Y = Math.sin(a) * hh * .93, q = [Math.abs(X) - hw + r, Math.abs(Y) - hh + r], f = Math.hypot(Math.max(q[0], 0), Math.max(q[1], 0)) + Math.min(Math.max(...q), 0) - r, k = Math.round((Y / S + .5) * N - .5) * N + Math.round((X / S + .5) * N - .5); w = Math.max(w, Math.abs(f - Q[k])); } if (w < best[0]) best = [w, r]; } tile = { hw, hh, r: best[1], exact: best[0] < .45 }; }
  // 5. a coarse grid for travel: distance along the strokes, and the best ride through them
  const g = 340, w = S / g, C = new Float32Array(g * g); for (let y = 0; y < g; y++) for (let x = 0; x < g; x++) C[y * g + x] = -mk((x + .5) * w - S / 2, (y + .5) * w - S / 2);
  const N8 = []; for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) if (x || y) N8.push([x, y, Math.hypot(x, y) * w]);
  const walk = (from, cost) => { const D = new Float64Array(g * g).fill(1e9), P = new Int32Array(g * g).fill(-1), h = new Heap(); for (const [k, v] of from) { D[k] = v; h.push(k, v); } while (h.a.length) { const [v, k] = h.pop(); if (v > D[k]) continue; const x = k % g, y = (k / g) | 0; for (const [i, j, l] of N8) { const X = x + i, Y = y + j; if (X < 0 || Y < 0 || X >= g || Y >= g) continue; const m = Y * g + X; if (C[m] <= 0) continue; const q = v + l * cost(m); if (q < D[m] - 1e-5) { D[m] = q; P[m] = k; h.push(m, q); } } } return { D, P }; };
  const parts = [], mark = new Uint8Array(g * g); for (let k = 0; k < C.length; k++) if (C[k] > 0 && !mark[k]) { const { D } = walk([[k, 0]], () => 1), m = []; D.forEach((v, i) => { if (v < 1e9) { m.push(i); mark[i] = 1; } }); if (m.length > 12) parts.push(m); }
  const farthest = (D) => { let b = 0, v = -1; D.forEach((q, i) => { if (q < 1e9 && q > v) { v = q; b = i; } }); return [b, v]; };
  let ride = null; for (const m of parts) { const [a] = farthest(walk([[m[0], 0]], () => 1).D), [b, len] = farthest(walk([[a, 0]], () => 1).D); if (!ride || len > ride.len) ride = { a, b, len }; }
  const pos = (k) => [((k % g) + .5) * w - S / 2, (((k / g) | 0) + .5) * w - S / 2]; let route;
  if (cfg.route) route = cfg.route; else {
    let a = ride.a, b = ride.b; if (pos(a)[0] > pos(b)[0]) [a, b] = [b, a]; const { P } = walk([[a, 0]], (m) => (C[m] + .15) ** -1.6), L = []; for (let k = b; k >= 0; k = P[k]) L.push(k); L.reverse();
    const mid = median(L.map((k) => C[k])); while (L.length > 8 && C[L[0]] < .85 * mid) L.shift(); while (L.length > 8 && C[L[L.length - 1]] < .85 * mid) L.pop(); route = L.map(pos); }
  let len = 0; for (let i = 1; i < route.length; i++) len += Math.hypot(route[i][0] - route[i - 1][0], route[i][1] - route[i - 1][1]); const wide = median(route.map(([x, y]) => Math.max(.05, -mk(x, y))));
  // travel distance from the route's end; separate parts continue from the nearest part already reached
  const cell = ([x, y]) => Math.floor((y / S + .5) * g) * g + Math.floor((x / S + .5) * g); let end = cell(route[route.length - 1]); if (C[end] <= 0) end = cell(route[route.length - 1].map((v) => v * .98)); let from = [[C[end] > 0 ? end : ride.b, 0]], G = walk(from, () => 1).D;
  for (; ;) { let best = null; for (const m of parts) if (G[m[0]] >= 1e9) for (let i = 0; i < m.length; i += Math.max(1, m.length >> 5)) for (let o = 0; o < g * g; o += 37) if (G[o] < 1e9) { const l = Math.hypot(m[i] % g - o % g, ((m[i] / g) | 0) - ((o / g) | 0)) * w; if (!best || l < best[0]) best = [l, m[i], G[o] + l]; } if (!best) break; from.push([best[1], best[2]]); G = walk(from, () => 1).D; }
  let gmax = 0; G.forEach((v) => { if (v < 1e9) gmax = Math.max(gmax, v); });
  for (let r = 0; r < 12; r++) { const E = G.slice(); for (let j = 1; j < g - 1; j++) for (let i = 1; i < g - 1; i++) { const k = j * g + i; if (E[k] > 1e8) { let m = 1e9; for (const o of [1, -1, g, -g]) m = Math.min(m, E[k + o]); if (m < 1e8) G[k] = m + w * .5; } } } for (let i = 0; i < G.length; i++) G[i] = Math.min(G[i], 400);
  // 6. colours, final size, final background
  const colors = [...cols.values()].sort((a, b) => b[3] - a[3]).slice(0, 5).filter((v, i, a) => v[3] > a[0][3] * .03).map((v) => hex([v[0] / v[3], v[1] / v[3], v[2] / v[3]])), sil = hasBox ? base : rgb(colors[0] || "#000000"), light = lum(sil) > .45;
  const end_ = cfg.end && cfg.end !== "auto" ? cfg.end : back ? hex(base) : light ? "#0a0a0a" : "#ffffff";
  const wideHalf = hasBox ? tile.hw : hx, room = .70 * 32 * W / H / wideHalf;     // never wider than 70% of the frame, which matters in vertical films
  const fill = cfg.size || Math.min(room, hasBox ? .60 : Math.min(1.25, .70 * Math.sqrt(46 * 46 / (4 * hx * hy)))), px = fill * H / 64;     // px = screen pixels per logo unit in the final frame
  const [cp, xp] = canvas(W, H); xp.fillStyle = end_; xp.fillRect(0, 0, W, H); xp.imageSmoothingQuality = "high";
  // a "background" logo may be a non-transparent image, so only its mark is copied
  if (back) { const [cq, xq] = canvas(W, H); xq.imageSmoothingQuality = "high"; xq.translate(W / 2, H / 2); xq.scale(u * px, u * px); xq.translate(-cx, -cy); xq.drawImage(im, 0, 0); const q = xq.getImageData(0, 0, W, H), a = coverage(q.data, W, H); for (let i = 0; i < a.length; i++) q.data[i * 4 + 3] = a[i] > 0 ? Math.max(1, 255 * Math.min(1, a[i] * 1.0)) : 0; xq.putImageData(q, 0, 0); xp.drawImage(cq, 0, 0); }
  else { xp.save(); xp.translate(W / 2, H / 2); xp.scale(u * px, u * px); xp.translate(-cx, -cy); xp.drawImage(im, 0, 0); xp.restore(); }
  if (stroke < .8) warn.push(`The strokes are thin (about ${(stroke * 2).toFixed(1)} units of 64). Prefer a bolder cut of the logo, or its symbol without the small text.`);
  if (cfg.route === undefined && (len < 40 || wide < .9)) warn.push(`The longest stroke is ${len.toFixed(0)} units long and ${(wide * 2).toFixed(1)} wide: too short or thin for a camera to travel along. Look for an idea in the whole shape instead.`);
  if (parts.length > 14) warn.push(`The mark has ${parts.length} separate parts. Consider animating the symbol alone and bringing the name in at the end.`);
  const pieces_ = parts.map((m) => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const k of m) { const x = (k % g + .5) / g * S - S / 2, y = (((k / g) | 0) + .5) / g * S - S / 2; a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); } return { at: [+((a + c) / 2).toFixed(1), +((b + d) / 2).toFixed(1)], size: [+(c - a).toFixed(1), +(d - b).toFixed(1)] }; }); const order = parts.map((_, i) => i).sort((p, q) => pieces_[p].at[0] - pieces_[q].at[0]), pieces = order.map((i) => pieces_[i]);
  // for every cell of the grid, the nearest part (0 = leftmost), so parts can move on their own
  const L = new Float32Array(g * g).fill(-1); let edge = []; order.forEach((i, n) => parts[i].forEach((k) => { L[k] = n; edge.push(k); })); while (edge.length) { const next = []; for (const k of edge) { const x = k % g, y = (k / g) | 0; for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + i, Y = y + j; if (X < 0 || Y < 0 || X >= g || Y >= g || L[Y * g + X] >= 0) continue; L[Y * g + X] = L[k]; next.push(Y * g + X); } } edge = next; }
  const info = { logo: cfg.logo, container: hasBox, tile, hx, hy, mr, stroke, deep: deep.slice(0, 2), parts: parts.length, pieces, gmax, route: route.map((q) => q.map((v) => +v.toFixed(3))), routeLength: len, routeWidth: wide, fill, colors, silhouette: hex(sil), end: end_, endIsDark: lum(rgb(end_)) < .2, W, H, warnings: warn };
  // 7. a picture to check by eye: mark, container edge, route, deepest point
  const [cc, xc] = canvas(900, 900), id = xc.createImageData(900, 900); for (let y = 0; y < 900; y++) for (let x = 0; x < 900; x++) { const i = Math.floor((1 - (y + .5) / 900) * N) * N + Math.floor((x + .5) / 900 * N), v = M[i] < 0 ? 25 : hasBox && Q[i] < 0 ? 205 : 245, o = (y * 900 + x) * 4; id.data.set([v, v, v, 255], o); } xc.putImageData(id, 0, 0); const at = ([x, y]) => [(x / S + .5) * 900, (.5 - y / S) * 900]; xc.strokeStyle = "#ff3e8e"; xc.lineWidth = 5; xc.beginPath(); route.forEach((q, i) => xc[i ? "lineTo" : "moveTo"](...at(q))); xc.stroke(); xc.fillStyle = "#c8f542"; xc.beginPath(); xc.arc(...at(deep), 8, 0, 7); xc.fill();
  const send = async (name, body) => { const r = await fetch(`/save/${name}`, { method: "POST", body }); if (!r.ok) throw new Error("could not save " + name); }, png = (c) => new Promise((ok) => c.toBlob(ok, "image/png"));
  await send("field.bin", new Blob([M, Q, Float32Array.from(G), L])); await send("plate.png", await png(cp)); await send("logo-check.png", await png(cc)); await send("logo.json", JSON.stringify(info)); return info;
}
window.analyse = analyse; window.isReady = true;
