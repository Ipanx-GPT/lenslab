const $ = id => document.getElementById(id), cA = $('cA'), cO = $('cO'), cB = $('cB');
let A = null, B = null, tab = 'Konversi Warna', fid = null, timer;
const S = (k, l, o) => ({ k, l, t: 's', o }), R = (k, l, min, max, v, st = 1) => ({ k, l, t: 'r', min, max, v, st });

const out = (n, fn) => { const o = new Uint8ClampedArray(n); fn(o); return o; };
const G = (d, f) => out(d.length, o => { for (let i = 0; i < d.length; i += 4) { o[i] = o[i + 1] = o[i + 2] = f(d[i], d[i + 1], d[i + 2], i); o[i + 3] = 255; } });
const mono = g => out(g.length * 4, o => g.forEach((v, i) => { o[i * 4] = o[i * 4 + 1] = o[i * 4 + 2] = v ? 255 : 0; o[i * 4 + 3] = 255; }));
const mat = (a, b) => `A=${a}, B=${b}`;

const F = {
 gray: { tab: 'Konversi Warna', n: 'RGB ke Grayscale', p: [], th: 'Grayscale mereduksi 3 kanal menjadi 1 intensitas. Luminance memakai bobot persepsi mata: Y=0.299R+0.587G+0.114B.', run: c => ({ d: G(c.A, (r, g, b) => P.gray(r, g, b)) }) },
 bin: { tab: 'Konversi Warna', n: 'RGB ke Biner', p: [R('t', 'Threshold', 0, 255, 128)], th: 'Biner: piksel gray > T menjadi putih (1), selain itu hitam (0).', run: c => ({ d: G(c.A, (r, g, b) => (P.gray(r, g, b) > c.p.t ? 255 : 0)) }) },
 hsv: { tab: 'Konversi Warna', n: 'RGB ke HSV', p: [S('c', 'Kanal ditampilkan', [['0', 'H (Hue)'], ['1', 'S (Saturation)'], ['2', 'V (Value)']])], th: 'V=max(R,G,B); S=(max-min)/max; H dari sudut pada lingkaran warna (0-360). Kanal ditampilkan sebagai gray.',
   run: c => ({ d: G(c.A, (r, g, b) => { const h = P.hsv(r, g, b), k = +c.p.c; return k ? h[k] * 255 : h[0] / 360 * 255; }) }) },
 ycc: { tab: 'Konversi Warna', n: 'RGB ke YCbCr', p: [S('c', 'Kanal ditampilkan', [['0', 'Y (Luma)'], ['1', 'Cb'], ['2', 'Cr']])], th: 'Y=0.299R+0.587G+0.114B; Cb=128-0.1687R-0.3313G+0.5B; Cr=128+0.5R-0.4187G-0.0813B.',
   run: c => ({ d: G(c.A, (r, g, b) => P.cl(P.ycc(r, g, b)[+c.p.c])) }) },
 ar: { tab: 'Operasi Piksel', n: 'Aritmetika (A dan B)', p: [S('op', 'Operasi', [['add', 'Penjumlahan'], ['sub', 'Pengurangan'], ['mul', 'Perkalian'], ['div', 'Pembagian']])],
   th: 'Dilakukan per piksel per kanal dengan clamping 0-255. Perkalian: A*B/255. Pembagian: A/(B+1)*128 (dinormalkan).',
   run: c => ({ d: out(c.A.length, o => { for (let i = 0; i < o.length; i++) { if (i % 4 === 3) { o[i] = 255; continue; } const a = c.A[i], b = c.B[i], q = c.p.op;
     o[i] = P.cl(q === 'add' ? a + b : q === 'sub' ? a - b : q === 'mul' ? a * b / 255 : a / (b + 1) * 128); } }) }) },
 lg: { tab: 'Operasi Piksel', n: 'Logika (A dan B)', p: [S('op', 'Operasi', [['and', 'AND'], ['or', 'OR'], ['xor', 'XOR'], ['not', 'NOT (hanya A)']])],
   th: 'Operasi bitwise pada nilai 8-bit tiap kanal. NOT membalik semua bit (255-v).',
   run: c => ({ d: out(c.A.length, o => { for (let i = 0; i < o.length; i++) { if (i % 4 === 3) { o[i] = 255; continue; } const a = c.A[i], b = c.B[i], q = c.p.op;
     o[i] = q === 'and' ? a & b : q === 'or' ? a | b : q === 'xor' ? a ^ b : ~a & 255; } }) }) },
 it: { tab: 'Operasi Piksel', n: 'Intensitas', p: [R('bri', 'Brightness', -100, 100, 0), R('con', 'Contrast', -100, 100, 0), S('neg', 'Image negative', [['0', 'Mati'], ['1', 'Aktif']])],
   th: "Brightness: v+b. Contrast: f(v-128)+128 dengan f=259(C+255)/(255(259-C)). Negatif: 255-v.",
   run: c => { const k = c.p.con, f = 259 * (k + 255) / (255 * (259 - k)); return { d: out(c.A.length, o => { for (let i = 0; i < o.length; i++) { if (i % 4 === 3) { o[i] = 255; continue; } const v = P.cl(f * (c.A[i] - 128) + 128 + c.p.bri); o[i] = c.p.neg === '1' ? 255 - v : v; } }) }; } },
 th: { tab: 'Operasi Piksel', n: 'Ambang (Global / Adaptive)', p: [S('md', 'Mode', [['g', 'Global'], ['a', 'Adaptive mean']]), R('t', 'T global', 0, 255, 128), R('w', 'Jendela adaptive', 3, 51, 15, 2), R('k', 'Konstanta C', -20, 40, 8)],
   th: 'Global: gray > T. Adaptive: gray > mean lokal(jendela) - C, dihitung dengan integral image sehingga tahan pencahayaan tidak merata.',
   run: c => { const g = new Uint8ClampedArray(c.w * c.h); for (let i = 0; i < g.length; i++) g[i] = P.gray(c.A[i * 4], c.A[i * 4 + 1], c.A[i * 4 + 2]);
     return { d: mono(c.p.md === 'g' ? g.map(v => (v > c.p.t ? 1 : 0)) : P.adaptive(g, c.w, c.h, c.p.w, c.p.k)) }; } },
 ha: { tab: 'Histogram', n: 'Analisis histogram', p: [S('md', 'Jenis', [['gray', 'Grayscale'], ['rgb', 'RGB'], ['norm', 'Ternormalisasi (probabilitas)']])],
   th: 'Histogram h(i) = jumlah piksel berintensitas i. Normalisasi: p(i)=h(i)/(W*H) sehingga total = 1.',
   run: c => { const n = c.w * c.h, H = k => P.hist(c.A, k), nm = h => h.map(v => v / n);
     const hs = c.p.md === 'rgb' ? [['R', H(0), '#e33'], ['G', H(1), '#2a2'], ['B', H(2), '#35e']] : c.p.md === 'norm' ? [['Gray ternormalisasi', nm(H(3)), '#555']] : [['Gray', H(3), '#555']];
     return { d: c.A, hist: hs, info: 'Citra hasil sama dengan asli; fokus pada grafik histogram.' }; } },
 hs: { tab: 'Histogram', n: 'Histogram stretching', p: [],
   th: "Merentangkan [min,max] menjadi [0,255]: out=(v-min)/(max-min)*255. Persentil dipakai agar tidak peka terhadap outlier.",
   run: c => { const h = P.hist(c.A, 3), cd = P.cdf(h); let lo = h.findIndex(v => v), hi = 255 - [...h].reverse().findIndex(v => v); if (hi <= lo) hi = lo + 1;
     const d = G(c.A, (r, g, b) => P.cl((P.gray(r, g, b) - lo) / (hi - lo) * 255)); return { d, hist: [['Sebelum', h, '#555'], ['Sesudah', P.hist(d, 3), '#2f5bea']], info: `min=${lo}, max=${hi}` }; } },
 hm: { tab: 'Histogram', n: 'Histogram matching (ke citra B)', p: [],
   th: 'Specification: peta tiap level i ke j sehingga CDF_B(j) paling dekat CDF_A(i). Hasil berupa grayscale dengan sebaran mirip citra B.',
   run: c => { const hA = P.hist(c.A, 3), hB = P.hist(c.B, 3), ca = P.cdf(hA), cb = P.cdf(hB), lut = []; let j = 0;
     for (let i = 0; i < 256; i++) { while (j < 255 && cb[j] < ca[i]) j++; lut[i] = j; }
     const d = G(c.A, (r, g, b) => lut[Math.round(P.gray(r, g, b))]); return { d, hist: [['Asal (A)', hA, '#555'], ['Target (B)', hB, '#e33'], ['Hasil', P.hist(d, 3), '#2f5bea']] }; } },
 ge: { tab: 'Geometri', n: 'Translasi, rotasi, skala, flip', p: [R('tx', 'Translasi X (px)', -200, 200, 0), R('ty', 'Translasi Y (px)', -200, 200, 0), R('rot', 'Rotasi (derajat)', -180, 180, 0), R('s', 'Skala', .2, 3, 1, .05), S('f', 'Flip', [['n', 'Tanpa'], ['h', 'Horizontal'], ['v', 'Vertikal'], ['b', 'Keduanya']])],
   th: "Memakai inverse mapping: untuk tiap piksel tujuan dicari piksel sumbernya, lalu diambil nearest neighbor. x'=s*R(x-c)+c+t.",
   run: c => { const a = c.p.rot * Math.PI / 180, cs = Math.cos(a), sn = Math.sin(a), cx = c.w / 2, cy = c.h / 2, fx = 'hb'.includes(c.p.f) ? -1 : 1, fy = 'vb'.includes(c.p.f) ? -1 : 1;
     const d = out(c.A.length, o => { for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) { const dx = x - cx - c.p.tx, dy = y - cy - c.p.ty;
       const sx = Math.round(((cs * dx + sn * dy) / c.p.s) * fx + cx), sy = Math.round(((-sn * dx + cs * dy) / c.p.s) * fy + cy), q = (y * c.w + x) * 4;
       if (sx >= 0 && sy >= 0 && sx < c.w && sy < c.h) { const s = (sy * c.w + sx) * 4; o[q] = c.A[s]; o[q + 1] = c.A[s + 1]; o[q + 2] = c.A[s + 2]; } else o[q] = o[q + 1] = o[q + 2] = 255; o[q + 3] = 255; } });
     return { d, info: `rotasi ${c.p.rot} deg, skala ${c.p.s}, translasi (${c.p.tx}, ${c.p.ty}), flip: ${c.p.f}` }; } },
 mo: { tab: 'Morfologi', n: 'Erosion, Dilation, Opening, Closing', p: [R('t', 'Threshold biner', 0, 255, 128)], th: '',
   run: c => { const w = c.w, h = c.h, m = new Uint8Array(w * h); for (let i = 0; i < m.length; i++) m[i] = P.gray(c.A[i * 4], c.A[i * 4 + 1], c.A[i * 4 + 2]) > c.p.t ? 1 : 0;
     const se = P.se('square', 3), er = P.morph(m, w, h, se, 0), di = P.morph(m, w, h, se, 1), op = P.morph(er, w, h, se, 1), cl = P.morph(di, w, h, se, 0);
     const R4 = { er, di, op, cl }, nm = { er: 'Erosion', di: 'Dilation', op: 'Opening', cl: 'Closing' }, cnt = a => a.reduce((s, v) => s + v, 0);
     const info = `Structuring element: Square 3x3 (semua elemen 1)\nPiksel objek: erosion ${cnt(er)}, dilation ${cnt(di)}, opening ${cnt(op)}, closing ${cnt(cl)}`;
     const W = w * 2, d = new Uint8ClampedArray(W * h * 2 * 4), labels = []; Object.keys(R4).forEach((k, n) => { const ox = (n % 2) * w, oy = (n >> 1) * h; labels.push([nm[k], ox + 6, oy + 16]);
       for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const q = ((oy + y) * W + ox + x) * 4, v = R4[k][y * w + x] ? 255 : 0; d[q] = d[q + 1] = d[q + 2] = v; d[q + 3] = 255; } });
     return { d, w: W, h: h * 2, info, labels }; } }
};
const TABS = [...new Set(Object.values(F).map(f => f.tab))];

