/**
 * cv2.resize(src, (dw, dh), interpolation=cv2.INTER_AREA) untuk citra RGB uint8 (HWC, interleaved).
 *
 * Mengikuti implementasi OpenCV (imgproc/src/resize.cpp):
 *  - perkecil di kedua sumbu (scale >= 1): "area" sejati
 *      - skala bilangan bulat -> resizeAreaFast (rata-rata blok)
 *      - selain itu          -> resizeArea (bobot tumpang-tindih, akumulasi float32)
 *  - perbesar di salah satu sumbu: emulasi bilinear "area mode" dengan aritmetika titik tetap 11 bit
 * Hasil diverifikasi terhadap cv2 (lihat scripts/test_resize.ts).
 */

const f32 = Math.fround;

/** cvRound: pembulatan ke bilangan bulat terdekat, setengah ke genap (rint). */
function cvRound(v: number): number {
  const r = Math.round(v);
  return r - v === 0.5 && (r & 1) !== 0 ? r - 1 : r;
}

function satU8(v: number): number {
  const r = cvRound(v);
  return r < 0 ? 0 : r > 255 ? 255 : r;
}

interface Tab { di: number; si: number; alpha: number }

function computeResizeAreaTab(ssize: number, dsize: number, scale: number): Tab[] {
  const tab: Tab[] = [];
  for (let dx = 0; dx < dsize; dx++) {
    const fsx1 = dx * scale;
    const fsx2 = fsx1 + scale;
    const cellWidth = Math.min(scale, ssize - fsx1);
    let sx1 = Math.ceil(fsx1);
    let sx2 = Math.floor(fsx2);
    sx2 = Math.min(sx2, ssize - 1);
    sx1 = Math.min(sx1, sx2);
    if (sx1 - fsx1 > 1e-3) tab.push({ di: dx, si: sx1 - 1, alpha: f32((sx1 - fsx1) / cellWidth) });
    for (let sx = sx1; sx < sx2; sx++) tab.push({ di: dx, si: sx, alpha: f32(1.0 / cellWidth) });
    if (fsx2 - sx2 > 1e-3)
      tab.push({ di: dx, si: sx2, alpha: f32(Math.min(Math.min(fsx2 - sx2, 1), cellWidth) / cellWidth) });
  }
  return tab;
}

function resizeAreaGeneral(src: Uint8ClampedArray | Uint8Array, sw: number, sh: number, dw: number, dh: number,
                           cn: number, sx: number, sy: number): Uint8Array {
  const xtab = computeResizeAreaTab(sw, dw, sx);
  const ytab = computeResizeAreaTab(sh, dh, sy);
  const dst = new Uint8Array(dw * dh * cn);
  const buf = new Float32Array(dw * cn);
  const sum = new Float32Array(dw * cn);
  // kelompokkan ytab per baris tujuan
  let k = 0;
  for (let dy = 0; dy < dh; dy++) {
    sum.fill(0);
    while (k < ytab.length && ytab[k].di === dy) {
      const { si: syy, alpha: beta } = ytab[k];
      buf.fill(0);
      const row = syy * sw * cn;
      for (const t of xtab) {
        const s = row + t.si * cn, d = t.di * cn;
        for (let c = 0; c < cn; c++) buf[d + c] = f32(buf[d + c] + f32(src[s + c] * t.alpha));
      }
      for (let i = 0; i < dw * cn; i++) sum[i] = f32(sum[i] + f32(buf[i] * beta));
      k++;
    }
    const o = dy * dw * cn;
    for (let i = 0; i < dw * cn; i++) dst[o + i] = satU8(sum[i]);
  }
  return dst;
}

function resizeAreaFast(src: Uint8ClampedArray | Uint8Array, sw: number, dw: number, dh: number, cn: number,
                        isx: number, isy: number): Uint8Array {
  const dst = new Uint8Array(dw * dh * cn);
  const area = isx * isy;
  const scale = f32(1 / area);
  for (let dy = 0; dy < dh; dy++) {
    for (let dx = 0; dx < dw; dx++) {
      for (let c = 0; c < cn; c++) {
        let s = 0;
        for (let yy = 0; yy < isy; yy++) {
          const row = (dy * isy + yy) * sw * cn;
          for (let xx = 0; xx < isx; xx++) s += src[row + (dx * isx + xx) * cn + c];
        }
        // jalur SIMD OpenCV untuk 2x2: (a+b+c+d+2)>>2 (setengah ke atas); selain itu sum*scale + cvRound
        dst[(dy * dw + dx) * cn + c] = area === 4 && isx === 2 ? (s + 2) >> 2 : satU8(f32(s * scale));
      }
    }
  }
  return dst;
}

