/* Algoritma PCD manual pada array RGBA (tanpa library / filter CSS) */
const P = {};
P.cl = v => (v < 0 ? 0 : v > 255 ? 255 : v);
P.gray = (r, g, b, m) => m === 'avg' ? (r + g + b) / 3 : m === 'desat' ? (Math.max(r, g, b) + Math.min(r, g, b)) / 2 : .299 * r + .587 * g + .114 * b;
P.hsv = (r, g, b) => { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; let h = 0;
  if (d) h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return [h * 60, mx ? d / mx : 0, mx]; };
P.ycc = (r, g, b) => [.299 * r + .587 * g + .114 * b, 128 - .168736 * r - .331264 * g + .5 * b, 128 + .5 * r - .418688 * g - .081312 * b];
P.hist = (d, ch) => { const h = new Array(256).fill(0); for (let i = 0; i < d.length; i += 4) h[Math.round(ch < 3 ? d[i + ch] : P.gray(d[i], d[i + 1], d[i + 2]))]++; return h; };
P.cdf = h => { let s = 0; const n = h.reduce((a, b) => a + b, 0); return h.map(v => (s += v) / n); };
P.adaptive = (g, w, h, win, c) => { const W = w + 1, I = new Float64Array(W * (h + 1)), r = win >> 1, o = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) { let row = 0; for (let x = 0; x < w; x++) { row += g[y * w + x]; I[(y + 1) * W + x + 1] = I[y * W + x + 1] + row; } }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const x0 = Math.max(0, x - r), x1 = Math.min(w, x + r + 1), y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1);
    o[y * w + x] = g[y * w + x] > (I[y1 * W + x1] - I[y0 * W + x1] - I[y1 * W + x0] + I[y0 * W + x0]) / ((x1 - x0) * (y1 - y0)) - c ? 1 : 0; } return o; };
/* Morfologi: structuring element (offset) + erosion/dilation biner */
P.se = (shape, size) => { const r = size >> 1, o = []; for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
  if (shape === 'cross' && i && j) continue; if (shape === 'diamond' && Math.abs(i) + Math.abs(j) > r) continue; o.push([i, j]); } return o; };
P.morph = (m, w, h, se, dil) => { const o = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let hit = dil ? 0 : 1;
    for (const [i, j] of se) { const xx = x + i, yy = y + j, v = xx < 0 || yy < 0 || xx >= w || yy >= h ? 0 : m[yy * w + xx]; if (dil ? v : !v) { hit = dil ? 1 : 0; break; } }
    o[y * w + x] = hit; } return o; };