function loadImg(file, cb) { const i = new Image(); i.onload = () => cb(i); i.src = URL.createObjectURL(file); }
function setA(img) { const s = Math.min(1, 480 / img.width), w = Math.round(img.width * s), h = Math.round(img.height * s); cA.width = w; cA.height = h; cA.getContext('2d').drawImage(img, 0, 0, w, h);
  A = cA.getContext('2d').getImageData(0, 0, w, h); if (B) setB(B.img); run(); }
function setB(img) { cB.width = A.width; cB.height = A.height; const x = cB.getContext('2d'); x.drawImage(img, 0, 0, A.width, A.height); B = x.getImageData(0, 0, A.width, A.height); B.img = img; }
$('fa').onchange = e => e.target.files[0] && loadImg(e.target.files[0], setA);
$('fb').onchange = e => e.target.files[0] && A && loadImg(e.target.files[0], i => { setB(i); run(); });
function build() {
  $('tabs').innerHTML = ''; TABS.forEach(t => { const b = document.createElement('button'); b.textContent = t; b.className = t === tab ? 'on' : ''; b.onclick = () => { tab = t; fid = null; build(); }; $('tabs').append(b); });
  const ids = Object.keys(F).filter(k => F[k].tab === tab); if (!fid) fid = ids[0];
  $('feat').innerHTML = ids.map(k => `<option value="${k}" ${k === fid ? 'selected' : ''}>${F[k].n}</option>`).join('');
  $('params').innerHTML = F[fid].p.map(p => p.t === 's' ? `<label>${p.l}<select id="p_${p.k}">${p.o.map(o => `<option value="${o[0]}">${o[1]}</option>`).join('')}</select></label>`
    : `<label>${p.l} <output id="o_${p.k}">${p.v}</output><input type="range" id="p_${p.k}" min="${p.min}" max="${p.max}" step="${p.st}" value="${p.v}"></label>`).join('');
  F[fid].p.forEach(p => $('p_' + p.k).oninput = () => { if (p.t === 'r') $('o_' + p.k).textContent = $('p_' + p.k).value; clearTimeout(timer); timer = setTimeout(run, 60); });
  const nb = ['ar', 'lg', 'hm'].includes(fid); $('figB').style.display = $('lb').style.display = nb ? '' : 'none'; run();
}
$('feat').onchange = e => { fid = e.target.value; build(); };
$('reset').onclick = () => build();