const COEF_BITS = 11;
const COEF_SCALE = 1 << COEF_BITS;

function linearAreaTabs(ssize: number, dsize: number) {
  const inv = dsize / ssize;
  const scale = 1 / inv;
  const ofs = new Int32Array(dsize);
  const a0 = new Int32Array(dsize), a1 = new Int32Array(dsize);
  let xmin = 0, xmax = dsize;
  for (let dx = 0; dx < dsize; dx++) {
    let s = Math.floor(dx * scale);
    let fx = f32((dx + 1) - (s + 1) * inv);
    fx = fx <= 0 ? 0 : f32(fx - Math.floor(fx));
    if (s < 0) { xmin = dx + 1; fx = 0; s = 0; }
    if (s + 1 >= ssize) { xmax = Math.min(xmax, dx); if (s >= ssize - 1) { fx = 0; s = ssize - 1; } }
    ofs[dx] = s;
    a0[dx] = satShort(f32(1 - fx) * COEF_SCALE);
    a1[dx] = satShort(fx * COEF_SCALE);
  }
  return { ofs, a0, a1, xmin, xmax };
}

function satShort(v: number): number {
  const r = cvRound(v);
  return r < -32768 ? -32768 : r > 32767 ? 32767 : r;
}

function resizeLinearArea(src: Uint8ClampedArray | Uint8Array, sw: number, sh: number, dw: number, dh: number,
                          cn: number): Uint8Array {
  const X = linearAreaTabs(sw, dw), Y = linearAreaTabs(sh, dh);
  const hrow = (sy: number) => {
    const out = new Int32Array(dw * cn), row = sy * sw * cn;
    for (let dx = 0; dx < dw; dx++) {
      const s = X.ofs[dx];
      for (let c = 0; c < cn; c++) {
        out[dx * cn + c] = dx < X.xmax
          ? src[row + s * cn + c] * X.a0[dx] + src[row + Math.min(s + 1, sw - 1) * cn + c] * X.a1[dx]
          : src[row + s * cn + c] * COEF_SCALE;
      }
    }
    return out;
  };
  const dst = new Uint8Array(dw * dh * cn);
  const cache = new Map<number, Int32Array>();
  const get = (sy: number) => { let r = cache.get(sy); if (!r) { r = hrow(sy); cache.set(sy, r); } return r; };
  for (let dy = 0; dy < dh; dy++) {
    const sy0 = Y.ofs[dy];
    const S0 = get(Math.min(Math.max(sy0, 0), sh - 1)), S1 = get(Math.min(Math.max(sy0 + 1, 0), sh - 1));
    const b0 = Y.a0[dy], b1 = Y.a1[dy], o = dy * dw * cn;
    for (let i = 0; i < dw * cn; i++) {
      const v = ((Math.imul(b0, S0[i] >> 4) >> 16) + (Math.imul(b1, S1[i] >> 4) >> 16) + 2) >> 2;
      dst[o + i] = v < 0 ? 0 : v > 255 ? 255 : v;
    }
  }
  return dst;
}

export function resizeAreaRGB(src: Uint8ClampedArray | Uint8Array, sw: number, sh: number, dw: number, dh: number,
                              cn = 3): Uint8Array {
  if (sw === dw && sh === dh) return Uint8Array.from(src.subarray(0, sw * sh * cn));
  const scaleX = sw / dw, scaleY = sh / dh;
  if (scaleX >= 1 && scaleY >= 1) {
    const ix = Math.round(scaleX), iy = Math.round(scaleY);
    const fast = Math.abs(scaleX - ix) < Number.EPSILON && Math.abs(scaleY - iy) < Number.EPSILON;
    return fast ? resizeAreaFast(src, sw, dw, dh, cn, ix, iy) : resizeAreaGeneral(src, sw, sh, dw, dh, cn, scaleX, scaleY);
  }
  return resizeLinearArea(src, sw, sh, dw, dh, cn);
}