function run() {
  if (!A) return; if (['ar', 'lg', 'hm'].includes(fid) && !B) { $('info').innerHTML = '<b>Informasi</b><p>Unggah citra B untuk fitur ini.</p>'; return; } const p = {}; F[fid].p.forEach(q => { const v = $('p_' + q.k).value; p[q.k] = q.t === 'r' ? +v : v; });
  const r = F[fid].run({ A: A.data.slice(), B: B.data.slice(), w: A.width, h: A.height, p }), w = r.w || A.width, h = r.h || A.height;
  cO.width = w; cO.height = h; const x = cO.getContext('2d'); x.putImageData(new ImageData(new Uint8ClampedArray(r.d), w, h), 0, 0);
  if (r.labels) { x.font = 'bold 15px sans-serif'; r.labels.forEach(l => { x.fillStyle = '#e33'; x.fillText(l[0], l[1], l[2]); }); }
  $('info').innerHTML = '<b>Informasi</b><p>' + (r.info || 'Parameter diubah dengan kontrol di panel kiri.') + '</p>';
  $('hists').innerHTML = ''; (r.hist || []).forEach(([n, d, c]) => { const cv = document.createElement('canvas'); cv.width = 256; cv.height = 90; const g = cv.getContext('2d'), m = Math.max(...d) || 1; g.fillStyle = c; d.forEach((v, i) => g.fillRect(i, 90 - v / m * 88, 1, v / m * 88));
    const dv = document.createElement('div'); dv.append(cv); dv.insertAdjacentHTML('beforeend', `<small>${n}</small>`); $('hists').append(dv); });
}
build();
